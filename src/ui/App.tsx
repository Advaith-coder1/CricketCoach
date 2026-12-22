import { lazy, Suspense, useEffect, useState } from 'react';
import { useAccount } from '../data/account.ts';
import { Analyze } from './Analyze.tsx';

const Progress = lazy(() => import('./Progress.tsx'));
const Friends = lazy(() => import('./Friends.tsx'));
const About = lazy(() => import('./About.tsx'));
const Account = lazy(() => import('./Account.tsx'));

const TABS = [['', 'Analyze'], ['progress', 'Progress'], ['friends', 'Friends'], ['about', 'How it works']] as const;
const read = () => location.hash.replace(/^#\/?/, '').split(/[?&]/)[0];

export function App() {
  const [page, setPage] = useState(read);
  const account = useAccount();
  useEffect(() => {
    const on = () => { setPage(read()); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const known = [...TABS.map((t) => t[0]), 'account'] as string[];
  const at = known.includes(page) ? page : page.startsWith('add/') ? 'friends' : '';
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="#/"><img src="/icon.svg" alt="" width="26" height="26" />CricketCoach</a>
        <nav aria-label="Main">
          {TABS.map(([id, label]) => <a key={id} href={`#/${id}`} aria-current={at === id ? 'page' : undefined}>{label}</a>)}
        </nav>
        <a className="who" href="#/account" aria-current={at === 'account' ? 'page' : undefined}>
          {account.user ? account.profile?.username ?? 'Account' : 'Sign in'}
        </a>
      </header>
      <main id="main">
        {/* Analyze stays mounted, so looking at another page does not lose a clip. */}
        <div hidden={at !== ''}><Analyze account={account} /></div>
        <Suspense fallback={<p className="quiet">Loading</p>}>
          {at === 'progress' && <Progress account={account} />}
          {at === 'friends' && <Friends account={account} invite={page.startsWith('add/') ? decodeURIComponent(page.slice(4)) : null} />}
          {at === 'about' && <About />}
          {at === 'account' && <Account account={account} />}
        </Suspense>
      </main>
    </>
  );
}
