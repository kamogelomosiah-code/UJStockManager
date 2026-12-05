// Who is using the app right now, and what they may do.
// The owner (Owner passcode) can do everything. A device signed in with the Staff passcode is a shared
// till: each person picks their name and types their PIN, and gets their role's permissions.
import { createContext, useContext } from 'react';
import { DEFAULT_PERMS, type Perm, type Settings, type StaffMember } from './types';

export interface Access {
  name: string;
  role: 'owner' | 'manager' | 'cashier';
  isOwner: boolean;
  can: (p: Perm | 'settings') => boolean;
  /** Back to the "who's using" screen (shared devices with staff set up). */
  lock?: () => void;
}

export const rolePerms = (s: Settings) => ({ manager: s.rolePerms?.manager ?? DEFAULT_PERMS.manager, cashier: s.rolePerms?.cashier ?? DEFAULT_PERMS.cashier });

export function accessFor(owner: boolean, member: StaffMember | null, s: Settings, lock?: () => void): Access {
  if (owner) return { name: 'Owner', role: 'owner', isOwner: true, can: () => true };
  const role = member?.role || 'cashier';
  const perms = new Set(rolePerms(s)[role]);
  return { name: member?.name || 'Staff', role, isOwner: false, can: (p) => p !== 'settings' && perms.has(p), lock };
}

export const AccessCtx = createContext<Access>({ name: 'Someone', role: 'cashier', isOwner: false, can: () => false });
export const useAccess = () => useContext(AccessCtx);
export const ROLE_LABEL = { owner: 'Owner', manager: 'Manager', cashier: 'Cashier' } as const;
