import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { AuthChangeEvent, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

type Session = { user: User | null; loading: boolean };
type Store = {
  session: Session;
  started: boolean;
  listeners: Set<() => void>;
  eventListeners: Set<(event: AuthChangeEvent) => void>;
};

// The session lives in one page-wide store rather than in a React provider, so a button that
// reads it keeps working even when the preview serves a page shell older than the button.
const SERVER_SESSION: Session = { user: null, loading: true };
const globalStore = globalThis as { __headaweyAuthStore?: Store };
const store = (globalStore.__headaweyAuthStore ??= {
  session: SERVER_SESSION,
  started: false,
  listeners: new Set(),
  eventListeners: new Set(),
});

// The only auth-state subscriber in the app: pages read the session from useAuth().
function subscribe(listener: () => void) {
  store.listeners.add(listener);
  if (!store.started) {
    store.started = true;
    supabase.auth.onAuthStateChange((event, session) => {
      store.session = { user: session?.user ?? null, loading: false };
      store.listeners.forEach((notify) => notify());
      store.eventListeners.forEach((notify) => notify(event));
    });
  }
  return () => {
    store.listeners.delete(listener);
  };
}

const getSession = () => store.session;
const getServerSession = () => SERVER_SESSION;

// Refreshes route guards and cached data when the visitor signs in, out or updates the account.
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    const onEvent = (event: AuthChangeEvent) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    };
    store.eventListeners.add(onEvent);
    const unsubscribe = subscribe(() => {});
    return () => {
      store.eventListeners.delete(onEvent);
      unsubscribe();
    };
  }, [router, queryClient]);

  return <>{children}</>;
}

export function useAuth(): AuthState {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading } = useSyncExternalStore(subscribe, getSession, getServerSession);

  const userId = user?.id;
  const adminQuery = useQuery({
    queryKey: ["is-admin", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.navigate({ to: "/", replace: true });
  }, [queryClient, router]);

  return { user, loading, isAdmin: Boolean(userId) && adminQuery.data === true, signOut };
}
