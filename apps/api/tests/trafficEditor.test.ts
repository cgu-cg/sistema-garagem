import type { TrafficCommand } from '../../web/src/lib/trafficSchema';
import { compareTrafficVersions, groupTrafficPeriods } from '../../web/src/lib/trafficHistory';
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeTrafficDate, editDatedTraffic, editRecurringTraffic, trafficEditorPayload } from '../../web/src/lib/trafficEditor';
import { trafficModelCommandSchema } from '../src/services/trafficSchema';

const item = { tipo: 'ESCALA' as const, nome: 'Escala padrão', revisao: 2,
  contexto: { garagem: 'VCG' as const, escalaTipo: 'SEG_SEX' as const, turno: 'MATUTINO' as const },
  itens: [{ id: 'linha1', linha: '302', tabela: '1', carroProgramado: '3253', saidaGaragem: '04:00' }] };

test('editor conserva vinculo ao abrir e salvar recorrente ou excecao', () => {
  const linked = { ...item, tipo: 'SOLTURA' as const, origemCarros: 'ESCALA' as const };
  assert.equal(trafficEditorPayload(editRecurringTraffic(linked)).origemCarros, 'ESCALA');
  assert.equal(trafficEditorPayload(editDatedTraffic({ ...linked, contexto: { ...linked.contexto, dataOperacao: '2026-11-09' } })).origemCarros, 'ESCALA');
});
test('editar recorrente abre linhas e funcionamento sem exigir data ou formulário de criação', () => {
  const draft = editRecurringTraffic(item);
  assert.equal(draft.funcionamento, 'RECORRENTE'); assert.equal(draft.contexto.dataOperacao, '');
  draft.itens[0].linha = 'EDITADA'; assert.equal(item.itens[0].linha, '302');
  const payload = trafficEditorPayload(draft);
  assert.ok('funcionamento' in payload); assert.equal('dataOperacao' in payload.contexto, false);
  assert.equal(payload.revisao, 2); assert.equal(payload.itens[0].linha, 'EDITADA');
});
test('editar data conserva origem e revisão ao mudar para sábado; não vira outro cadastro', () => {
  const original = { ...item, contexto: { ...item.contexto, dataOperacao: '2026-11-09' } };
  const draft = changeTrafficDate(editDatedTraffic(original), '2026-11-14');
  assert.equal(draft.contexto.escalaTipo, 'SABADO'); assert.equal(draft.contexto.turno, 'PADRAO');
  assert.equal(draft.origem?.dataOperacao, '2026-11-09'); assert.equal(draft.revisao, 2);
  const payload = trafficEditorPayload(draft);
  assert.ok(!('funcionamento' in payload)); assert.equal(payload.contexto.dataOperacao, '2026-11-14');
  assert.equal('origem' in payload ? payload.origem?.dataOperacao : '', '2026-11-09');
});
test('primeira edição do JSON recebe IDs próprios; modelo salvo conserva os IDs', () => {
  assert.equal(editRecurringTraffic({ ...item, revisao: 0 }, () => 'novo').itens[0].id, 'trafego-novo');
  assert.equal(editRecurringTraffic(item, () => 'novo').itens[0].id, 'linha1');
  assert.ok(!trafficModelCommandSchema.safeParse({ ...item, funcionamento: 'RECORRENTE', contexto: { ...item.contexto, dataOperacao: '2026-11-09' } }).success);
});

test('histórico reúne vigências contíguas e separa exceções sobrepostas e intervalos independentes', () => {
  const period = (start: string, end: string, turno: 'MATUTINO' | 'VESPERTINO' = 'MATUTINO'): TrafficCommand => ({
    tipo: 'SOLTURA', nome: 'Férias', revisao: 1, itens: [],
    contexto: { garagem: 'VCG', escalaTipo: 'SEG_SEX', turno, dataOperacao: start, dataOperacaoFinal: end },
  } as const);
  const first = period('2026-12-09', '2026-12-14');
  const second = period('2026-12-15', '2026-12-17');
  const third = period('2026-12-18', '2027-01-31');
  const point = period('2026-12-12', '2026-12-12');
  const other = period('2027-02-02', '2027-02-03');
  const evening = period('2026-12-15', '2026-12-17', 'VESPERTINO');
  assert.deepEqual(groupTrafficPeriods([third, other, second, point, evening, first]),
    [[other], [first, second, third], [evening], [point]]);
});

test('histórico mostra retiradas, inclusões e alterações sem transformar renumeração em edição', () => {
  const row = (id: string, ordem: number, saidaGaragem = '04:30') => ({
    id, ordem, linha: id, tabela: '1', carroProgramado: '', saidaGaragem,
  });
  const snapshot = (itens: ReturnType<typeof row>[]) => ({
    nome: 'Férias', revisao: 1, vigenteDesde: '2026-12-15', itens,
  });
  const change = compareTrafficVersions(
    snapshot([row('073', 1), row('230', 2), row('474', 3)]),
    snapshot([row('230', 1, '04:45'), row('474', 2), row('020', 3)]),
  );
  assert.deepEqual(change.added.map(item => item.id), ['020']);
  assert.deepEqual(change.removed.map(item => item.id), ['073']);
  assert.deepEqual(change.changed.map(item => [item.row.id, item.changes]), [
    ['230', [{ label: 'Saída da garagem', from: '04:30', to: '04:45' }]],
  ]);
  assert.equal(change.reordered, false);
});

test('período vespertino mantém o turno ao começar em um sábado', () => {
  const draft = editDatedTraffic({ ...item, tipo: 'SOLTURA', itens: [{ ...item.itens[0], carroProgramado: '' }],
    contexto: { ...item.contexto, dataOperacao: '2026-12-18', turno: 'VESPERTINO' } });
  const changed = changeTrafficDate(draft, '2026-12-19');
  assert.equal(changed.contexto.escalaTipo, 'SEG_SEX');
  assert.equal(changed.contexto.turno, 'VESPERTINO');
});

test('editor envia a vigência separada do período e limpa o motivo na reabertura', () => {
  const contexto = { ...item.contexto, dataOperacao: '2026-01-01', dataOperacaoFinal: '2026-01-30' };
  const draft = editDatedTraffic({ ...item, contexto, programacaoId: 8 });
  const payload = trafficEditorPayload({ ...draft, aplicarDesde: '2026-01-06', motivo: ' Ajuste ' });
  assert.ok('aplicarDesde' in payload);
  assert.deepEqual(payload.contexto, contexto);
  assert.deepEqual(payload.origem, contexto);
  assert.equal(payload.aplicarDesde, '2026-01-06');
  assert.equal(payload.motivo, 'Ajuste');
  assert.equal(editDatedTraffic(payload).motivo, undefined);
});
