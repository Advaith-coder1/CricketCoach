import { useState } from 'react';
import type { Account as A } from '../data/account.ts';
import { createProfile, deleteAccount } from '../data/store.ts';
import { Gate } from './Gate.tsx';

export default function Account({ account }: { account: A }) {
  const [name, setName] = useState(''), [born, setBorn] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const run = (work: () => Promise<unknown>) => { setBusy(true); setError(''); work().catch((e: Error) => setError(e.message)).finally(() => setBusy(false)); };
  if (account.state === 'in' && !account.profile && !account.problem) {
    return (
      <div className="narrow">
        <h1>Set up your account</h1>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await createProfile(name, born); await account.refresh(); }); }}>
          <label>Username<input required autoCapitalize="none" autoComplete="off" spellCheck={false} pattern="[A-Za-z0-9_]{3,20}" title="3 to 20 letters, numbers or underscores" value={name} onChange={(e) => setName(e.target.value)} />
            <small>Friends add you with this, so you may not want to use your full name.</small></label>
          <label>Date of birth<input required type="date" value={born} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBorn(e.target.value)} />
            <small>You need to be 13 or older. We only keep whether you are 18 or over, not the date.</small></label>
          <button disabled={busy}>Create account</button>
        </form>
        {error && <p role="alert" className="err">{error}</p>}
        <button className="plain" onClick={() => run(account.signOut)}>Sign out</button>
        <button className="plain" onClick={() => run(async () => { await deleteAccount(); await account.signOut(); })}>Delete my sign-in</button>
      </div>
    );
  }
  return (
    <Gate account={account} title="Your account" intro="An account saves your results, so you can see your progress and share practice with friends.">
      <div className="narrow">
        <h1>{account.profile?.username}</h1>
        <p>We store your username, saved results, friends and posts. We never store your videos.</p>
        <div className="actions"><button className="second" onClick={() => run(account.signOut)}>Sign out</button></div>
        <h2>Delete account</h2>
        {sure ? (
          <><p>This deletes your account, results, posts and friends for good. It cannot be undone.</p>
            <div className="actions"><button disabled={busy} onClick={() => run(async () => { await deleteAccount(); await account.signOut(); })}>Delete everything</button><button className="second" onClick={() => setSure(false)}>Keep my account</button></div></>
        ) : <button className="second" onClick={() => setSure(true)}>Delete my account</button>}
        {error && <p role="alert" className="err">{error}</p>}
      </div>
    </Gate>
  );
}
