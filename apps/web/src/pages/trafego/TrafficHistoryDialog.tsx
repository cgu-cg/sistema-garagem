import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { compareTrafficVersions, type TrafficHistoryVersion, type TrafficPeriod } from '@/lib/trafficHistory';
import type { TrafficCommand, TrafficRow } from '@/lib/trafficSchema';

export type TrafficHistorySelection =
  | { periods: TrafficPeriod }
  | { model: { chave: string; nome: string; contexto: Pick<TrafficCommand['contexto'], 'garagem'> } };

export function formatTrafficDate(date: string) {
  return date.split('-').reverse().join('/');
}

const registeredAt = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Campo_Grande',
});

function rowLabel(row: TrafficRow) {
  return [row.linha, row.tabela && 'Tabela ' + row.tabela, row.saidaGaragem && 'Saída ' + row.saidaGaragem].filter(Boolean).join(' · ');
}

export function TrafficHistoryDialog({ selection, onClose, onEdit }: {
  selection: TrafficHistorySelection;
  onClose: () => void;
  onEdit: (item: TrafficCommand) => void;
}) {
  const [versions, setVersions] = useState<TrafficHistoryVersion[] | null>(null);
  const [error, setError] = useState('');
  const model = 'model' in selection ? selection.model : null;
  const periods = 'periods' in selection ? selection.periods : null;

  useEffect(() => {
    if (!model) return;
    let cancelled = false;
    void api.get<TrafficHistoryVersion[]>('/trafego/programacoes/historico', {
      params: { chave: model.chave, garagem: model.contexto.garagem },
    }).then(data => { if (!cancelled) setVersions(data); })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : 'Não foi possível consultar o histórico.'); });
    return () => { cancelled = true; };
  }, [model]);

  const entries: TrafficHistoryVersion[] | null = periods?.map(record => ({ ...record, vigenteDesde: record.contexto.dataOperacao })) ?? versions;
  const name = model?.nome ?? periods?.[0].nome;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto rounded-2xl">
      <DialogTitle>Histórico da programação</DialogTitle>
      <DialogDescription>{name}</DialogDescription>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {!entries && !error && <p role="status" className="text-sm">Consultando histórico…</p>}
      {entries?.length === 0 && <p className="text-sm text-muted-foreground">Este modelo ainda não tem revisões salvas.</p>}
      {entries && <ol className="space-y-3">
        {entries.map((entry, index) => {
          const previous = index > 0 ? entries[index - 1] : null;
          const diff = previous ? compareTrafficVersions(previous, entry) : null;
          const record = periods?.[index];
          const end = record?.contexto.dataOperacaoFinal;
          const visibleChanges = diff && (diff.added.length || diff.removed.length || diff.changed.length || diff.reordered || diff.nameChanged || diff.linkChanged);
          return <li key={model ? entry.revisao : entry.vigenteDesde} className="rounded-xl border p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{formatTrafficDate(entry.vigenteDesde)}
                  {end && end !== entry.vigenteDesde && <> a {formatTrafficDate(end)}</>}
                </p>
                <p className="text-muted-foreground">{entry.itens.length} viagens{model && <> · Revisão {entry.revisao}</>}
                  {entry.registradoEm && <> · Salva em {registeredAt.format(new Date(entry.registradoEm))}</>}
                </p>
              </div>
              {record && <Button size="sm" variant="outline" onClick={() => onEdit(record)}>Editar vigência</Button>}
            </div>
            {!previous && <p className="mt-2 text-muted-foreground">Primeira versão disponível para comparação.</p>}
            {diff && !visibleChanges && <p className="mt-2 text-muted-foreground">A grade permanece igual à versão anterior.</p>}
            {diff && visibleChanges ? <div className="mt-3 space-y-2">
              {diff.nameChanged && <p>Nome: {previous?.nome} → {entry.nome}</p>}
              {diff.linkChanged && <p>Vínculo com Escala {entry.origemCarros ? 'ativado' : 'removido'}.</p>}
              {diff.reordered && <p>Ordem das viagens alterada.</p>}
              {!!diff.added.length && <details><summary className="cursor-pointer font-medium">{diff.added.length} incluída(s)</summary>
                <ul className="ml-4 list-disc">{diff.added.map(row => <li key={row.id}>{rowLabel(row)}</li>)}</ul>
              </details>}
              {!!diff.removed.length && <details><summary className="cursor-pointer font-medium">{diff.removed.length} retirada(s)</summary>
                <ul className="ml-4 list-disc">{diff.removed.map(row => <li key={row.id}>{rowLabel(row)}</li>)}</ul>
              </details>}
              {!!diff.changed.length && <details><summary className="cursor-pointer font-medium">{diff.changed.length} alterada(s)</summary>
                <ul className="ml-4 list-disc space-y-2">{diff.changed.map(({ row, changes }) => <li key={row.id}>
                  <span className="font-medium">{rowLabel(row)}</span>
                  <ul className="text-muted-foreground">{changes.map(change => <li key={change.label}>{change.label}: {change.from} → {change.to}</li>)}</ul>
                </li>)}</ul>
              </details>}
            </div> : null}
          </li>;
        }).reverse()}
      </ol>}
    </DialogContent>
  </Dialog>;
}
