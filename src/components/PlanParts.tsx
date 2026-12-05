import { ArrowRight, CalendarDays } from 'lucide-react';
import { dayLabel, type Plan, type PlanSummary } from '../lib/plan.ts';
import { link, planPath, readPath } from '../lib/router.ts';
import type { PlanProgress } from '../lib/types.ts';

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-tonal" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(value > 0 ? 3 : 0, value * 100)}%` }} />
    </div>
  );
}

/** Where a day's reading starts. */
export const dayHref = (plan: Plan, day: number) => {
  const first = plan.days[day - 1]?.[0];
  return first ? link(readPath(first.book, first.chapter, first.from)) : link(planPath(plan.id));
};

export const daysText = (n: number) => (n === 1 ? '1 day' : `${n} days`);

/** A plan someone is following: today's reading and how far they are. */
export function ActivePlanCard({ plan, progress, day }: { plan: Plan; progress: PlanProgress; day: number }) {
  const total = plan.days.length;
  return (
    <div className="rounded-[28px] bg-card p-5">
      <a href={link(planPath(plan.id))} className="block">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Day {day} of {total}
        </p>
        <p className="mt-1 font-semibold">{plan.title}</p>
        <p className="mt-0.5 truncate text-sm text-subtle">{dayLabel(plan.days[day - 1])}</p>
      </a>
      <div className="mt-4 flex items-center gap-4">
        <div className="flex-1">
          <ProgressBar value={progress.done.length / total} label={`${progress.done.length} of ${total} days read`} />
        </div>
        <a href={dayHref(plan, day)} className="inline-flex h-10 items-center gap-1 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm hover:brightness-110">
          Read <ArrowRight size={15} />
        </a>
      </div>
    </div>
  );
}

/** A plan in a list. */
export function PlanTile({ plan, byline }: { plan: PlanSummary; byline?: string }) {
  return (
    <a href={link(planPath(plan.id))} className="flex h-full flex-col rounded-3xl bg-card p-5 transition hover:bg-tonal/60 active:scale-[0.99]">
      <p className="font-semibold leading-snug">{plan.title}</p>
      {plan.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-subtle">{plan.description}</p>}
      <p className="mt-auto flex items-center gap-1.5 pt-3 text-xs font-medium text-muted">
        <CalendarDays size={14} />
        {daysText(plan.dayCount)}
        {byline && <span className="truncate"> · {byline}</span>}
      </p>
    </a>
  );
}
