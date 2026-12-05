import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

const base =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition-opacity disabled:opacity-50 sm:w-auto sm:min-w-56';

/** The one main action on a screen. */
export function PrimaryButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} bg-accent text-on-accent hover:opacity-90 ${className}`} />;
}

/** A link that looks like a button, for moving between screens. */
export function LinkButton({ variant = 'primary', className = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: 'primary' | 'secondary' }) {
  const look = variant === 'primary' ? 'bg-accent text-on-accent hover:opacity-90' : 'border border-accent text-accent hover:bg-card';
  return <a {...props} className={`${base} ${look} ${className}`} />;
}

export function SecondaryButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} border border-accent text-accent hover:bg-card ${className}`} />;
}

/** Top bar used on every screen except home: a back/home button on the left, the title in the middle. */
export function TopBar({ left, title, right }: { left?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-page/95 backdrop-blur" data-topbar>
      <div className="mx-auto grid h-14 max-w-3xl grid-cols-[3rem_1fr_3rem] items-center px-2">
        <div className="flex justify-start">{left}</div>
        <div className="min-w-0 text-center">{title}</div>
        <div className="flex justify-end">{right}</div>
      </div>
    </header>
  );
}

export function IconLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a href={href} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-card">
      {children}
    </a>
  );
}
