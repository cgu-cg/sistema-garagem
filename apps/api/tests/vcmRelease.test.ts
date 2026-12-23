import test from 'node:test';
import assert from 'node:assert/strict';
import { currentScaleTemplate, currentReleaseTemplate } from '../src/data/scheduleTemplates';
import { currentReleaseTemplate as clientTemplate } from '../../web/src/data/scheduleTemplates';
import { readReleaseProgramming } from '../src/services/releaseProgramming';
import { changeReleaseLifecycle, readReleaseLifecycle, readReleaseReport } from '../src/services/releaseLifecycle';
import { writeSafeRelease } from '../src/services/solturaAvailability';
import { clearReleaseLine } from '../src/services/releaseLineClear';
import { releaseHistory } from '../src/services/releaseVehicleExchange';
import { releaseWithdrawals } from '../src/services/releaseWithdrawals';
import { releaseLineToken } from '../src/services/lineClearAudit';
import { loadReleaseProgramming } from '../../web/src/lib/releaseProgramming';
import { api } from '../../web/src/lib/api';
import * as frontend from '../../web/src/lib/releaseSupport';
import * as backend from '../src/services/releaseSupport';
import { canOfferRelease } from '../../web/src/lib/operationalAccess';
import { nightScaleDayType, overnightStartup, overnightTarget } from '../src/services/overnightClosure';
import { AUTOMATIC_CI_CLOSURE } from '../src/services/ciLifecycle';

const context = { garagem: 'VCM', escalaTipo: 'SEG_SEX', turno: 'MATUTINO', dataOperacao: '2026-11-05' } as const;
const now = () => new Date('2026-11-05T08:30:00Z');
const scaleRows = currentScaleTemplate(context), rows = currentReleaseTemplate(context);
const loadFleet = async () => ({ source: 'real', data: [...new Set([...scaleRows.map(row => row.carroProgramado), '1000', '1001'])]
  .map(prefixo => ({ prefixo, idCarro: prefixo, garagem: 1, garagemNome: 'VCM' })) });
function fixture() {
  const state: any = { user: { role: 'soltura', garagem: 'VCM' }, sheet: null, records: [], ciStatus: 'FINALIZADA', ciOrigin: 'IMPORTACAO',
    ciBlocks: [], scaleStatus: 'FINALIZADA', substitutions: [{ id: scaleRows[0].id, carroSubstituido: '1000' }] };
  const db: any = {
    user: { findUnique: async () => state.user }, $queryRaw: async () => [],
    folhaCI: { findUnique: async ({ where }: any) => {
      assert.equal(where.garagem_dataFolha.garagem, 'VCM');
      assert.equal(where.garagem_dataFolha.dataFolha.toISOString().slice(0,10), context.dataOperacao);
      return { id: 1, garagem: 'VCM', dataFolha: new Date(context.dataOperacao), status: state.ciStatus, origem: state.ciOrigin,
        referenciaOrigem: state.automaticCI ? AUTOMATIC_CI_CLOSURE : null,
        finalizadaEm: state.automaticCI ? now() : null, folhaOrigem: { dataFolha: new Date('2026-11-04') },
        itens: state.ciBlocks.map((prefixo: string) => ({ prefixo, categoria: 'BLOQUEADO', statusItem: 'BLOQUEADO' })) };
    } },
    escalaDiaria: {
      findFirst: async () => null,
      findUnique: async ({ where }: any) => {
        assert.deepEqual(where.garagem_escalaTipo_turno_dataOperacao, context);
        return { conteudo: JSON.stringify({ version: 3, itens: state.substitutions, cards: [], programacao: scaleRows,
          confirmacoes: [], fluxo: { status: state.scaleStatus, iniciadaEm: now().toISOString(), finalizadaEm: now().toISOString(),
            fonteCI: { ciData: context.dataOperacao, bloqueados: [], ciAvisos: [] },
            fechamentoAutomaticoEm: state.automaticScale ? now().toISOString() : undefined } }) };
      },
    },
    folhaSoltura: {
      findUnique: async ({ where }: any) => { assert.deepEqual(where.garagem_escalaTipo_turno_dataOperacao, context); return state.sheet; },
      create: async ({ data }: any) => { state.sheet = { id: 1, ...data }; return state.sheet; },
      update: async ({ data }: any) => Object.assign(state.sheet, data),
    },
    soltura: {
      findMany: async ({ where }: any) => state.records.filter((row: any) => Object.entries(where).every(([key, value]) => row[key] === value)),
      create: async ({ data }: any) => { const row = { id: state.records.length + 1, ...data }; state.records.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(state.records.find((row: any) => row.id === where.id), data),
    },
    reservaTerminal: { findMany: async () => [] },
    $transaction: async (fn: any) => { const before = structuredClone(state); try { return await fn(db); } catch (error) { Object.assign(state, before); throw error; } },
  };
  const programming = () => readReleaseProgramming(db, context, 1, loadFleet, async () => null);
  const lifecycle = (operacao: string, confirmarFechamentoAutomatico?: string) => changeReleaseLifecycle(db, 1, { contexto: context, revisao: state.sheet?.revisao ?? 0, operacao, confirmarFechamentoAutomatico }, now, programming);
  const write = (carroRealizado = '', driverCode = '123', extra = {}) => writeSafeRelease(db, 1, { ...context, scheduleId: rows[0].id,
    linha: rows[0].linha, tabela: rows[0].tabela, carroRealizado, driverCode, ...extra }, false, now, () => [], loadFleet);
  return { state, db, programming, lifecycle, write };
}

test('inicialização informa motivo da inatividade ou próxima execução no horário local', t => {
  const logs: string[] = [];
  for (const level of ['info', 'warn', 'error'] as const)
    t.mock.method(console, level, (message: string) => { logs.push(message); });
  const before = new Date('2026-12-24T03:49:59Z');
  assert.equal(overnightStartup(undefined, 'VCG', before), undefined);
  assert.equal(overnightStartup('0', 'VCG', before), undefined);
  assert.equal(overnightStartup('1', '', before), undefined);
  assert.deepEqual(overnightStartup('1', 'VCG,VCM', before), { userId: 1, garages: ['VCG', 'VCM'] });
  overnightStartup('1', 'VCG', new Date('2026-12-24T03:50:00Z'));
  assert.match(logs[0], /DESABILITADO.*não configurado/);
  assert.match(logs[1], /DESABILITADO.*inválido/);
  assert.match(logs[2], /DESABILITADO.*CI_NOVO_FLUXO_GARAGENS/);
  assert.match(logs[3], /habilitada.*America\/Campo_Grande.*VCG, VCM.*23\/12\/2026 23:50/);
  assert.match(logs[4], /agora para 24\/12\/2026/);
});

test('23:50 prepara a próxima data e cadastro Domingo/Feriado prevalece sobre o calendário', () => {
  assert.equal(overnightTarget(new Date('2026-12-18T03:49:59Z')), null);
  assert.equal(overnightTarget(new Date('2026-12-18T03:50:00Z')), '2026-12-18');
  const date = '2026-12-14';
  assert.equal(nightScaleDayType(date, ['SEG_SEX', 'DOM_FER'].map(escalaTipo =>
    ({ escalaTipo, dataOperacao: date, dataOperacaoFinal: date }))), 'DOM_FER');
  assert.equal(nightScaleDayType('2026-12-14', []), 'SEG_SEX');
  assert.equal(nightScaleDayType('2026-12-19', []), 'SABADO');
});

test('fechamento diário respeita os dias da semana durante as férias e a exceção pontual de feriado', () => {
  const ferias = { escalaTipo: 'SEG_SEX', dataOperacao: '2026-12-22', dataOperacaoFinal: '2027-01-31' };
  const natal = { escalaTipo: 'DOM_FER', dataOperacao: '2026-12-25', dataOperacaoFinal: '2026-12-25' };
  assert.equal(nightScaleDayType('2026-12-25', [ferias, natal]), 'DOM_FER');
  assert.equal(nightScaleDayType('2026-12-26', [ferias]), 'SABADO');
  assert.equal(nightScaleDayType('2026-12-27', [ferias]), 'DOM_FER');
  assert.equal(nightScaleDayType('2026-12-28', [ferias, { ...ferias, escalaTipo: 'DOM_FER' }]), 'SEG_SEX');
  assert.equal(nightScaleDayType('2026-12-28', [{ ...ferias, escalaTipo: 'SABADO' }]), 'SEG_SEX');
  assert.equal(nightScaleDayType('2027-02-01', []), 'SEG_SEX');
});

test('abertura confirma somente as folhas automáticas e grava o aceite junto ao evento', async () => {
  const f = fixture();
  f.state.automaticCI = true;
  const first = await readReleaseLifecycle(f.db, context, 1);
  assert.equal(first.fechamentoAutomatico?.ci?.dataOrigem, '2026-11-04');
  assert.equal(first.fechamentoAutomatico?.escala, undefined);
  await assert.rejects(f.lifecycle('iniciar'), /confirme o fechamento automático/);

  f.state.automaticScale = true;
  await assert.rejects(f.lifecycle('iniciar', first.fechamentoAutomatico?.token), /confirme o fechamento automático/);
  const updated = await readReleaseLifecycle(f.db, context, 1);
  assert.ok(updated.fechamentoAutomatico?.escala);
  await f.lifecycle('iniciar', updated.fechamentoAutomatico?.token);
  const saved = JSON.parse(f.state.sheet.conteudo);
  assert.equal(saved.fechamentoConfirmado.token, updated.fechamentoAutomatico?.token);
  assert.equal(saved.eventos[0].usuarioId, 1);
});

test('VCM matutina tem 204 viagens da Escala, carros em branco no molde e horarios preservados', async () => {
  assert.equal(rows.length, 204); assert.ok(rows.every(row => row.carroProgramado === ''));
  assert.deepEqual(rows, clientTemplate(context));
  assert.deepEqual(rows.map(r => [r.linha, r.tabela, r.saidaGaragem, r.inicioLinha]), scaleRows.map(r => [r.linha, r.tabela, r.saidaGaragem, r.inicioLinha]));
  const f = fixture(), programming = await f.programming();
  assert.equal(programming.itens[0].carroProgramado, '1000'); assert.equal(programming.itens[1].carroProgramado, scaleRows[1].carroProgramado);
  const old = api.get;
  try { api.get = (async () => programming) as typeof api.get;
    const client = await loadReleaseProgramming(context); assert.equal(client.itens.length, 204); assert.equal(client.itens[0].carroProgramado, '1000');
  } finally { api.get = old; }
});

test('VCM exige inicio CI/Escala finalizadas e permite confirmar programado somente com MOTO', async () => {
  const f = fixture(); await assert.rejects(f.write(), /Inicie/);
  f.state.ciStatus = 'EM_PREPARACAO'; await assert.rejects(f.lifecycle('iniciar'), /CI/);
  f.state.ciStatus = 'FINALIZADA'; f.state.scaleStatus = 'EM_PREPARACAO'; await assert.rejects(f.lifecycle('iniciar'), /CI|Escala/);
  f.state.scaleStatus = 'FINALIZADA'; await f.lifecycle('iniciar');
  await f.write(); assert.equal(f.state.records[0].carroRealizado, '1000'); assert.equal(f.state.records[0].garagem, 'VCM');
  f.state.ciOrigin = 'RECUPERACAO'; await assert.rejects(f.write('', '456'), /CI_RECUPERADA/);
  f.state.ciOrigin = 'IMPORTACAO'; await assert.rejects(f.write('9999'), /FORA_DA_FROTA/);
});

test('VCM trata substituicao, limpa, suspende, finaliza e conserva fotografia do relatorio', async () => {
  const f = fixture(); await f.lifecycle('iniciar'); await f.write(); await f.write('1001');
  const exchange = releaseHistory(f.state.records[0].historicoTrocas).at(-1)!;
  assert.equal(exchange.carroAnterior, '1000');
  assert.equal(exchange.novoCarro, '1001');
  assert.equal(exchange.destino, 'RESERVA');
  assert.deepEqual(releaseWithdrawals(f.state.records), []);
  const { reserva } = (await f.programming()).disponibilidade;
  assert.ok(reserva.includes('1000'));
  assert.ok(!reserva.includes('1001'));
  await clearReleaseLine(f.db, 1, { contexto: context, scheduleId: rows[0].id, revisao: f.state.sheet.revisao,
    base: releaseLineToken(f.state.records[0]) }, now);
  assert.equal(f.state.records[0].carroRealizado, null); assert.equal(f.state.records[0].driverCode, null);
  await clearReleaseLine(f.db, 1, { contexto: context, scheduleId: rows[0].id, revisao: f.state.sheet.revisao, operacao: 'suspender-linha' }, now);
  const sheet = JSON.parse(f.state.sheet.conteudo); sheet.itens.forEach((r: any) => { r.suspensa = true; }); f.state.sheet.conteudo = JSON.stringify(sheet);
  await f.lifecycle('finalizar'); const snapshot = JSON.parse(f.state.sheet.conteudo).relatorio;
  assert.equal(snapshot.contexto.garagem, 'VCM'); assert.equal(snapshot.itens.length, 204);
  await assert.rejects(f.write(), /finalizada/);
  assert.deepEqual(await readReleaseReport(f.db, context, 1, now), snapshot);
});

test('politica habilita somente VCM Seg-Sex matutino e usuario de outra garagem nao despacha', async () => {
  for (const garagem of ['VCG','VCM']) for (const escalaTipo of ['SEG_SEX','SABADO','DOM_FER']) for (const turno of ['MATUTINO','VESPERTINO','PADRAO']) {
    const c = { garagem, escalaTipo, turno }, expected = garagem === 'VCG' || escalaTipo === 'SEG_SEX' && turno === 'MATUTINO';
    assert.equal(backend.supportsReleaseContext(c), expected); assert.equal(frontend.supportsReleaseContext(c), expected);
  }
  assert.equal(canOfferRelease({ role:'soltura', garagem:'VCM' }, 'VCM', true, 'FINALIZADA', context), true);
  const f = fixture(); await f.lifecycle('iniciar'); f.state.user.garagem = 'VCG';
  await assert.rejects(f.write(), (error: any) => error.status === 403);
  await assert.rejects(f.lifecycle('finalizar'), (error: any) => error.status === 403);
});

test('lote VCM conserva garagem e uso bloqueado CI exige anuencia especifica', async () => {
  const f = fixture(); await f.lifecycle('iniciar');
  await writeSafeRelease(f.db, 1, { ...context, items: rows.slice(0,2).map((row, i) => ({ scheduleId: row.id,
    linha: row.linha, tabela: row.tabela, driverCode: String(i + 1), carroRealizado: '' })) }, true, now, () => [], loadFleet);
  assert.ok(f.state.records.every((r: any) => r.garagem === 'VCM'));
  f.state.ciBlocks = ['1000'];
  await assert.rejects(f.write(), /Confirme explicitamente/);
  await f.write('', '123', { confirmarBloqueadoCI: '1000' });
  assert.equal(JSON.parse(f.state.sheet.conteudo).usosBloqueadosCI[0].prefixo, '1000');
  assert.deepEqual(f.state.ciBlocks, ['1000']);
});
