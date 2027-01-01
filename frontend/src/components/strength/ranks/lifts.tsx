'use client';
/** Ranks, Lifts: every ranked lift as a card in its own colour. */
import { useState } from 'react';
import { Button, Card, ChipRow, EmptyState, MoreRows, Progress, RankPlate, SectionHead, useFormat } from '@/components/kit';
import { liftHref } from '@/components/strength/ranks/you';
import type { ExerciseRank } from '@/lib/api/ranks';
import { GROUP_LABEL, MUSCLE_BY_ID, MUSCLE_GROUPS, type MuscleId } from '@/lib/muscles';
import { bestFirst } from '@/lib/rank-screens';
import { rankLabel, shownRank } from '@/lib/ranks';

type Order = 'best' | 'new' | 'muscle';
const PAGE = 20;
/** Kept while the app is open, so Back from a lift returns to the same place. */
const kept = { order: 'best' as Order, count: PAGE };

const groupOf = (l: ExerciseRank) => MUSCLE_BY_ID[l.primaryMuscle as MuscleId]?.group;

function inOrder(lifts: ExerciseRank[], order: Order): ExerciseRank[] {
  if (order === 'new') return [...lifts].sort((a, b) => b.lastTrainedAt.localeCompare(a.lastTrainedAt));
  const best = bestFirst(lifts);
  if (order === 'best') return best;
  const at = (l: ExerciseRank) => MUSCLE_GROUPS.indexOf(groupOf(l)!);
  return best.sort((a, b) => at(a) - at(b));
}

function Box({ value, unit }: { value: string | number; unit: string }) {
  return (
    <span
      className="flex min-w-0 flex-col items-center rounded-icon bg-ink px-0.5 py-1.5 text-chalk"
      // Equal boxes up to three characters; a longer weight takes more of the row.
      style={{ flex: `${Math.max(3, String(value).length)} 1 0%` }}
    >
      {/* And "182.5" is a size smaller. */}
      <span className={`${String(value).length > 4 ? 't-d4' : 't-d3'} max-w-full whitespace-nowrap`}>{value}</span>
      <span className="text-[0.6875rem] font-bold leading-tight">{unit}</span>
    </span>
  );
}

function LiftCard({ lift }: { lift: ExerciseRank }) {
  const fmt = useFormat();
  const rank = shownRank(lift.rank);
  const lp = Math.round(lift.rank.lp);
  const added = lift.bestWeightKg > 0;
  return (
    <Card tier={rank?.tier} href={liftHref(lift.exerciseId)} label={`${lift.name}, ${rankLabel(rank)}, ${fmt.set(lift.bestWeightKg, lift.bestReps)}`}>
      <span className="t-s flex flex-wrap justify-between gap-x-1 font-black">
        <span>{rankLabel(rank)}</span>
        {rank && <span>{lp} LP</span>}
      </span>
      <span className="flex justify-center">
        <RankPlate rank={rank} size={84} />
      </span>
      {/* Two lines kept whether or not the name needs them, so the boxes line up across the row. */}
      <span className="line-clamp-2 min-h-[2.8em] text-center font-black leading-[1.4] [overflow-wrap:anywhere]">{lift.name}</span>
      <span className="flex gap-2">
        {added && <Box value={fmt.weight(lift.bestWeightKg, { bare: true })} unit={fmt.unit} />}
        <Box value={lift.bestReps} unit={lift.bestReps === 1 ? 'rep' : 'reps'} />
      </span>
      <Progress label={`${lp} LP`} value={rank ? lp : 0} tone="ink" size="small" />
    </Card>
  );
}

// Two columns, one below 340 px or when the text is large: the width is in rem.
const Grid = ({ lifts }: { lifts: ExerciseRank[] }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-3">
    {lifts.map((l) => (
      <li key={l.exerciseId} className="flex min-w-0 [&>*]:w-full">
        <LiftCard lift={l} />
      </li>
    ))}
  </ul>
);

export default function Lifts({ lifts }: { lifts: ExerciseRank[] }) {
  const [order, setOrder] = useState(kept.order);
  const [count, setCount] = useState(kept.count);

  if (!lifts.length) {
    return (
      <EmptyState pose="lift-1" title="Nothing ranked yet." body="Finish a workout, or rank a lift you’ve done before.">
        <Button href="/ranks/calculator">Rank a lift</Button>
      </EmptyState>
    );
  }

  const shown = inOrder(lifts, order).slice(0, count);
  return (
    <>
      <ChipRow
        label="Order"
        items={[{ value: 'best', label: 'Best first' }, { value: 'new', label: 'Newest' }, { value: 'muscle', label: 'Muscle' }]}
        value={order}
        onChange={(v) => {
          setOrder((kept.order = v as Order));
          setCount((kept.count = PAGE));
        }}
      />
      {order === 'muscle' ? (
        MUSCLE_GROUPS.map((g) => {
          const mine = shown.filter((l) => groupOf(l) === g);
          if (!mine.length) return null;
          return (
            <section key={g} className="flex flex-col gap-3">
              <SectionHead title={GROUP_LABEL[g]} />
              <Grid lifts={mine} />
            </section>
          );
        })
      ) : (
        <Grid lifts={shown} />
      )}
      <MoreRows more={count < lifts.length} load={async () => setCount((kept.count = count + PAGE))} />
    </>
  );
}
