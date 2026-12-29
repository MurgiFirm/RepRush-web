'use client';
/**
 * One muscle: its rank, the lifts that make it, and a way to train it.
 *
 * Why it remembers the last muscle: the sheet must still have something to draw
 * while it slides away.
 */
import { useState } from 'react';
import { Button, ListRow, Progress, RankPlate, Say, Sheet, useFormat } from '@/components/kit';
import { BodyMap } from '@/components/kit/body-map';
import { useCatalog } from '@/components/workout/exercise-picker';
import type { RankOverview } from '@/lib/api/ranks';
import type { MuscleId } from '@/lib/muscles';
import { daysSince, liftsFor, moreLifts, muscleName, muscleSide } from '@/lib/rank-screens';
import { rankLabel, rankTone, shownRank } from '@/lib/ranks';

export default function MuscleSheet({ muscleId, data, onClose }: { muscleId: string | null; data: RankOverview; onClose: () => void }) {
  const fmt = useFormat();
  const { list } = useCatalog();
  const [last, setLast] = useState(muscleId);
  if (muscleId && muscleId !== last) setLast(muscleId);
  const id = muscleId ?? last;
  const muscle = data.muscles.find((m) => m.muscleId === id);
  if (!id || !muscle) return null;

  const name = muscleName(id);
  const rank = shownRank(muscle.rank);
  const lp = Math.round(muscle.rank.lp);
  const lifts = liftsFor(id, data.exercises);
  const more = moreLifts(id, list ?? [], data.exercises);

  return (
    <Sheet
      open={!!muscleId}
      onClose={onClose}
      title={name}
      art={
        <BodyMap side={muscleSide(id)} height={270} fills={{ [id as MuscleId]: rank ? rank.tier : 'light' }} label={`Where your ${name.toLowerCase()} sit`} />
      }
      foot={<Button href={`/workout?focus=${id}`}>Train {name.toLowerCase()}</Button>}
    >
      <div className="flex items-center gap-4">
        <RankPlate rank={rank} size={84} />
        <p className="min-w-0 flex-1 font-bold">{rank ? `${rankLabel(rank)}, ${lp} LP` : 'Not trained yet'}</p>
      </div>
      <Progress label={`${name}: ${rank ? `${lp} LP` : 'not trained yet'}`} value={rank ? lp : 0} tone={rankTone(muscle.rank)} />
      {muscle.decay > 0 && <p className="t-s text-mute">Slipping. {daysSince(muscle.lastTrainedAt)} days without it.</p>}
      <h3 className="font-black">Lifts that count</h3>
      <div className="flex flex-col gap-3">
        {lifts.length === 0 && <p className="text-mute">Nothing here yet. One set changes that.</p>}
        {lifts.map((l) => (
          <ListRow
            key={l.exerciseId}
            lead="dumbbell"
            title={l.name}
            sub={fmt.set(l.bestWeightKg, l.bestReps)}
            end={<RankPlate rank={shownRank(l.rank)} size={44} />}
            href={`/ranks/lift/${encodeURIComponent(l.exerciseId)}`}
          />
        ))}
        {more.map((e) => (
          <ListRow key={e.id} lead="dumbbell" title={e.name} sub="Not ranked yet" end={<RankPlate rank={null} size={44} />} />
        ))}
      </div>
      <Say pose="face-wink">Two good sets a week does it.</Say>
    </Sheet>
  );
}
