import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { checkCredentials, friendlyAuthError } from '../cloud/errors.ts';
import { LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-xl border border-line bg-card px-4 text-base outline-none focus:border-accent';

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <TopBar title={<span className="text-base font-semibold">{title}</span>} />
      <main className="mx-auto max-w-sm px-6 py-10">{children}</main>
    </div>
  );
}

/** Opened from the link in the "reset your password" email. */
export function ResetPassword({ token }: { token: string }) {
  const account = useAccount();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!account.ready) return <Shell title="New password"><p className="text-center text-subtle">Connecting…</p></Shell>;
  if (!account.available || !token) {
    return (
      <Shell title="New password">
        <div className="space-y-4 text-center">
          <p className="text-subtle">{token ? 'Accounts aren’t switched on for this site.' : 'This link is incomplete. Ask for a new one from the sign-in page.'}</p>
          <LinkButton href="#/signin">Go to sign in</LinkButton>
        </div>
      </Shell>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = checkCredentials('a@b.co', password, true);
    if (problem) return setError(problem);
    setError('');
    setBusy(true);
    try {
      await account.cloud!.confirmReset(token, password);
      navigate('/'); // signed in with the new password
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  };

  return (
    <Shell title="New password">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Choose a new password</h1>
          <p className="mt-2 text-subtle">You’ll be signed in once it’s saved.</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">New password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} required />
          <span className="mt-1.5 block text-sm text-subtle">At least 8 characters</span>
        </label>
        <div aria-live="polite" className="min-h-5 text-sm">
          {error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        </div>
        <PrimaryButton type="submit" disabled={busy} className="sm:w-full">
          {busy ? 'One moment…' : 'Save password'}
        </PrimaryButton>
      </form>
    </Shell>
  );
}

/** Opened from the link in the "confirm your email" message. */
export function VerifyEmail({ token }: { token: string }) {
  const account = useAccount();
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!account.ready) return;
    if (!account.cloud || !token) {
      setState('failed');
      setMessage(token ? 'Accounts aren’t switched on for this site.' : 'This link is incomplete.');
      return;
    }
    let live = true;
    account.cloud.verifyEmail(token).then(
      () => live && setState('done'),
      (e) => {
        if (!live) return;
        setState('failed');
        setMessage(friendlyAuthError(e));
      },
    );
    return () => {
      live = false;
    };
  }, [account.ready, account.cloud, token]);

  return (
    <Shell title="Confirm email">
      <div className="space-y-4 text-center">
        <p className={state === 'failed' ? 'font-medium' : ''} aria-live="polite">
          {state === 'working' ? 'Confirming your email…' : state === 'done' ? 'Thanks, your email is confirmed.' : message}
        </p>
        {state !== 'working' && <LinkButton href="#/">Go to home</LinkButton>}
      </div>
    </Shell>
  );
}
