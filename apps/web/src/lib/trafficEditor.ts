import { defaultScheduleSelection } from './scheduleSelection';
import { copyTrafficBase } from './trafficBases';
import { trafficCommandSchema, trafficModelCommandSchema, type TrafficCommand, type TrafficModelCommand } from './trafficSchema';

export type TrafficEditorDraft = TrafficCommand & { funcionamento: 'DATA' | 'RECORRENTE' };
export function editDatedTraffic(item: TrafficCommand): TrafficEditorDraft {
  return { ...structuredClone(item), aplicarDesde: undefined, motivo: undefined, origem: { ...item.contexto }, funcionamento: 'DATA' };
}
export function editRecurringTraffic(item: Omit<TrafficModelCommand, 'funcionamento'>, makeId?: () => string): TrafficEditorDraft {
  return { tipo: item.tipo, nome: item.nome, revisao: item.revisao, origemCarros: item.origemCarros,
    itens: item.revisao === 0 && makeId ? copyTrafficBase(item.itens, makeId) : structuredClone(item.itens),
    funcionamento: 'RECORRENTE', contexto: { ...item.contexto, dataOperacao: '' } };
}
export function changeTrafficDate(draft: TrafficEditorDraft, date: string): TrafficEditorDraft {
  const { dataOperacao, dataOperacaoFinal } = draft.contexto;
  const singleDay = !dataOperacaoFinal || dataOperacaoFinal === dataOperacao;
  const escalaTipo = draft.contexto.turno === 'VESPERTINO' ? 'SEG_SEX' : singleDay && date ? defaultScheduleSelection(date).dayType : draft.contexto.escalaTipo;
  const end = singleDay || date > dataOperacaoFinal ? date : dataOperacaoFinal;
  return { ...draft, contexto: { ...draft.contexto, dataOperacao: date, ...(dataOperacaoFinal !== undefined ? { dataOperacaoFinal: end } : {}), escalaTipo,
    turno: escalaTipo !== 'SEG_SEX' ? 'PADRAO' : draft.contexto.turno === 'PADRAO' ? 'MATUTINO' : draft.contexto.turno } };
}
export function trafficEditorPayload(draft: TrafficEditorDraft) {
  const { tipo, nome, revisao, itens, origemCarros } = draft;
  if (draft.funcionamento === 'RECORRENTE') {
    const { dataOperacao: _date, dataOperacaoFinal: _end, ...contexto } = draft.contexto;
    return trafficModelCommandSchema.parse({ tipo, nome, revisao, itens, origemCarros, contexto, funcionamento: 'RECORRENTE' });
  }
  return trafficCommandSchema.parse({ tipo, nome, revisao, itens, origemCarros, contexto: draft.contexto, ...(draft.aplicarDesde ? { aplicarDesde: draft.aplicarDesde, motivo: draft.motivo } : {}), ...(draft.origem ? { origem: draft.origem } : {}) });
}
