import test from 'node:test';
import assert from 'node:assert/strict';
import { api } from '../../web/src/lib/api';
import { loadReleaseProgramming } from '../../web/src/lib/releaseProgramming';
import { currentReleaseTemplate } from '../../web/src/data/scheduleTemplates';

const context = { garagem: 'VCG', escalaTipo: 'SEG_SEX', turno: 'MATUTINO', dataOperacao: '2026-10-24' } as const;

test('fotografia operacional aceita flag de suspensao sem relaxar validacao dos campos do molde', async () => {
  const original = api.get;
  try {
    for (const suspensa of [false, true]) {
      const value: any = response();
      value.programacao = value.itens.map((row: any) => ({ ...row, suspensa }));
      value.itens = value.programacao;
      api.get = (async () => value) as typeof api.get;
      assert.equal((await loadReleaseProgramming(context)).itens[0].suspensa, suspensa);
      value.programacao[0].campoDesconhecido = 'nao permitido';
      await assert.rejects(loadReleaseProgramming(context));
    }
  } finally { api.get = original; }
});
function response() {
  return { contexto: context, programacao: currentReleaseTemplate(context), escalaFinalizada: true, itens: currentReleaseTemplate(context).map(row => ({ ...row, carroProgramado: '4001' })),
    escala: { contexto: { ...context, turno: 'MATUTINO' }, revisao: 2, itens: [], cards: [], confirmadas: [],
      frota: ['4001'], bloqueados: [], reserva: ['4001'], ocupacoes: [], ciData: context.dataOperacao, cardsOrigem: 'salvo', omitidosPadrao: 0,
      fluxo: { status: 'FINALIZADA', ciFinalizada: true, proximaIniciada: false, iniciadaEm: '2026-10-23T16:00:00Z', finalizadaEm: '2026-10-23T17:00:00Z' } } };
}

test('cliente consulta data/periodo selecionados e valida escala matutina da mesma data no vespertino', async () => {
  const original = api.get;
  try {
    api.get = (async (path: string, options: unknown) => {
      assert.equal(path, '/solturas/programacao'); assert.deepEqual(options, { params: context });
      return response();
    }) as typeof api.get;
    const data = await loadReleaseProgramming(context);
    assert.equal(data.escala.contexto.turno, 'MATUTINO');
    assert.equal(data.itens[0].carroProgramado, '4001');
  } finally { api.get = original; }
});

test('cliente rejeita resposta de outra data, fonte errada, linha alterada ou lista parcial', async () => {
  const original = api.get;
  try {
    for (const mutate of [
      (value: any) => { value.contexto = { ...context, dataOperacao: '2026-10-23' }; },
      (value: any) => { value.escala.contexto.turno = 'VESPERTINO'; },
      (value: any) => { value.itens[0].linha = 'INCORRETA'; },
      (value: any) => { value.itens.pop(); },
      (value: any) => { value.itens[1].id = value.itens[0].id; },
      (value: any) => { value.escalaFinalizada = false; },
    ]) {
      const value = response(); mutate(value);
      api.get = (async () => value) as typeof api.get;
      await assert.rejects(loadReleaseProgramming(context));
    }
  } finally { api.get = original; }
});

test('sem escala finalizada cliente aceita somente programacao vazia, sem recorrer aos carros JSON', async () => {
  const original = api.get;
  try {
    const value = response(); value.escalaFinalizada = false; value.escala.fluxo.status = 'EM_PREPARACAO';
    api.get = (async () => value) as typeof api.get;
    await assert.rejects(loadReleaseProgramming(context));
    value.itens.forEach(row => { row.carroProgramado = ''; });
    assert.ok((await loadReleaseProgramming(context)).itens.every(row => row.carroProgramado === ''));
  } finally { api.get = original; }
});

test('vespertino aceita frota independente sem CI ou escala finalizada e recusa programados', async () => {
 const original = api.get;
 try {
  const evening = { ...context, turno: 'VESPERTINO' as const };
  const value = { ...response(), contexto: evening, programacao: currentReleaseTemplate(evening), escalaFinalizada: false,
    itens: currentReleaseTemplate(evening).map(row => ({ ...row, carroProgramado: '' })),
    escala: { ...response().escala, contexto: evening, fluxo: { status: 'NAO_INICIADA', ciFinalizada: false,
      proximaIniciada: false, iniciadaEm: null, finalizadaEm: null } } };
  api.get = (async () => value) as typeof api.get;
  assert.ok((await loadReleaseProgramming(evening)).itens.every(row => row.carroProgramado === ''));
  value.itens[0].carroProgramado = '4001';
  await assert.rejects(loadReleaseProgramming(evening));
 } finally { api.get = original; }
});

test('exceção oficial por data permite novas linhas e horários sem usar o JSON padrão', async () => {
  const original = api.get;
  try {
    const row = { id: 'trafego-9a367235-3370-4e41-81f2-317513ef8ee6', linha: 'NOVA', tabela: '2', saidaGaragem: '08:45', carroProgramado: '4001' };
    const value = { ...response(), programacao: [row], itens: [row] };
    api.get = (async () => value) as typeof api.get;
    const loaded = await loadReleaseProgramming(context);
    assert.equal(loaded.itens.length, 1);
    assert.equal(loaded.itens[0].linha, 'NOVA');
    assert.equal(loaded.itens[0].saidaGaragem, '08:45');
    value.itens = [{ ...row, linha: 'ADULTERADA' }];
    await assert.rejects(loadReleaseProgramming(context));
  } finally { api.get = original; }
});
