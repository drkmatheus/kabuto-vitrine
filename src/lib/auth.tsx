/* eslint-disable react-refresh/only-export-components -- o contexto e o hook moram juntos de propósito */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { translateAuthError } from './authErrors';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

/** `error: null` significa sucesso. As mensagens já vêm traduzidas. */
export type AuthOutcome = { error: string | null };

export interface AuthValue {
  status: AuthStatus;
  /** `false` quando as variáveis VITE_SUPABASE_* não foram definidas. */
  configured: boolean;
  user: { id: string; email: string | null } | null;
  accessToken: string | null;
  /** `true` depois que o usuário abre o link de recuperação de senha. */
  recovering: boolean;
  signIn: (email: string, password: string) => Promise<AuthOutcome>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthOutcome>;
  updatePassword: (password: string) => Promise<AuthOutcome>;
}

export const AuthContext = createContext<AuthValue | null>(null);

const NOT_CONFIGURED: AuthOutcome = {
  error: 'A autenticação ainda não está configurada neste ambiente.',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>(supabase ? 'loading' : 'unauthenticated');
  const [recovering, setRecovering] = useState(false);

  // T29: restaura a sessão ao carregar e reage a login, logout, renovação e expiração.
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const apply = (next: Session | null) => {
      setSession(next);
      setStatus(next ? 'authenticated' : 'unauthenticated');
    };

    supabase.auth
      .getSession()
      .then(({ data }) => active && apply(data.session))
      .catch(() => active && apply(null));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      apply(next);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthOutcome> => {
    if (!supabase) return NOT_CONFIGURED;
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      return { error: error ? translateAuthError(error.message) : null };
    } catch (error) {
      return { error: translateAuthError(error instanceof Error ? error.message : '') };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      setSession(null);
      setStatus('unauthenticated');
      setRecovering(false);
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthOutcome> => {
    if (!supabase) return NOT_CONFIGURED;
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      return { error: error ? translateAuthError(error.message) : null };
    } catch (error) {
      return { error: translateAuthError(error instanceof Error ? error.message : '') };
    }
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<AuthOutcome> => {
    if (!supabase) return NOT_CONFIGURED;
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setRecovering(false);
      return { error: error ? translateAuthError(error.message) : null };
    } catch (error) {
      return { error: translateAuthError(error instanceof Error ? error.message : '') };
    }
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      configured: isSupabaseConfigured,
      user: session ? { id: session.user.id, email: session.user.email ?? null } : null,
      accessToken: session?.access_token ?? null,
      recovering,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [status, session, recovering, signIn, signOut, requestPasswordReset, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return value;
}
