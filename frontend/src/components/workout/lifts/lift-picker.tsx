'use client';
/**
 * Choosing a lift. The builder, the live workout, the routine editor and the
 * calculator all open this one.
 *
 * Load-bearing: it is a sheet over the page and never a page of its own, so a
 * live workout stays mounted under it.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Bone, Button, ChipRow, EmptyState, IconButton, ListRow, MoreRows, RankPlate, SearchField, SectionHead, Sheet,
} from '@/components/kit';
import { useMedia } from '@/components/kit/shell/hooks';
import LiftCreate from '@/components/workout/lifts/lift-create';
import LiftHowTo from '@/components/workout/lifts/lift-howto';
import { GROUP_LABEL, MUSCLE_BY_ID, MUSCLE_GROUPS, musclesInGroup, muscleLabel, type MuscleGroup, type MuscleId } from '@/lib/muscles';
import { rankValue, shownRank } from '@/lib/ranks';
import { findLifts, useLifts, useMyLifts, type Lift } from '@/lib/workout/lifts';

type Sort = 'rank' | 'az' | 'performed' | 'muscle';
const PAGE = 40;

export default function LiftPicker({
  open, onClose, title, onPick, muscle,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  onPick: (lift: Lift) => void;
  /** Start on this muscle's group. */
  muscle?: string;
}) {
  const { list, error, reload } = useLifts();
  const mine = useMyLifts();
  const boxed = useMedia('(min-width: 360px)');
  const [words, setWords] = useState('');
  const [picked, setSort] = useState<Sort | null>(null);
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [count, setCount] = useState(PAGE);
  const [making, setMaking] = useState(false);
  const [howTo, setHowTo] = useState<Lift | null>(null);
  const sort: Sort = picked ?? (Object.keys(mine).length ? 'rank' : 'az');

  // Each opening starts clean, on the muscle it was opened for.
  useEffect(() => {
    if (!open) return;
    setWords('');
    setCount(PAGE);
    const wanted = MUSCLE_BY_ID[muscle as MuscleId]?.group as MuscleGroup | undefined;
    setSort(wanted ? 'muscle' : null);
    setGroup(wanted ?? 'chest');
  }, [open, muscle]);

  const rows = useMemo(() => {
    if (!list) return [];
    const byName = (a: Lift, b: Lift) => a.name.localeCompare(b.name);
    const value = (l: Lift) => rankValue(mine[l.id]?.rank);
    const sorted = [...list].sort(
      sort === 'rank' ? (a, b) => value(b) - value(a) || byName(a, b)
        : sort === 'performed' ? (a, b) => (mine[b.id]?.sets ?? 0) - (mine[a.id]?.sets ?? 0) || byName(a, b)
        : byName,
    );
    if (words) return findLifts(sorted, words);
    if (sort !== 'muscle') return sorted;
    const order: string[] = musclesInGroup(group).map((m) => m.id);
    return sorted
      .filter((l) => order.includes(l.primary[0]))
      .sort((a, b) => order.indexOf(a.primary[0]) - order.indexOf(b.primary[0]) || byName(a, b));
  }, [list, mine, sort, group, words]);

  const shown = rows.slice(0, count);
  const pick = (lift: Lift) => {
    onPick(lift);
    onClose();
  };
  const restart = () => setCount(PAGE);

  const row = (l: Lift) => {
    const sets = mine[l.id]?.sets ?? 0;
    return (
      <ListRow
        key={l.id}
        lead={boxed ? 'dumbbell' : undefined}
        title={l.name}
        sub={`${muscleLabel(l.primary[0] as MuscleId)}${sets > 0 ? `, ${sets} ${sets === 1 ? 'set' : 'sets'}` : ''}`}
        onPress={() => pick(l)}
        end={
          <span className="flex items-center gap-2">
            <RankPlate rank={shownRank(mine[l.id]?.rank)} size={44} />
            <IconButton plain icon="help" label={`How to do ${l.name}`} onPress={() => setHowTo(l)} />
          </span>
        }
      />
    );
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={title}
        tall
        foot={<Button kind="line" onPress={() => setMaking(true)}>Create an exercise</Button>}
      >
        <SearchField label="Search lifts" recent="lifts" initial={words} onSearch={(q) => { setWords(q); restart(); }} />
        <ChipRow
          label="Order"
          value={sort}
          items={[{ value: 'rank', label: 'By rank' }, { value: 'az', label: 'A to Z' }, { value: 'performed', label: 'Performed' }, { value: 'muscle', label: 'Muscle' }]}
          onChange={(v) => { setSort(v as Sort); restart(); }}
        />
        {sort === 'muscle' && !words && (
          <ChipRow
            label="Muscle group"
            value={group}
            items={MUSCLE_GROUPS.map((g) => ({ value: g, label: GROUP_LABEL[g] }))}
            onChange={(v) => { setGroup(v as MuscleGroup); restart(); }}
          />
        )}

        {!list ? (
          error ? (
            <EmptyState pose="face-shock" title="Couldn’t load the lifts." body="It needs a connection the first time.">
              <Button kind="line" onPress={() => void reload()}>Try again</Button>
            </EmptyState>
          ) : (
            <>{Array.from({ length: 6 }, (_, i) => <Bone key={i} h={52} />)}</>
          )
        ) : rows.length === 0 ? (
          <EmptyState pose="face-shock" title="Nothing called that." body="Check the spelling, or make it yourself.">
            {words && <Button onPress={() => setMaking(true)}>Create “{words}”</Button>}
          </EmptyState>
        ) : sort === 'muscle' && !words ? (
          musclesInGroup(group).map((m) => {
            const of = shown.filter((l) => l.primary[0] === m.id);
            if (!of.length) return null;
            return (
              <section key={m.id} className="flex flex-col gap-3">
                <SectionHead title={m.label} />
                {of.map(row)}
              </section>
            );
          })
        ) : (
          <div className="flex flex-col gap-3">{shown.map(row)}</div>
        )}
        <MoreRows more={count < rows.length} load={async () => setCount((n) => n + PAGE)} />
      </Sheet>
      <LiftCreate open={open && making} onClose={() => setMaking(false)} name={words} onMade={pick} />
      <LiftHowTo open={open && !!howTo} onClose={() => setHowTo(null)} liftId={howTo?.id ?? ''} name={howTo?.name ?? ''} />
    </>
  );
}
