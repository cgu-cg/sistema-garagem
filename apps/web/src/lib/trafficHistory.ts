import type { TrafficCommand, TrafficRow } from './trafficSchema';

export type TrafficHistoryVersion = Pick<TrafficCommand, 'nome' | 'revisao' | 'itens' | 'origemCarros'> & {
  vigenteDesde: string;
  registradoEm?: string;
  vigenteAte?: string;
  autor?: string;
  motivo?: string | null;
  record?: TrafficCommand;
};

export type TrafficPeriod = TrafficCommand[];

export function groupTrafficPeriods(entries: readonly TrafficCommand[]): TrafficPeriod[] {
  const byContext = new Map<string, TrafficCommand[]>();
  for (const item of entries) {
    const { garagem, escalaTipo, turno } = item.contexto;
    const key = JSON.stringify([item.tipo, garagem, escalaTipo, turno, item.nome]);
    const matching = byContext.get(key) ?? [];
    matching.push(item);
    byContext.set(key, matching);
  }

  const groups: TrafficPeriod[] = [];
  for (const entries of byContext.values()) {
    const byEnd = new Map<string, TrafficPeriod[]>();
    const starts = new Map<string, number>();
    for (const { contexto } of entries) starts.set(contexto.dataOperacao, (starts.get(contexto.dataOperacao) ?? 0) + 1);
    for (const item of entries.sort((a, b) => a.contexto.dataOperacao.localeCompare(b.contexto.dataOperacao))) {
      const { dataOperacao: start, dataOperacaoFinal: end = start } = item.contexto;
      const previousDay = new Date(Date.parse(start + 'T12:00:00Z') - 86_400_000).toISOString().slice(0, 10);
      const predecessors = byEnd.get(previousDay);
      const predecessor = starts.get(start) === 1 && predecessors?.length === 1 ? predecessors[0] : undefined;
      const group = predecessor ?? [];
      if (predecessor) byEnd.delete(previousDay);
      else groups.push(group);
      group.push(item);
      byEnd.set(end, [...(byEnd.get(end) ?? []), group]);
    }
  }
  return groups.sort((a, b) => b[b.length - 1].contexto.dataOperacao.localeCompare(a[a.length - 1].contexto.dataOperacao));
}

const fields = [
  ['linha', 'Linha'], ['tabela', 'Tabela'], ['carroProgramado', 'Carro programado'],
  ['saidaGaragem', 'Saída da garagem'], ['chegadaGaragem', 'Chegada à garagem'],
  ['inicioLinha', 'Início da linha'], ['inicioBairro', 'Início no bairro'],
  ['ordemTerminal', 'Ordem no terminal'], ['tipo', 'Tipo'], ['observacoes', 'Observações'],
] as const;

export function compareTrafficVersions(before: TrafficHistoryVersion, after: TrafficHistoryVersion) {
  const oldRows = new Map(before.itens.map(row => [row.id, row]));
  const newRows = new Map(after.itens.map(row => [row.id, row]));
  const display = (value: string | number | undefined) => value === '' || value === undefined ? '—' : String(value);
  const rowValue = (row: TrafficRow, field: typeof fields[number][0]) => field === 'tipo' ? row.tipo ?? 'REGULAR' : row[field];
  const changed = after.itens.flatMap(row => {
    const previous = oldRows.get(row.id);
    if (!previous) return [];
    const changes = fields.flatMap(([field, label]) => {
      const from = display(rowValue(previous, field)), to = display(rowValue(row, field));
      return from === to ? [] : [{ label, from, to }];
    });
    return changes.length ? [{ row, changes }] : [];
  });
  const oldOrder = before.itens.filter(row => newRows.has(row.id)).map(row => row.id);
  const newOrder = after.itens.filter(row => oldRows.has(row.id)).map(row => row.id);

  return {
    added: after.itens.filter(row => !oldRows.has(row.id)),
    removed: before.itens.filter(row => !newRows.has(row.id)),
    changed,
    reordered: oldOrder.some((id, index) => newOrder[index] !== id),
    nameChanged: before.nome !== after.nome,
    linkChanged: before.origemCarros !== after.origemCarros,
  };
}
