import { useCallback, useEffect, useState } from 'react';
import { configured, db, ok } from './client.ts';

export type Profile = { id: string; username: string };
export type Account = {
  state: 'off' | 'loading' | 'out' | 'in';
  user: { id: string } | null;
  profile: Profile | null;
  friendsOpen: boolean;
  problem: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

export function useAccount(): Account {
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [friendsOpen, setOpen] = useState(false);
  const [state, setState] = useState<Account['state']>(configured ? 'loading' : 'off');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    let stop: (() => void) | undefined, gone = false;
    db().then((c) => {
      const { data } = c.auth.onAuthStateChange((_e, s) => {
        // Keep the same object for the same person, so a token refresh does not reload everything.
        setUser((u) => (s ? (u?.id === s.user.id ? u : { id: s.user.id }) : null));
        if (!s) { setProfile(null); setOpen(false); setState('out'); }
      });
      stop = () => data.subscription.unsubscribe();
      if (gone) stop();
    }).catch(() => setState('out'));
    return () => { gone = true; stop?.(); };
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const c = await db();
      const [p, open] = await Promise.all([c.from('profiles').select('id, username').eq('id', user.id).maybeSingle(), c.rpc('friends_open')]);
      setProfile(ok(p) as Profile | null); setOpen(ok(open) === true); setProblem(null);
    } catch (e) { setProblem((e as Error).message); }
    setState('in');
  }, [user]);
  useEffect(() => { void refresh(); }, [refresh]);

  return {
    state, user, profile, friendsOpen, problem, refresh,
    signIn: async () => { 
      const { error } = await (await db()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } });
      if (error) throw new Error('Sign-in did not start. Please try again.');
    },
    signOut: async () => { await (await db()).auth.signOut({ scope: 'local' }); },
  };
}
