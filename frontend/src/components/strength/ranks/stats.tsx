'use client';
/** Ranks, Stats: where the next rank is closest, how the lifts spread, this week's rank-ups. */
import { useSyncExternalStore } from 'react';
import { Bars, Button, Card, Donut, EmptyState, LiftRow, SectionHead, TIER_HEX, useFormat } from '@/components/kit';
import { liftHref } from '@/components/strength/ranks/you';
import type { RankOverview } from '@/lib/api/ranks';
import { getPrefs } from '@/lib/feedback';
import { closest, spread, weekCounts } from '@/lib/rank-screens';
import { TIER_LABEL, rankLabel, targetWords } from '@/lib/ranks';

/** Settings → Calendar, live like the units. */
function useFirstDay(): number {
  return useSyncExternalStore(
    (changed) => {
      window.addEventListener('reprush:prefs', changed);
      return () => window.removeEventListener('reprush:prefs', changed);
    },
    () => (getPrefs().weekStart === 'sunday' ? 0 : 1),
    () => 1,
  );
}

export default function Stats({ data }: { data: RankOverview }) {
  const fmt = useFormat();
  const firstDay = useFirstDay();

  if (!data.exercises.length) {
    return (
      <EmptyState pose="clipboard" title="No numbers yet." body="Rank a few lifts and this fills up.">
        <Button href="/ranks/calculator">Rank a lift</Button>
      </EmptyState>
    );
  }

  const near = closest(data.exercises);
  const tiers = spread(data.exercises);
  const lifts = tiers.reduce((n, t) => n + t.count, 0);
  const week = weekCounts(data.rankUps, firstDay);

  return (
    <>
      <Card gap="loose">
        <SectionHead title="Closest rank-ups" />
        {near.map((l) => (
          <LiftRow
            key={l.exerciseId}
            name={l.name}
            rank={l.rank}
            note={`${targetWords(l.next!, fmt.unit)} for ${rankLabel(l.next!.rank)}`}
            href={liftHref(l.exerciseId)}
          />
        ))}
        {near.length === 0 && <p className="text-mute">Every lift is at the top. Show-off.</p>}
      </Card>

      <Card>
        <SectionHead title="Your spread" />
        <div className="flex flex-wrap items-center justify-center gap-5">
          <div className="relative max-w-full">
            <Donut label="Lifts by rank" parts={tiers.map((t) => ({ label: TIER_LABEL[t.tier], value: t.count, tone: t.tier }))} />
            <span aria-hidden className="t-d2 absolute inset-0 flex items-center justify-center">{lifts}</span>
          </div>
          <ul className="flex min-w-0 flex-[1_1_8rem] flex-col gap-2">
            {tiers.map((t) => (
              <li key={t.tier} className="flex items-center justify-between gap-2 font-bold">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: TIER_HEX[t.tier] }} />
                  {TIER_LABEL[t.tier]}
                </span>
                <span className="font-black">{t.count}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="t-s text-center text-mute">{lifts} ranked {lifts === 1 ? 'lift' : 'lifts'}</p>
      </Card>

      <Card>
        <SectionHead title="Rank-ups this week" end={String(week.total)} />
        {week.total === 0 ? (
          <p className="text-mute">None yet. The week’s still going.</p>
        ) : (
          <Bars
            label={`${week.total} rank-ups this week`}
            mark={week.today}
            data={week.days.map((d) => ({ label: d.letter, value: d.value }))}
          />
        )}
      </Card>
    </>
  );
}
