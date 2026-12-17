import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { canWriteC4 } from './c4Authorization';
import { addDays, assertC4Context, civil, dateString, dateValue, enabledGarages, operationalContext, type Garage } from './c4Temporal';
import { bundle, lockManualCI, MANUAL_MAINTENANCE_PENDING } from './c4Flow';
import { MvpError } from './mvpTemporal';
import { notifyC4Updated } from './c4Events';

const command = z.object({ garagem: z.enum(['VCG', 'VCM']), data: z.string(),
  operacao: z.enum(['iniciar', 'finalizar', 'reabrir', 'regularizar']), baseC4: z.string().min(1) }).strict();

type CISource = Prisma.FolhaCIGetPayload<{ include: { itens: true } }>;

async function createCIFromPrevious(tx: Prisma.TransactionClient, garagem: Garage, target: string,
  source: CISource, existingCycle: { id: number } | null, instant: Date, userId?: number,
  audit: Pick<Prisma.FolhaCIUncheckedCreateInput, 'regularizacaoIniciadaEm' | 'regularizacaoIniciadaPorId'> = {}) {
  const cycle = existingCycle ?? await tx.cicloOperacional.create({ data: {
    garagem, dataOperacional: dateValue(addDays(target, -1)), origem: 'NORMAL',
    inicializacaoPrevistaEm: instant, inicializadoEm: instant, referenciaOrigem: MANUAL_MAINTENANCE_PENDING,
  } });
  const folha = await tx.folhaCI.create({ data: {
    garagem, dataFolha: dateValue(target), status: 'EM_PREPARACAO', origem: 'NORMAL',
    cicloPreparacaoId: cycle.id, folhaOrigemId: source.id,
    tituloColunaAdicional: source.tituloColunaAdicional, inicializacaoPrevistaEm: instant,
    // Campo legado obrigatório pelo CHECK.
    inicializadaEm: instant, finalizacaoPrevistaEm: instant, responsavelRegistroId: userId, ...audit,
  } });
  for (const item of source.itens) {
    const { id: _id, folhaId: _folha, createdAt: _created, updatedAt: _updated, ...copy } = item;
    await tx.itemFolhaCI.create({ data: { ...copy, folhaId: folha.id, responsavelRegistroId: userId ?? null } });
  }
  return folha;
}

export const AUTOMATIC_CI_CLOSURE = 'FINALIZACAO_AUTOMATICA_2350';

export async function closeCISequence(db: PrismaClient, garagem: Garage, target: string, clock = () => new Date()) {
  const where = (date: string) => ({ garagem_dataFolha: { garagem, dataFolha: dateValue(date) } });
  const reference = await db.folhaCI.findFirst({
    where: { garagem, dataFolha: { lte: dateValue(target) }, status: 'FINALIZADA' },
    orderBy: { dataFolha: 'desc' }, select: { dataFolha: true },
  });
  if (!reference) throw new MvpError(409, 'Nenhuma CI finalizada pode servir como origem. Regularize a CI inicial.');
  const closed: string[] = [];
  for (let date = addDays(dateString(reference.dataFolha), 1); date <= target; date = addDays(date, 1)) {
    const changed = await db.$transaction(async tx => {
      await lockManualCI(tx, garagem, date);
      const current = await tx.folhaCI.findUnique({ where: where(date) });
      if (current?.status === 'FINALIZADA') return false;
      const precedingDate = addDays(date, -1);
      const source = await tx.folhaCI.findUnique({
        where: where(precedingDate), include: { itens: { orderBy: { id: 'asc' } } },
      });
      if (source?.status !== 'FINALIZADA') throw new MvpError(409, 'Finalize a CI anterior antes de continuar a sequência.');
      if (current && current.status !== 'EM_PREPARACAO') throw new MvpError(409, 'Estado da CI indisponível para fechamento automático.');

      const cycle = await tx.cicloOperacional.findUnique({
        where: { garagem_dataOperacional: { garagem, dataOperacional: dateValue(precedingDate) } },
      });
      if (current && (!cycle || current.cicloPreparacaoId !== cycle.id))
        throw new MvpError(409, 'Ciclo incompatível com a CI a finalizar.');

      const instant = clock();
      const folha = current ?? await createCIFromPrevious(tx, garagem, date, source, cycle, instant);
      const referenciaOrigem = folha.referenciaOrigem
        ? AUTOMATIC_CI_CLOSURE + '|' + folha.referenciaOrigem
        : AUTOMATIC_CI_CLOSURE;
      if (referenciaOrigem.length > 255) throw new MvpError(409, 'Referência da CI sem espaço para registrar o fechamento automático.');
      await tx.folhaCI.update({ where: { id: folha.id }, data: {
        status: 'FINALIZADA', finalizadaEm: instant, finalizadaPorId: null, referenciaOrigem,
      } });
      return true;
    }, { isolationLevel: 'Serializable' });
    if (changed) {
      closed.push(date);
      await notifyC4Updated(garagem, addDays(date, -1));
    }
  }
  return closed;
}

// Mesmos locks ordenados dos escritores: iniciar N e reabrir N-1 nao podem vencer juntos.
export async function changeCILifecycle(db: PrismaClient, userId: number | undefined, value: unknown,
  now = () => new Date(), garages = enabledGarages()) {
  const c = command.parse(value), day = addDays(c.data, -1);
  if (!garages.includes(c.garagem)) throw new MvpError(409, 'Fluxo manual nao habilitado nesta garagem.');
  const assertLifecycleContext = () => {
    // Finalizar uma folha pendente nao autoriza editar seu conteudo ou reabri-la.
    if (c.operacao === 'regularizar') {
      if (civil(c.data) > operationalContext(now()).today) throw new MvpError(409, 'Regularizacao permite somente CI de hoje ou anterior.');
    } else if (c.operacao === 'finalizar') civil(c.data);
    else assertC4Context(c.data, 'ci', now());
  };
  assertLifecycleContext();
  await db.$transaction(async tx => {
    await lockManualCI(tx, c.garagem, c.data);
    const user = userId ? await tx.user.findUnique({ where: { id: userId }, select: { role: true, garagem: true } }) : null;
    if (!canWriteC4(user, c.garagem)) throw new MvpError(403, 'Sem permissao para alterar a CI desta garagem.');
    if (c.operacao === 'regularizar' && user?.role !== 'ADMIN') throw new MvpError(403, 'Regularizacao exige administrador.');
    assertLifecycleContext();
    const b = await bundle(tx, c.garagem, day, now());
    if (b.baseC4 !== c.baseC4) throw new MvpError(409, 'CI alterada em outro posto. Atualize antes de continuar.');
    const where = (date: string) => ({ garagem_dataFolha: { garagem: c.garagem, dataFolha: dateValue(date) } });
    if (c.operacao === 'iniciar' || c.operacao === 'regularizar') {
      const regularizar = c.operacao === 'regularizar';
      if (b.folha && !regularizar) throw new MvpError(409, 'Esta CI ja foi iniciada. Atualize a consulta.');
      if (regularizar && b.folha) {
        if (b.folha.status !== 'EM_PREPARACAO') throw new MvpError(409, 'CI finalizada nao pode ser regularizada.');
        if (b.folha.regularizacaoIniciadaEm) throw new MvpError(409, 'Esta CI ja esta em regularizacao.');
        if (!b.cycle || b.folha.cicloPreparacaoId !== b.cycle.id) throw new MvpError(409, 'Ciclo da CI indisponivel para regularizacao.');
      }
      if (regularizar && await tx.folhaCI.findUnique({ where: where(addDays(c.data, 1)) })) throw new MvpError(409, 'A proxima CI ja foi iniciada; regularizacao indisponivel.');
      const source = await tx.folhaCI.findUnique({ where: where(day), include: { itens: { orderBy: { id: 'asc' } } } });
      if (source?.status !== 'FINALIZADA') throw new MvpError(409, 'Finalize a CI do dia anterior antes de iniciar esta CI.');
      const instant = now();
      const audit = regularizar ? { regularizacaoIniciadaEm: instant, regularizacaoIniciadaPorId: userId } : {};
      if (b.folha) {
        await tx.folhaCI.update({ where: { id: b.folha.id }, data: { ...audit, responsavelRegistroId: userId } });
      } else {
        await createCIFromPrevious(tx, c.garagem, c.data, source, b.cycle, instant, userId, audit);
      }
    } else {
      if (!b.folha || !b.cycle || b.folha.cicloPreparacaoId !== b.cycle.id) throw new MvpError(409, 'CI ainda nao iniciada.');
      if (b.folha.regularizacaoIniciadaEm && user?.role !== 'ADMIN') throw new MvpError(403, 'Regularizacao exige administrador.');
      if (c.operacao === 'reabrir') {
        if (b.folha.status !== 'FINALIZADA') throw new MvpError(409, 'Somente uma CI finalizada pode ser reaberta.');
        const next = await tx.folhaCI.findUnique({ where: where(addDays(c.data, 1)) });
        if (next) throw new MvpError(409, 'A proxima CI ja foi iniciada; esta CI nao pode mais ser reaberta.');
      } else if (b.folha.status !== 'EM_PREPARACAO') throw new MvpError(409, 'CI nao esta em preparacao.');
      await tx.folhaCI.update({ where: { id: b.folha.id }, data: {
        status: c.operacao === 'finalizar' ? 'FINALIZADA' : 'EM_PREPARACAO',
        finalizadaEm: c.operacao === 'finalizar' ? now() : null, responsavelRegistroId: userId,
        finalizadaPorId: c.operacao === 'finalizar' ? userId : null,
      } });
    }
    assertLifecycleContext();
  }, { isolationLevel: 'Serializable' });
  await notifyC4Updated(c.garagem, day);
  return { operacao: c.operacao, garagem: c.garagem, data: c.data };
}
