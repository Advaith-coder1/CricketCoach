import { useEffect, useState, type ReactNode } from 'react';
import type { Account } from '../data/account.ts';
import { googleReady } from '../data/client.ts';

/** Shows the sign-in step a page needs, or the page itself. */
export function Gate({ account, title, intro, children }: { account: Account; title: string; intro: string; children: ReactNode }) {
  const [google, setGoogle] = useState<boolean | null>(null), [error, setError] = useState('');
  const out = account.state === 'out';
  useEffect(() => { if (out) void googleReady().then(setGoogle); }, [out]);
  if (account.state === 'in' && account.profile) return <>{children}</>;
  return (
    <div className="narrow">
      <h1>{title}</h1>
      <p>{intro}</p>
      {account.state === 'loading' && <p className="quiet">Checking your account</p>}
      {(account.state === 'off' || (out && google === false)) && <p className="warn">Sign-in is not open yet. You can <a href="#/">analyze videos</a> without an account.</p>}
      {out && google && (
        <>
          <button onClick={() => account.signIn().catch((e: Error) => setError(e.message))}>Continue with Google</button>
          <p className="quiet">You need to be 13 or older. Google shares your name, email address and picture with our sign-in service. We never show them to anyone.</p>
        </>
      )}
      {account.state === 'in' && (account.problem
        ? <><p role="alert" className="err">{account.problem}</p><button onClick={() => void account.refresh()}>Try again</button></>
        : !account.profile && <a href="#/account">Finish setting up your account</a>)}
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}
