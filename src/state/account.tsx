import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadCloud } from '../cloud/index.ts';
import type { Cloud, CloudUser } from '../cloud/types.ts';
import { accountsConfigured } from '../config.ts';
import { adoptPlace, getPlace, subscribePlace } from '../lib/place.ts';
import { adoptPrefs, getPrefs, subscribePrefs } from '../lib/prefs.ts';
import { startSync } from '../lib/syncRunner.ts';

interface Account {
  /** False when no account service is configured: the app still works, just without sign-in. */
  available: boolean;
  /** The account service has loaded and we know whether someone is signed in. */
  ready: boolean;
  cloud: Cloud | null;
  user: CloudUser | null;
}

const AccountContext = createContext<Account>({ available: false, ready: true, cloud: null, user: null });
export const useAccount = () => useContext(AccountContext);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [ready, setReady] = useState(!accountsConfigured);

  // Load the account service after the first screen is up, so the app opens fast.
  useEffect(() => {
    if (!accountsConfigured) return;
    let cancelled = false;
    loadCloud().then(
      (c) => !cancelled && setCloud(c),
      (e) => {
        console.warn('Accounts could not be loaded', e);
        if (!cancelled) setReady(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cloud) return;
    return cloud.onUser((u) => {
      setUser(u);
      setReady(true);
    });
  }, [cloud]);

  // While signed in, keep this device and the account in step.
  const uid = user?.uid;
  useEffect(() => {
    if (!cloud || !uid) return;
    return startSync(cloud, uid, { getPlace, adoptPlace, subscribePlace, getPrefs, adoptPrefs, subscribePrefs });
  }, [cloud, uid]);

  const value = useMemo(() => ({ available: accountsConfigured, ready, cloud, user }), [ready, cloud, user]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
