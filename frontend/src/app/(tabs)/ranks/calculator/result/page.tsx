'use client';
/**
 * What the calculator found, as a whole screen.
 *
 * Load-bearing: `saved` is written to the phone before leaving, so coming Back
 * or reloading never records the same lift twice.
 */
import { useEffect, useState } from 'react';
import { Button, Moment, RankPlate, Rep, feel, toast, useFormat, useGo, useOnline } from '@/components/kit';
import { useMedia } from '@/components/kit/shell/hooks';
import { markSaved, readChecks, type Check } from '@/components/strength/calc-store';
import { ranksApi } from '@/lib/api/ranks';
import { sfx } from '@/lib/feedback';
import { rankLabel, shownRank, targetWords } from '@/lib/ranks';
import { statsChanged } from '@/lib/shell-stats';

export default function CalculatorResultPage() {
  const fmt = useFormat();
  const go = useGo();
  const { online } = useOnline();
  const short = useMedia('(max-height: 700px)');
  const [check, setCheck] = useState<Check | null>(null);

  useEffect(() => {
    const newest = readChecks()[0];
    if (!newest) return go('/ranks/calculator', { replace: true });
    setCheck(newest);
    // Only on arriving from the calculator, not on a reload.
    if (sessionStorage.getItem('reprush_calc_new')) {
      sessionStorage.removeItem('reprush_calc_new');
      if (shownRank(newest.rank)) {
        sfx('celebrate');
        feel('rankup');
      }
    }
  }, [go]);

  if (!check) return null;
  const rank = shownRank(check.rank);
  const lifted = fmt.set(check.weightKg, check.reps);

  const save = async () => {
    try {
      await ranksApi.record({ exerciseId: check.exerciseId, weightKg: check.weightKg, reps: check.reps });
      markSaved(check.at);
      statsChanged();
      toast(`${check.name} saved.`);
      go('/ranks?tab=lifts');
    } catch {
      toast('Couldn’t save it. Try again.', { bad: true });
    }
  };

  return (
    <Moment
      full
      tone={rank ? rank.tier : 'grey'}
      title={rank ? rankLabel(rank) : 'Not enough for a rank yet'}
      art={
        <>
          <p className="t-d3 max-w-[22rem] px-5 text-center text-ink">{check.name}, {lifted}</p>
          <RankPlate rank={rank} size={short ? 170 : 230} />
        </>
      }
      body={
        !rank ? 'Add weight or reps and try again.'
          : rank.tier === 'olympian' ? 'There is no next. That’s the top.'
            : check.next ? <span className="font-bold">Next up, {rankLabel(check.next.rank)}: {targetWords(check.next as Parameters<typeof targetWords>[0], fmt.unit)}</span>
              : undefined
      }
      foot={
        <>
          {check.saved ? (
            <Button kind="chalk" href="/ranks?tab=lifts">See my lifts</Button>
          ) : rank ? (
            <Button kind="chalk" onPress={save} disabled={!online} why="Needs a connection.">Save it</Button>
          ) : null}
          <button type="button" onClick={() => go('/ranks/calculator')} className="min-h-11 font-black text-ink underline underline-offset-4">
            Check another
          </button>
        </>
      }
    >
      <Rep pose="face-laugh" height={short ? 120 : 200} />
    </Moment>
  );
}
