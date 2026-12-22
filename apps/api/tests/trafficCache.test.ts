import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { invalidateTraffic, loadTraffic, operationalRead, useTraffic, trafficTTL } from '../../web/src/stores/traffic';
import { trafficContentSchema } from '../src/services/trafficSchema';
import { currentReleaseTemplate, currentScaleTemplate } from '../src/data/scheduleTemplates';

test('catálogo deduplica, separa garagens e revalida por expiração e por comando', async () => {
  invalidateTraffic();
  let calls = 0;
  const load = async () => { calls++; return { padroes: [], excecoes: [] }; };
  await Promise.all([loadTraffic('VCG', load), loadTraffic('VCG', load)]);
  await loadTraffic('VCG', load);
  assert.equal(calls, 1);
  await loadTraffic('VCM', load);
  assert.equal(calls, 2);
  useTraffic.setState({ VCG: { ...useTraffic.getState().VCG!, expires: Date.now() - trafficTTL } });
  await loadTraffic('VCG', load);
  await loadTraffic('VCG', load, true);
  assert.equal(calls, 4);
  invalidateTraffic('VCG');
  assert.ok(useTraffic.getState().VCM?.catalog);
  assert.equal(useTraffic.getState().VCG?.catalog, undefined);
});

test('evento e logout descartam respostas atrasadas e erros permitem nova leitura', async () => {
  const old = loadTraffic('VCG', async () => ({ padroes: [], excecoes: [] }));
  invalidateTraffic('VCG');
  await old;
  assert.equal(useTraffic.getState().VCG?.catalog, undefined);
  await loadTraffic('VCG', async () => { throw Error('offline'); });
  assert.equal(useTraffic.getState().VCG?.error, 'offline');
  await loadTraffic('VCG', async () => ({ padroes: [], excecoes: [] }));
  assert.ok(useTraffic.getState().VCG?.catalog);
  invalidateTraffic();
  assert.equal(useTraffic.getState().VCG?.catalog, undefined);
  assert.equal(useTraffic.getState().VCM?.catalog, undefined);
});

test('leituras operacionais compartilham apenas chamadas simultâneas do mesmo contexto', async () => {
  const c = { garagem: 'VCG', escalaTipo: 'SEG_SEX', turno: 'MATUTINO', dataOperacao: '2026-12-22' } as const;
  let calls = 0;
  const get = async () => ++calls;
  assert.deepEqual(await Promise.all([operationalRead('ESCALA', c, get), operationalRead('ESCALA', c, get),
    operationalRead('SOLTURA', c, get)]), [1, 1, 2]);
  assert.equal(await operationalRead('ESCALA', c, get), 3);
});

test('SQL de importação reproduz as oito grades de origem e esvazia carros vespertinos', () => {
  const sql = readFileSync('docs/sql/2026-12-21-programacoes-banco.sql', 'utf8');
  const inserts = sql.split('INSERT @base VALUES ').slice(1);
  assert.equal(inserts.length, 8);
  const keys = new Set();
  for (const insert of inserts) {
    const [garage, type, day, shift] = insert.split('\n')[0].match(/'[^']+'/g)!.map(x => x.slice(1,-1));
    const context = { garagem: garage, escalaTipo: day, turno: shift } as Parameters<typeof currentScaleTemplate>[0];
    keys.add([garage,type,day,shift].join('/'));
    const payload = insert.split(');\n')[0].split(' AS nvarchar(max)) + ')[1];
    const json = [...payload.matchAll(/N'((?:''|[^'])*)'/g)].map(m => m[1].replaceAll("''", "'")).join('');
    const content = trafficContentSchema.parse(JSON.parse(json));
    assert.deepEqual(content.itens, type === 'ESCALA' ? currentScaleTemplate(context)
      : currentReleaseTemplate(context).map(row => ({ ...row, carroProgramado: '' })));
  }
  assert.equal(keys.size, 8);
});
