import type { TrafficCommand, TrafficModelCommand } from './trafficSchema';
import type { TrafficEditorDraft } from './trafficEditor';

type Catalog = { padroes: Omit<TrafficModelCommand, 'funcionamento'>[]; excecoes: TrafficCommand[] };

// A seleção representa a Escala operacional do mesmo contexto. Exceção da
// data tem prioridade; não permitir escolher um padrão que não será utilizado.
export function trafficScaleLinkOptions(catalog: Catalog | null, draft: TrafficEditorDraft | null) {
  if (!catalog || !draft || draft.tipo !== 'SOLTURA' || draft.contexto.turno === 'VESPERTINO') return [];
  const { garagem, escalaTipo, dataOperacao, dataOperacaoFinal } = draft.contexto;
  const turno = escalaTipo === 'SEG_SEX' ? 'MATUTINO' : 'PADRAO';
  const compatible = (item: Catalog['padroes'][number] | TrafficCommand) => item.tipo === 'ESCALA'
    && item.contexto.garagem === garagem && item.contexto.escalaTipo === escalaTipo && item.contexto.turno === turno;
  if (draft.funcionamento === 'DATA' && dataOperacaoFinal && dataOperacaoFinal > dataOperacao)
    return [{ key: 'periodo', label: 'Escala vigente em cada dia do per?odo' }];
  const exceptions = draft.funcionamento === 'DATA' && dataOperacao ? catalog.excecoes.filter(item => compatible(item)
    && item.contexto.dataOperacao <= dataOperacao && (item.contexto.dataOperacaoFinal ?? item.contexto.dataOperacao) >= dataOperacao) : [];
  const exception = exceptions.find(item => item.contexto.dataOperacao === dataOperacao
    && (item.contexto.dataOperacaoFinal ?? dataOperacao) === dataOperacao) ?? exceptions[0];
  if (exception) return [{ key: `data:${dataOperacao}`, label: `${exception.nome} · ${dataOperacao.split('-').reverse().join('/')}` }];
  const model = catalog.padroes.find(compatible);
  return model ? [{ key: `recorrente:${escalaTipo}`, label: `${model.nome} · Recorrente` }] : [];
}
