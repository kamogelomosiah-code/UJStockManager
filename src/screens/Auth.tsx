import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { checkCredentials, friendlyAuthError } from '../cloud/errors.ts';
import { IconLink, LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

export function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const account = useAccount();
  const creating = mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const shell = (body: React.ReactNode) => (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/')} label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">{creating ? 'Create account' : 'Sign in'}</span>}
      />
      <main className="mx-auto max-w-sm px-6 py-10">{body}</main>
    </div>
  );

  if (!account.ready) {
    return shell(<p className="text-center text-subtle">Connecting… this can take a few seconds the first time.</p>);
  }
  if (!account.available) {
    return shell(
      <div className="space-y-4 text-center">
        <p className="text-subtle">Accounts aren’t switched on for this site yet. You can read the whole Bible without one.</p>
        <LinkButton href={link('/')}>Back to home</LinkButton>
      </div>,
    );
  }
  if (account.ready && account.user) {
    return shell(
      <div className="space-y-4 text-center">
        <p>
          You’re signed in as <strong className="break-all">{account.user.email}</strong>.
        </p>
        <LinkButton href={link('/')}>Go to home</LinkButton>
      </div>,
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = checkCredentials(email, password, creating);
    if (problem) return setError(problem);
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setBusy(true);
    try {
      await (creating ? account.cloud.signUp(email, password) : account.cloud.signIn(email, password));
      navigate('/'); // signed in: straight to home
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  };

  return shell(
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">{creating ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-subtle">
          {creating ? `Keep your place in ${APP_NAME} on every device.` : 'Sign in to pick up where you left off.'}
        </p>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Email</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={field}
          required
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Password</span>
        <input
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
          required
        />
        {creating && <span className="mt-1.5 block text-sm text-subtle">At least 8 characters</span>}
      </label>

      <div aria-live="polite" className="min-h-5 text-sm">
        {error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      </div>

      <PrimaryButton type="submit" disabled={busy} className="sm:w-full">
        {busy ? 'One moment…' : creating ? 'Sign up' : 'Sign in'}
      </PrimaryButton>

      <div className="flex flex-col items-center gap-3 text-sm">
        {!creating && account.cloud?.capabilities.email && (
          <a href={link(`/reset?email=${encodeURIComponent(email.trim())}`)} className="font-medium text-accent underline-offset-2 hover:underline">
            Forgot password?
          </a>
        )}
        <a href={creating ? link('/signin') : link('/signup')} className="font-medium text-accent underline-offset-2 hover:underline">
          {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </a>
        <a href={link('/')} className="text-subtle underline-offset-2 hover:underline">
          Keep reading without an account
        </a>
      </div>
    </form>,
  );
}
