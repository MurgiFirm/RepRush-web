'use client';
/** Ranks, You: the Bodyrank as a win, or how far off it still is. */
import { Button, Card, Icon, LiftRow, ListRow, Progress, RankPlate, Say, SectionHead, useFormat } from '@/components/kit';
import NeedsCard from '@/components/strength/needs-card';
import type { ExerciseRank, RankOverview } from '@/lib/api/ranks';
import { bestFirst, placing, weakLine } from '@/lib/rank-screens';
import { dropWords, nextRank, rankLabel, rankTone, shownRank, strongerThan } from '@/lib/ranks';

export const liftHref = (id: string) => `/ranks/lift/${encodeURIComponent(id)}`;

function Placements({ data, main }: { data: RankOverview; main?: boolean }) {
  const { done, required } = data.bodyrank.placements;
  // Without a sex and a bodyweight no plate can be shown, and the card above has the one red button.
  const waiting = data.needs.length > 0;
  const full = !waiting && done >= required;
  const best = waiting ? [] : bestFirst(data.exercises).slice(0, required);
  return (
    <Card>
      <SectionHead title={full ? 'Your best lifts' : 'Placement lifts'} end={full || waiting ? undefined : `${done} of ${required}`} />
      {/* Five across, and the plates give way before the card does. */}
      <ul className="grid grid-cols-5 justify-items-center gap-2 [&_svg]:h-auto [&_svg]:max-w-full">
        {Array.from({ length: full ? best.length : required }, (_, i) => (
          <li key={best[i]?.exerciseId ?? i} className="flex min-w-0 justify-center">
            <RankPlate rank={shownRank(best[i]?.rank)} size={54} />
          </li>
        ))}
      </ul>
      <Button kind={waiting ? 'line' : 'rush'} href="/ranks/calculator">{main ? 'Rank a lift' : 'Rank another lift'}</Button>
    </Card>
  );
}

function Hero({ data }: { data: RankOverview }) {
  const fmt = useFormat();
  const { rank, drop } = data.bodyrank;
  const next = nextRank(rank);
  const lp = Math.round(rank.lp);
  return (
    <Card hero tier={rank.tier}>
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="font-black">Your Bodyrank</h2>
        <RankPlate rank={rank} size={170} />
        <p className="t-d1">{rankLabel(rank)}</p>
        <p className="font-bold">Stronger than {strongerThan(rank)}% of lifters</p>
        {next ? (
          <div className="t-s flex w-full items-center gap-3 font-black">
            <span className="whitespace-nowrap">{lp} LP</span>
            <span className="min-w-0 flex-1">
              <Progress label={`${lp} LP towards ${rankLabel(next)}`} value={lp} tone="ink" />
            </span>
            <span className="whitespace-nowrap">{rankLabel(next)}</span>
          </div>
        ) : (
          <p className="t-s font-bold">Top of the ladder. There’s nothing above this.</p>
        )}
        {drop && <p className="t-s">{dropWords(drop, fmt.weight)}</p>}
      </div>
    </Card>
  );
}

function Predicted({ data }: { data: RankOverview }) {
  const { rank, placements } = data.bodyrank;
  const shown = data.needs.length ? null : shownRank(rank);
  const left = placements.required - placements.done;
  return (
    <Card hero>
      <div className="flex flex-col items-center gap-3 text-center">
        {shown && <h2 className="font-bold text-mute">Predicted rank</h2>}
        <RankPlate rank={null} size={170} />
        <p className="t-d1">{shown ? `${rankLabel(shown)}?` : 'No rank yet'}</p>
        <p className="t-s text-mute">
          {!shown
            ? 'Finish a workout or rank a lift you’ve already done.'
            : left === 1
              ? 'Rank one more lift and this becomes official.'
              : left > 1
                ? `Rank ${left} more lifts and this becomes official.`
                : 'Keep lifting and this becomes official.'}
        </p>
      </div>
    </Card>
  );
}

export default function You({ data }: { data: RankOverview }) {
  const top: ExerciseRank[] = bestFirst(data.exercises).slice(0, 3);
  if (data.needs.length || placing(data.bodyrank)) {
    return (
      <>
        <NeedsCard needs={data.needs} />
        <Predicted data={data} />
        <Placements data={data} main />
        <Say pose="face-wink">No pressure. Some pressure.</Say>
      </>
    );
  }
  return (
    <>
      <Hero data={data} />
      <Say pose="clipboard">{weakLine(data.bodyrank.rank, data.muscles)}</Say>
      <Placements data={data} />
      {top.length > 0 && (
        <Card gap="loose">
          {top.map((l) => (
            <LiftRow key={l.exerciseId} name={l.name} rank={l.rank} href={liftHref(l.exerciseId)} />
          ))}
          <ListRow title="All lifts" end={<Icon name="next" />} href="/ranks?tab=lifts" />
        </Card>
      )}
    </>
  );
}
