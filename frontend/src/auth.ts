import { useSyncExternalStore } from 'react';

export interface Session {
  token: string;
  clientId: string;
  scopes: string[];
  expiresAt: number;
}

const KEY = 'evolution.session';

function load(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const session = raw ? (JSON.parse(raw) as Session) : null;
    return session && session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

let session: Session | null = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Store de sesión sin dependencias de React (lo usa también el cliente HTTP).
 * Los componentes se suscriben con el hook `useSession`.
 */
export const auth = {
  get: () => session,
  isAuthenticated: () => !!session && session.expiresAt > Date.now(),
  token: () => session?.token ?? null,
  hasScope: (scope: string) => session?.scopes.includes(scope) ?? false,
  set(next: Session) {
    session = next;
    // sessionStorage (no localStorage): el token muere al cerrar la pestaña.
    sessionStorage.setItem(KEY, JSON.stringify(next));
    emit();
  },
  clear() {
    session = null;
    sessionStorage.removeItem(KEY);
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useSession(): Session | null {
  return useSyncExternalStore(auth.subscribe, auth.get);
}
