import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconLink, LinkButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { usePrefs, updatePrefs } from '../lib/prefs.ts';
import type { TextSize, Theme } from '../lib/types.ts';
import { useAccount } from '../state/account.tsx';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-6 last:border-b-0">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">{title}</h2>
      {children}
    </section>
  );
}

function Choice<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-card p-1">
      {options.map(([id, text]) => (
        <button
          key={id}
          role="radio"
          aria-checked={value === id}
          onClick={() => onPick(id)}
          className={`min-h-11 rounded-lg px-3 text-[15px] font-medium ${value === id ? 'bg-accent text-on-accent' : 'text-ink hover:bg-line'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SettingsScreen() {
  const prefs = usePrefs();
  const account = useAccount();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await account.cloud?.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href="#/" label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="text-base font-semibold">Settings</h1>}
      />
      <main className="mx-auto max-w-xl px-6 py-2">
        <Section title="Text size">
          <Choice<TextSize>
            label="Text size"
            value={prefs.textSize}
            options={[
              ['small', 'Small'],
              ['medium', 'Medium'],
              ['large', 'Large'],
            ]}
            onPick={(textSize) => updatePrefs({ textSize })}
          />
          <p className="scripture mt-4 text-ink" style={{ fontSize: `var(--scripture-size)` }}>
            In the beginning God created the heavens and the earth.
          </p>
        </Section>

        <Section title="Appearance">
          <Choice<Theme>
            label="Light or dark"
            value={prefs.theme}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            onPick={(theme) => updatePrefs({ theme })}
          />
        </Section>

        <Section title="Your name">
          <label className="block">
            <span className="mb-2 block text-sm text-subtle">Shown in your greeting on the home page</span>
            <input
              value={prefs.name}
              onChange={(e) => updatePrefs({ name: e.target.value.slice(0, 40) })}
              placeholder="First name"
              autoComplete="given-name"
              className="h-12 w-full rounded-xl border border-line bg-card px-4 text-base outline-none focus:border-accent"
            />
          </label>
        </Section>

        {account.available && (
          <Section title="Account">
            {!account.ready ? (
              <p className="text-subtle">Checking your account…</p>
            ) : account.user ? (
              <div className="space-y-4">
                <p>
                  Signed in as <strong className="break-all font-semibold">{account.user.email}</strong>. Your place and settings follow you to
                  other devices.
                </p>
                {!account.user.emailVerified && account.cloud?.capabilities.email && (
                  <p className="text-sm text-subtle">We sent a link to your email to confirm your address. You can keep reading in the meantime.</p>
                )}
                <SecondaryButton onClick={signOut} disabled={signingOut}>
                  Sign out
                </SecondaryButton>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-subtle">Sign in to keep your place and settings on every device. Reading never needs an account.</p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <LinkButton href="#/signin">Sign in</LinkButton>
                  <LinkButton href="#/signup" variant="secondary">
                    Create account
                  </LinkButton>
                </div>
              </div>
            )}
          </Section>
        )}
      </main>
    </div>
  );
}
