import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { toast } from 'sonner';

const CHECK_INTERVAL = 60_000;
const IDLE_TIME = 15_000;
const RELOAD_KEY = 'garagem:app-version-reload';
const TOAST_ID = 'garagem:app-version';
const activityEvents = ['pointerdown', 'keydown', 'input', 'scroll'] as const;

const UpdatePermission = createContext<MutableRefObject<boolean> | null>(null);

export function useAllowAutomaticUpdate(allowed: boolean) {
  const permission = useContext(UpdatePermission);
  useLayoutEffect(() => {
    if (!permission) return;
    permission.current = allowed;
    return () => { permission.current = false; };
  }, [allowed, permission]);
}

export function AppVersionProvider({ children }: { children: ReactNode }) {
  const permission = useRef(false);
  const lastActivity = useRef(Date.now());
  const [available, setAvailable] = useState<string | null>(null);

  useEffect(() => {
    const current = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content;
    if (!current) return;

    let pending: AbortController | undefined;
    let active = true;
    const noteActivity = () => { lastActivity.current = Date.now(); };

    async function checkVersion() {
      if (pending || document.visibilityState !== 'visible' || !navigator.onLine) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await fetch('/app-version', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const { version } = await response.json();
        if (active && typeof version === 'string' && /^[\da-f-]{36}$/i.test(version)) {
          setAvailable(version === current ? null : version);
        }
      } catch {
        // Sem rede ou deploy em andamento. A próxima consulta tenta novamente.
      } finally {
        window.clearTimeout(timeout);
        pending = undefined;
      }
    }

    void checkVersion();
    const interval = window.setInterval(checkVersion, CHECK_INTERVAL);
    window.addEventListener('focus', checkVersion);
    window.addEventListener('online', checkVersion);
    document.addEventListener('visibilitychange', checkVersion);
    for (const event of activityEvents) window.addEventListener(event, noteActivity, true);

    return () => {
      active = false;
      pending?.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', checkVersion);
      window.removeEventListener('online', checkVersion);
      document.removeEventListener('visibilitychange', checkVersion);
      for (const event of activityEvents) window.removeEventListener(event, noteActivity, true);
    };
  }, []);

  useEffect(() => {
    const version = available;
    if (!version) return;

    function reloadWhenIdle(version: string) {
      if (!permission.current || !navigator.onLine || document.visibilityState !== 'visible'
          || !document.hasFocus() || Date.now() - lastActivity.current < IDLE_TIME
          || document.activeElement?.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
          || document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) return;

      try {
        // Uma tentativa por versão e por aba, inclusive se o HTML antigo voltar.
        if (sessionStorage.getItem(RELOAD_KEY) === version) return;
        sessionStorage.setItem(RELOAD_KEY, version);
      } catch {
        return;
      }
      window.location.reload();
    }

    toast.info('Nova versão disponível', {
      id: TOAST_ID,
      duration: Infinity,
      description: 'Se estiver editando, salve antes de atualizar.',
      action: {
        label: 'Atualizar',
        onClick: event => {
          if (!permission.current && !window.confirm('Já concluiu o trabalho nesta tela? A página será recarregada.')) {
            event.preventDefault();
            return;
          }
          window.location.reload();
        },
      },
    });

    reloadWhenIdle(version);
    const interval = window.setInterval(() => reloadWhenIdle(version), 1_000);
    return () => {
      window.clearInterval(interval);
      toast.dismiss(TOAST_ID);
    };
  }, [available]);

  return <UpdatePermission.Provider value={permission}>{children}</UpdatePermission.Provider>;
}
