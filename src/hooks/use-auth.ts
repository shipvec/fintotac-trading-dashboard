import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type AuthUser = { id: string; email: string };
export function toAuthUser(session: Session | null): AuthUser | null {
  return session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null;
}
// Kept fresh by the auth listener in src/routes/__root.tsx; never subscribe to auth changes elsewhere.
export const authUserQuery = queryOptions({
  queryKey: ['auth-user'],
  queryFn: async () => toAuthUser((await supabase.auth.getSession()).data.session),
  staleTime: Infinity,
});
export function useAuthUser() {
  return useQuery(authUserQuery);
}
export function useMember() {
  const { data: user, isPending } = useAuthUser();
  const profile = useQuery({
    queryKey: ['profile', user?.id ?? ''],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('display_name').eq('id', user!.id).maybeSingle();
      return data?.display_name ?? null;
    },
  });
  const name = profile.data || user?.email.split('@')[0] || 'Member';
  return { user: user ?? null, name, isPending };
}
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.removeQueries({ predicate: q => q.queryKey[0] !== 'auth-user' });
    await supabase.auth.signOut();
    await navigate({ to: '/login', replace: true });
  };
}
