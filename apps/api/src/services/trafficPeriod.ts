import type { Prisma, TrafegoProgramacao } from '@prisma/client';
import { addDays } from './c4Temporal';
import { MvpError, operationalContext } from './mvpTemporal';
import { trafficContentSchema, type TrafficCommand } from './trafficSchema';

type Db = Prisma.TransactionClient;
type Period = TrafegoProgramacao;

export async function lastOperation(db: Db, period: TrafficCommand['contexto'], tipo: string) {
  const { dataOperacao, dataOperacaoFinal, ...base } = period;
  const args = { where: { ...base, dataOperacao: { gte: dataOperacao, lte: dataOperacaoFinal } },
    orderBy: { dataOperacao: 'desc' as const }, select: { dataOperacao: true } };
  const rows = [tipo === 'ESCALA' ? await db.escalaDiaria.findFirst(args) : null,
    await db.folhaSoltura.findFirst(args), await db.soltura.findFirst(args)];
  return rows.filter(Boolean).map(r => r!.dataOperacao ?? dataOperacaoFinal!).sort().pop();
}

export async function periodDetails(db: Db, garagem: string, id: number) {
  const record = await db.trafegoProgramacao.findFirst({ where: { garagem, id } });
  if (!record) throw new MvpError(404, 'Programação não encontrada.');
  const { escalaTipo, turno, dataOperacao, dataOperacaoFinal, tipo } = record;
  const versions = await db.trafegoProgramacaoVersao.findMany({ where: { programacaoId: id }, orderBy: { revisao: 'asc' } });
  const rows = versions.length ? versions : [{ ...record, vigenteDesde: dataOperacao, createdAt: record.updatedAt, motivo: null }];
  const users = await db.user.findMany({ where: { id: { in: [...new Set(rows.map(r => r.responsavelId))] } }, select: { id: true, name: true } });
  const today = operationalContext(new Date()).today;
  const last = await lastOperation(db, { garagem, escalaTipo, turno, dataOperacao, dataOperacaoFinal } as TrafficCommand['contexto'], tipo);
  const minimum = [tipo === 'ESCALA' ? addDays(today, 1) : today, rows[rows.length-1].vigenteDesde,
    last ? addDays(last, 1) : dataOperacao].sort().pop()!;
  return { minimum, revisao: record.revisao, versions: rows.map((v,i) => ({
    nome: v.nome, revisao: v.revisao, vigenteDesde: v.vigenteDesde,
    vigenteAte: rows[i+1] ? addDays(rows[i+1].vigenteDesde, -1) : dataOperacaoFinal,
    motivo: v.motivo, registradoEm: v.createdAt.toISOString(),
    autor: users.find(u => u.id === v.responsavelId)?.name ?? '#' + v.responsavelId,
    ...trafficContentSchema.parse(JSON.parse(v.conteudo)),
  })) };
}

export async function savePeriodVersion(db: Db, old: Period | null, saved: Period, command: TrafficCommand) {
  const versions = db.trafegoProgramacaoVersao;
  const previous = old && await versions.findFirst({ where: { programacaoId: old.id }, orderBy: { revisao: 'desc' } });
  const vigenteDesde = command.aplicarDesde ?? saved.dataOperacao;
  if (previous && (previous.revisao !== old?.revisao || previous.vigenteDesde > vigenteDesde))
    throw new MvpError(409, 'Confira a última versão agendada antes de editar.');
  if (old && !previous) await versions.create({ data: {
    programacaoId: old.id, revisao: old.revisao, vigenteDesde: old.dataOperacao, nome: old.nome,
    conteudo: old.conteudo, responsavelId: old.responsavelId, createdAt: old.updatedAt,
  } });
  await versions.create({ data: {
    programacaoId: saved.id, revisao: saved.revisao, vigenteDesde, nome: saved.nome, motivo: command.motivo || null,
    conteudo: saved.conteudo, responsavelId: saved.responsavelId, createdAt: saved.updatedAt,
  } });
}
