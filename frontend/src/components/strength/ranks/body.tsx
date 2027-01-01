'use client';
/** Ranks, Body: the figure coloured by rank, and the muscles from the weakest up. */
import { useState } from 'react';
import { Button, Card, LiftRow, SectionHead, TIER_HEX } from '@/components/kit';
import { BodyFit, type BodyTone } from '@/components/kit/body-map';
import MuscleSheet from '@/components/strength/muscle-sheet';
import type { RankOverview } from '@/lib/api/ranks';
import type { MuscleId } from '@/lib/muscles';
import { muscleName, weakestFirst } from '@/lib/rank-screens';
import { TIERS, TIER_LABEL, rankLabel, shownRank } from '@/lib/ranks';

const SHORT = 5;
/** Kept while the app is open, so Back from a lift finds the list as long as it was. */
let showAll = false;

export default function Body({ data }: { data: RankOverview }) {
  const [all, setAll] = useState(showAll);
  const [picked, setPicked] = useState<string | null>(null);
  const fills = Object.fromEntries(data.muscles.map((m) => [m.muscleId, m.rank.tier])) as Partial<Record<MuscleId, BodyTone>>;
  const rows = weakestFirst(data.muscles);
  const words = (id: string) => {
    const rank = shownRank(data.muscles.find((m) => m.muscleId === id)?.rank);
    return rank ? rankLabel(rank) : 'Not trained yet';
  };

  return (
    <>
      <Card>
        <BodyFit side="both" height={296} fills={fills} label="Your body, coloured by rank" onPick={setPicked} describe={words} />
        <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {TIERS.filter((t) => t !== 'unranked').map((t) => (
            <li key={t} className="t-s flex items-center gap-1.5 font-bold">
              <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: TIER_HEX[t] }} />
              {TIER_LABEL[t]}
            </li>
          ))}
        </ul>
      </Card>
      <SectionHead title="Weakest first" />
      <Card gap="loose">
        {(all ? rows : rows.slice(0, SHORT)).map((m) => (
          <LiftRow
            key={m.muscleId}
            name={muscleName(m.muscleId)}
            rank={m.rank}
            note={shownRank(m.rank) ? undefined : 'Not trained yet'}
            onPress={() => setPicked(m.muscleId)}
          />
        ))}
        {rows.length > SHORT && (
          <Button kind="line" size="small" onPress={() => setAll((showAll = !all))}>
            {all ? 'Show fewer' : `Show all ${rows.length}`}
          </Button>
        )}
      </Card>
      <MuscleSheet muscleId={picked} data={data} onClose={() => setPicked(null)} />
    </>
  );
}
