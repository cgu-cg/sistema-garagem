import type { PrismaClient } from '@prisma/client';
import { addDays, dateValue, enabledGarages, eventInstant, operationalContext, TIME_ZONE, type Garage } from './c4Temporal';
import { closeCISequence } from './ciLifecycle';
import { closeDailyScaleAutomatically, parseDailyContext } from './escalaDiaria';
import { supportsReleaseContext } from './releaseSupport';
import { canWriteC4 } from './c4Authorization';
import { canWriteDailyScale } from './operationalAccess';
import { MvpError } from './mvpTemporal';

type DayType = 'SEG_SEX' | 'SABADO' | 'DOM_FER';

type DatedScale = { escalaTipo: string; dataOperacao: string; dataOperacaoFinal: string };

export function nightScaleDayType(date: string, schedules: readonly DatedScale[]): DayType {
  // Só exceções pontuais podem mudar o tipo do dia. O período fornece a grade do tipo escolhido.
  const datedTypes = schedules.filter(row => row.dataOperacao === date && row.dataOperacaoFinal === date)
    .map(row => row.escalaTipo);
  if (datedTypes.includes('DOM_FER')) return 'DOM_FER';
  if (datedTypes.includes('SABADO') && !datedTypes.includes('SEG_SEX')) return 'SABADO';
  if (datedTypes.includes('SEG_SEX') && !datedTypes.includes('SABADO')) return 'SEG_SEX';
  const day = dateValue(date).getUTCDay();
  return day === 0 ? 'DOM_FER' : day === 6 ? 'SABADO' : 'SEG_SEX';
}

export function overnightTarget(now: Date) {
  const { today, tomorrow } = operationalContext(now);
  return now >= eventInstant(today, 23, 50) ? tomorrow : null;
}

async function closeNight(db: PrismaClient, garage: Garage, target: string, userId: number) {
  const actor = await db.user.findUnique({ where: { id: userId }, select: { role: true, garagem: true } });
  if (!canWriteC4(actor, garage) || !canWriteDailyScale(actor, garage))
    throw new MvpError(403, 'Conta do fechamento noturno sem permissão para CI e Escala nesta garagem.');
  const dated = await db.trafegoProgramacao.findMany({ where: {
    garagem: garage, tipo: 'ESCALA', dataOperacao: { lte: target }, dataOperacaoFinal: { gte: target },
  }, select: { escalaTipo: true, dataOperacao: true, dataOperacaoFinal: true } });
  const existing = await db.escalaDiaria.findMany({ where: { garagem: garage, dataOperacao: target },
    select: { escalaTipo: true, turno: true } });
  const standardType = nightScaleDayType(target, dated);
  const standard = { escalaTipo: standardType, turno: standardType === 'SEG_SEX' ? 'MATUTINO' : 'PADRAO' };
  // Uma Escala aberta manualmente expressa a escolha operacional.
  const contexts = (existing.length ? existing : [standard])
    .map(value => parseDailyContext({ ...value, garagem: garage, dataOperacao: target }))
    .filter(context => supportsReleaseContext(context) && context.turno !== 'VESPERTINO');

  await closeCISequence(db, garage, target);
  for (const context of contexts) await closeDailyScaleAutomatically(db, userId, context);
}

export function overnightStartup(configuredUser: string | undefined, garageList: string, now: Date) {
  if (!configuredUser?.trim()) {
    console.warn('[Fechamento noturno] DESABILITADO - FECHAMENTO_NOTURNO_USUARIO_ID não configurado.');
    return;
  }
  const userId = Number(configuredUser);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    console.error('[Fechamento noturno] DESABILITADO - FECHAMENTO_NOTURNO_USUARIO_ID inválido.');
    return;
  }
  const garages = enabledGarages(garageList);
  if (!garages.length) {
    console.warn('[Fechamento noturno] DESABILITADO - nenhuma garagem em CI_NOVO_FLUXO_GARAGENS.');
    return;
  }
  const target = overnightTarget(now);
  const next = target ? 'agora para ' + target.split('-').reverse().join('/')
    : operationalContext(now).today.split('-').reverse().join('/') + ' 23:50';
  console.info(`[Fechamento noturno] Automação habilitada | Horário: 23:50 (${TIME_ZONE}) | Garagens: ${garages.join(', ')} | Próxima execução: ${next}`);
  return { userId, garages };
}

export function scheduleOvernightClosure(db: PrismaClient, configuredUser = process.env.FECHAMENTO_NOTURNO_USUARIO_ID) {
  const config = overnightStartup(configuredUser, process.env.CI_NOVO_FLUXO_GARAGENS ?? '', new Date());
  if (!config) return;
  const { userId, garages } = config;
  const completed = new Map<Garage, string>();
  let pending = false;
  const tick = async () => {
    const target = overnightTarget(new Date());
    if (!target || pending) return;
    pending = true;
    try {
      for (const garage of garages) {
        if (completed.get(garage) === target) continue;
        try {
          await closeNight(db, garage, target, userId);
          completed.set(garage, target);
          console.info('[Fechamento noturno] concluído', { garage, target });
        } catch (error) {
          console.error('[Fechamento noturno] pendente', { garage, target,
            motivo: error instanceof MvpError ? error.message : 'Falha ao consultar ou gravar o fechamento.' });
        }
      }
    } finally { pending = false; }
  };
  void tick();
  setInterval(() => void tick(), 15_000).unref();
}
