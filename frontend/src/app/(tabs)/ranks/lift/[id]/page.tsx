'use client';
/** One lift's rank: where it stands, what to beat, and how the estimated max has moved. */
import { useParams } from 'next/navigation';
import {
  BackBar, Bone, Button, Card, EmptyState, Icon, Line, ListRow, Loaded, Progress, RankPlate, RankToBeat, Screen, SectionHead,
  day, useFormat, useLoad,
} from '@/components/kit';
import NeedsCard from '@/components/strength/needs-card';
import { ranksApi, type LiftDetail } from '@/lib/api/ranks';
import { useAuth } from '@/lib/auth-context';
import { bestSet, dayBests } from '@/lib/rank-screens';
import { dropWords, rankLabel, shownRank, strongerThan, targetWords } from '@/lib/ranks';

function Hero({ lift }: { lift: LiftDetail }) {
  const rank = shownRank(lift.rank?.rank);
  const lp = Math.round(rank?.lp ?? 0);
  return (
    <Card hero tier={rank?.tier}>
      <div className="flex flex-col items-center gap-2 text-center">
        <RankPlate rank={rank} size={150} />
        <p className="t-d1">{rank ? rankLabel(rank) : 'No rank yet'}</p>
        {rank ? (
          <>
            <p className="font-bold">Stronger than {strongerThan(rank)}% of lifters</p>
            <div className="w-full pt-1">
              <Progress label={`${lp} LP`} value={lp} tone="ink" />
            </div>
          </>
        ) : (
          <p className="t-s text-mute">Do one set of 1 to 12 reps and it gets one.</p>
        )}
      </div>
    </Card>
  );
}

function Details({ lift }: { lift: LiftDetail }) {
  const fmt = useFormat();
  const best = bestSet(lift.history);
  const days = dayBests(lift.history);
  const max = bestSet(days)?.e1rm ?? 0;
  const next = lift.nextState === 'climbing' ? lift.next : null;
  const drop = lift.rank?.drop;

  return (
    <>
      <NeedsCard needs={lift.needs} />
      <Hero lift={lift} />
      {best && (
        <Card>
          <ListRow lead="trophy" title="Best set" sub={day(best.at)} end={<span className="font-black">{fmt.set(best.weightKg, best.reps)}</span>} />
          {next && <RankToBeat rank={next.rank} label={`Do this for ${rankLabel(next.rank)}`} target={targetWords(next, fmt.unit)} progress={next.progress} />}
          {next?.reps === 12 && <p className="t-s text-mute">Ranks count up to 12 reps. Go heavier to climb.</p>}
          {lift.nextState === 'top' && <p className="font-bold">Top of the ladder. Only you can beat this now.</p>}
          {drop && <p className="t-s text-mute">{dropWords(drop, fmt.weight)}</p>}
        </Card>
      )}
      {max > 0 && (
        <Card>
          <SectionHead title="Estimated max" end={fmt.weight(max)} />
          {days.length > 1 ? (
            <Line
              label="Estimated max, day by day"
              points={days.map((d) => ({ x: Date.parse(d.at), y: fmt.fromKg(d.e1rm), text: `${fmt.weight(d.e1rm)} on ${day(d.at)}` }))}
            />
          ) : (
            <p className="text-mute">One more workout and there’s a line here.</p>
          )}
        </Card>
      )}
    </>
  );
}

export default function LiftRankPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  // The route gives the id as it sits in the address.
  const exercise = decodeURIComponent(id);
  const from = useLoad<LiftDetail | null>(`ranks/lift/${exercise}`, () =>
    ranksApi.lift(exercise, user).catch((e) => {
      if (e?.response?.status === 404) return { data: null };
      throw e;
    }));
  const name = from.data?.exercise.name ?? 'Lift';

  return (
    <Screen
      title={name}
      top={<BackBar title={name} parent="/ranks?tab=lifts" />}
      foot={from.data ? <Button href={`/workout?lift=${encodeURIComponent(exercise)}`}>Train it</Button> : undefined}
    >
      <Loaded from={from} what="this lift" bones={<><Bone h={300} /><Bone h={140} /><Bone h={200} /></>}>
        {(lift) =>
          lift ? (
            <Details lift={lift} />
          ) : (
            <EmptyState pose="face-shock" title="No such lift." body="It may have been renamed.">
              <Button href="/ranks?tab=lifts">See your lifts</Button>
            </EmptyState>
          )
        }
      </Loaded>
    </Screen>
  );
}
