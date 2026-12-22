import { create } from 'zustand';
import type { TrafficCommand, TrafficModelCommand } from '../lib/trafficSchema';

export type Model = Omit<TrafficModelCommand, 'funcionamento'> & { chave: string };
export type Catalog = { padroes: Model[]; excecoes: TrafficCommand[] };
type Garage = 'VCG' | 'VCM';
type Entry = { catalog?: Catalog; expires?: number; pending?: Promise<void>; error?: string; generation: number };
export const trafficTTL = 5 * 60_000;

export const useTraffic = create<Partial<Record<Garage, Entry>>>(() => ({}));

export function invalidateTraffic(garage?: Garage) {
  if (!garage) { invalidateTraffic('VCG'); invalidateTraffic('VCM'); return; }
  clearOperationalReads(garage);
  useTraffic.setState(state => ({ [garage]: { generation: (state[garage]?.generation ?? 0) + 1 } }));
}

export function loadTraffic(garage: Garage, fetchCatalog: () => Promise<Catalog>, force = false) {
  const old = useTraffic.getState()[garage];
  if (old?.pending) return old.pending;
  if (!force && old?.catalog && (old.expires ?? 0) > Date.now()) return Promise.resolve();
  const generation = old?.generation ?? 0;
  const pending = Promise.resolve().then(fetchCatalog).then(catalog => {
    if (useTraffic.getState()[garage]?.pending !== pending) return;
    useTraffic.setState({ [garage]: { generation, catalog, expires: Date.now() + trafficTTL } });
  }).catch(error => {
    if (useTraffic.getState()[garage]?.pending !== pending) return;
    useTraffic.setState({ [garage]: { generation, error: error instanceof Error ? error.message : 'Não foi possível carregar.' } });
  });
  useTraffic.setState({ [garage]: { generation, pending, catalog: old?.catalog } });
  return pending;
}

// CI, frota e despachos mudam durante a operação. Só compartilhar leituras em andamento.
const reads = new Map<string, Promise<unknown>>();
export function clearOperationalReads(garage?: Garage) {
  for (const key of reads.keys()) if (!garage || key.startsWith(garage + '/')) reads.delete(key);
}
export function operationalRead<T>(kind: 'ESCALA' | 'SOLTURA',
  context: { garagem: Garage; escalaTipo: string; turno: string; dataOperacao: string }, load: () => Promise<T>) {
  const key = [context.garagem, kind, context.escalaTipo, context.turno, context.dataOperacao].join('/');
  const previous = reads.get(key);
  if (previous) return previous as Promise<T>;
  const pending = load().finally(() => { if (reads.get(key) === pending) reads.delete(key); });
  reads.set(key, pending);
  return pending;
}
