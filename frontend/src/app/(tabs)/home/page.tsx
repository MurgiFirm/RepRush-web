'use client';
/**
 * Home (screens `home`, `firsthome`, `restday`, `resume`): what to do today, at
 * one look. `faceOf` picks the face.
 *
 * Load-bearing: the running workout is read from this phone, not only from the
 * server, so it shows at once and without signal.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { gameApi, goalsApi, homeApi } from '@/lib/api';
import type { HomeSummary } from '@/lib/api/home';
import type { Goal } from '@/lib/api/goals';
import { getPrefs } from '@/lib/feedback';
import { getActiveSession, subscribeActiveSession, type ActiveSession } from '@/lib/active-session';
import { materializeSets, resolveSessionId } from '@/lib/offline';
import type { MuscleId } from '@/lib/muscles';
import { BodyFit } from '@/components/kit/body-map';
import {
  Bars, Bone, Button, Card, Gauge, Icon, ListRow, Loaded, Progress, Rep, Say, Screen, SectionHead,
  TopBar, clock, day, mins, num, useFormat, useLoad,
  type IconName, type Pose,
} from '@/components/kit';
import { useMedia } from '@/components/kit/shell/hooks';
import { FIRE, TIRED, faceOf, focusLine, recoveryLine, trendOf, usualMinutes, type Face } from '@/components/strength/home-face';

const WEEK = 7 * 86_400_000;

export default function HomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const summary = useLoad<HomeSummary>('home/summary', () => homeApi.summary());
  const game = useLoad<{ quests: { weekly: { done: boolean }[] } }>('game/me', () => gameApi.me());
  const running = useRunning();

  // The two feeds that used to be tabs here live on Friends now.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'friends') router.replace('/friends');
    if (tab === 'discovery') router.replace('/friends?feed=discovery');
  }, [router]);

  const data = summary.data;
  const face = faceOf({
    running: !!running,
    todayState: data?.today.state,
    bestStreak: data?.user.bestStreak,
    status: data?.recovery.status,
  });
  // Until the server or this phone has said which face, drawing one would flash the wrong one.
  const known = !!data || !!summary.error || !!running;
  const newAccount = !!user?.createdAt && Date.now() - Date.parse(user.createdAt) < WEEK;

  return (
    <Screen title="Home" top={<TopBar />}>
      {running ? (
        <Resume running={running} data={data} />
      ) : (
        <Loaded from={summary} what="today" bones={<Bone h={260} />}>
          {(d) => (face === 'resume' ? <Resume running={null} data={d} /> : <Today face={face} data={d} />)}
        </Loaded>
      )}

      {!known ? (
        <>
          <Bone h={80} />
          <Bone h={250} />
        </>
      ) : face === 'first' ? (
        <>
          <StarterRows first />
          <Say pose="wave">First one’s the hardest. After that you’re just showing off.</Say>
        </>
      ) : (
        <>
          <Loaded from={game} what="quests" bones={<Bone h={80} />}>
            {(g) => {
              const all = g.quests.weekly.length;
              const done = g.quests.weekly.filter((q) => q.done).length;
              if (!all) return null;
              return (
                <QuestRow
                  icon="list"
                  title={done === all ? 'All done. New ones Monday.' : 'Weekly quests'}
                  done={done}
                  of={all}
                  href="/profile/quests"
                />
              );
            }}
          </Loaded>
          {newAccount && <StarterRows />}
          {data && <Recovery data={data} />}
        </>
      )}

      {known && face === 'home' && (
        <>
          <GoalCard />
          {data && <Fortnight data={data} />}
          <div className="flex gap-3">
            <Tile icon="trophy" title="Leaderboards" href="/friends?tab=boards" />
            <Tile icon="plate" title="Calculator" href="/ranks/calculator" />
          </div>
        </>
      )}
    </Screen>
  );
}

/** The workout running on this phone, kept current as it starts and ends. */
function useRunning(): ActiveSession | null {
  const [running, setRunning] = useState<ActiveSession | null>(null);
  useLayoutEffect(() => {
    const read = () => setRunning(getActiveSession());
    read();
    return subscribeActiveSession(read);
  }, []);
  return running;
}

/** The first card: words on the left, Rep on the right, the way in underneath. */
function Hero({
  tone, kicker, title, line, pose, height, button,
}: {
  tone: 'rush' | 'chalk' | 'surface';
  kicker: string;
  title: string;
  line: string;
  pose: Pose;
  height: number;
  button: React.ReactNode;
}) {
  // Too narrow to share a row: words first, then Rep, never over them.
  const narrow = useMedia('(max-width: 359px)');
  const quiet = tone === 'surface' ? 'text-mute' : '';
  return (
    <Card tone={tone} hero gap="tight">
      <div className={narrow ? 'flex flex-col gap-2' : 'flex items-center justify-between gap-2'}>
        <div className="flex min-w-0 flex-1 flex-col gap-2 [overflow-wrap:anywhere]">
          <span className={`t-s font-black ${quiet}`}>{kicker}</span>
          <h2 className="t-d1 line-clamp-2">{title}</h2>
          <p className={`font-bold ${quiet}`}>{line}</p>
        </div>
        <div className={narrow ? 'self-end' : '-mr-2'}>
          <Rep pose={pose} height={narrow ? 120 : height} eager />
        </div>
      </div>
      {button}
    </Card>
  );
}

function Today({ face, data }: { face: Face; data: HomeSummary }) {
  const [suggest, setSuggest] = useState(true);
  useEffect(() => setSuggest(getPrefs().suggestedWorkouts), []);

  if (face === 'rest') {
    return (
      <Hero
        tone="surface"
        kicker="Today"
        title="Rest day"
        line="Growing happens now. I’m helping."
        pose="sleep"
        height={164}
        button={<Button kind="line" href="/workout">Train anyway</Button>}
      />
    );
  }
  const { today, last14 } = data;
  const minutes = usualMinutes(last14);
  const start = today.routineId ? `/workout?routine=${today.routineId}&start=1` : '/workout?start=1';
  return (
    <Hero
      tone="rush"
      kicker={minutes ? `Today, about ${minutes} min` : 'Today'}
      title={suggest ? today.title : 'Your call'}
      line={suggest ? focusLine(today.focus, today.subtitle) : 'Pick anything. I’ll count.'}
      pose="point"
      height={178}
      button={<Button kind="chalk" href={suggest ? start : '/workout'}>Start workout</Button>}
    />
  );
}

/** `running` is null when only the server knows about the workout. */
function Resume({ running, data }: { running: ActiveSession | null; data?: HomeSummary }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const known = running?.id ?? data?.today.sessionId;
  const id = known ? resolveSessionId(known) : null;
  let kicker = 'Still running';
  let line = 'I haven’t put the bar down.';
  if (running) {
    const seconds = Math.max(0, Math.floor((now - Date.parse(running.startedAt)) / 1000));
    kicker = seconds > 12 * 3600 ? `Started ${day(running.startedAt)}` : `Still running, ${clock(seconds)}`;
    const sets = materializeSets(running.id).filter((s) => !s.isWarmup).length;
    line = sets === 0 ? 'No sets yet. The bar’s getting cold.'
      : sets === 1 ? '1 set done.'
      : `${sets} sets done. I haven’t put the bar down.`;
  }

  return (
    <Hero
      tone="chalk"
      kicker={kicker}
      title={running?.title ?? data?.today.title ?? 'Your workout'}
      line={line}
      pose="lift-3"
      height={160}
      button={<Button href={id === null ? '/workout' : `/workout/session/${id}`}>Get back to it</Button>}
    />
  );
}

function QuestRow({ icon, title, done, of, href }: { icon: IconName; title: string; done: number; of: number; href: string }) {
  return (
    <Card href={href} label={`${title}, ${done} of ${of}`}>
      <div className="flex items-center gap-3">
        <span className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-icon bg-raise">
          <Icon name={icon} size={22} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="font-black">{title}</span>
          <Progress value={(done / of) * 100} tone="fire" label={title} />
        </span>
        <span className="t-d4 shrink-0">{done} of {of}</span>
      </div>
    </Card>
  );
}

/** The two starter quests, only for an account that still has one. */
function StarterRows({ first = false }: { first?: boolean }) {
  const { user } = useAuth();
  const starter = useLoad('home/starter', () => homeApi.starter(user ?? {}));
  return (
    <Loaded from={starter} what="your first quests" bones={<Bone h={80} />}>
      {({ welcome, week }) => (
        <>
          {first && welcome && (
            <QuestRow icon="list" title="Welcome quest" done={welcome.done} of={welcome.tasks.length} href="/home/welcome-quest" />
          )}
          {week && (
            <QuestRow icon="cal" title="First week" done={week.done} of={week.tasks.length} href="/home/first-week" />
          )}
        </>
      )}
    </Loaded>
  );
}

/** Only used here: how recovered, as a battery. `share` is 0 to 1. */
function Battery({ share }: { share: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <div role="img" aria-label={`Recovered ${percent}%`} className="flex shrink-0 flex-col items-center">
      <span className="h-2 w-[22px] rounded-t bg-fire" />
      <span className="flex h-[150px] w-[54px] flex-col justify-end rounded-icon border-4 border-fire p-[5px]">
        <span
          className="rounded-small bg-fire transition-[height] duration-500 motion-reduce:transition-none"
          style={{ height: `${percent}%` }}
        />
      </span>
    </div>
  );
}

function Recovery({ data }: { data: HomeSummary }) {
  const { readiness, status, fatigue } = data.recovery;
  const ready = status === 'ready';
  const fills: Partial<Record<MuscleId, 'fire' | 'warm'>> = {};
  for (const [id, value] of Object.entries(fatigue)) {
    if (value >= TIRED) fills[id as MuscleId] = value >= FIRE ? 'fire' : 'warm';
  }
  const line = recoveryLine(fatigue);
  return (
    <Card gap="loose">
      <SectionHead title="Recovery" />
      <div className="flex items-center gap-3">
        <Battery share={readiness} />
        <div className="min-w-0 flex-1">
          <BodyFit side="both" height={230} fills={fills} label={`Muscle recovery. ${line}`} />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className={`t-s shrink-0 rounded-full px-4 py-2 font-black ${ready ? 'bg-done text-ink' : 'bg-fire-bg'}`}>
          {ready ? 'Ready to train' : status === 'rest' ? 'Rest' : 'Recovering'}
        </span>
        <span className="t-s min-w-0 flex-1 text-mute">{line}</span>
      </div>
    </Card>
  );
}

function GoalCard() {
  const goals = useLoad<Goal[]>('goals/active', () => goalsApi.active());
  const format = useFormat();
  return (
    <Loaded from={goals} what="your goal" bones={<Bone h={150} />}>
      {(list) => {
        const goal = list[0];
        if (!goal) {
          return (
            <Card>
              <ListRow lead="trophy" title="Set a goal" sub="Something to aim at" href="/goals" />
            </Card>
          );
        }
        const pounds = format.unit === 'lb' && goal.weightKg !== null;
        const title = pounds
          ? `${goal.exerciseName ?? 'Weigh'} ${format.weight(goal.weightKg!)}${(goal.reps ?? 1) > 1 ? ` × ${goal.reps}` : ''}`
          : goal.title;
        const current = goal.type === 'consistency'
          ? `${goal.thisWeek?.done ?? 0} of ${goal.thisWeek?.of ?? goal.perWeek ?? 0}`
          : goal.unit === 'kg' ? format.weight(goal.current) : num(goal.current);
        const what = goal.type === 'lift' ? 'Estimated max' : goal.type === 'bodyweight' ? 'Bodyweight' : 'This week';
        return (
          <Card href="/goals" label={`${title}, ${Math.round(goal.percent)}%`}>
            <SectionHead title={title} end="All goals" />
            <div className="flex items-center gap-4">
              <Gauge value={goal.percent} label={title} />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="t-s text-mute">{what}</span>
                <span className="t-d3">{current}</span>
                {goal.daysLeft !== null && (
                  <span className="t-s text-mute">{goal.daysLeft} {goal.daysLeft === 1 ? 'day' : 'days'} left</span>
                )}
              </div>
            </div>
          </Card>
        );
      }}
    </Loaded>
  );
}

/** "11 h" for a long stretch, "52 min" for a short one. */
const spent = (minutes: number) => (minutes >= 600 ? `${num(Math.round(minutes / 60))} h` : mins(minutes * 60));

function Fortnight({ data }: { data: HomeSummary }) {
  const format = useFormat();
  const { last14 } = data;
  const trend = trendOf(last14.volumeTrendPct);
  return (
    <Card>
      <SectionHead
        title={last14.workouts < 14 ? 'Your workouts so far' : 'Last 14 workouts'}
        action={{ label: 'Stats', href: '/profile/stats' }}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="t-d1 whitespace-nowrap">{format.volume(last14.volumeKg)}</span>
          {trend && <span className={`t-s font-bold ${trend.up ? 'text-done-text' : 'text-mute'}`}>{trend.text}</span>}
        </div>
        <div className="min-w-[120px] max-w-[170px] flex-1">
          <Bars
            label="Volume per workout"
            data={last14.sparkline.map((v, i) => ({ label: `Workout ${i + 1}`, value: v, text: format.volume(v) }))}
            mark={last14.sparkline.length - 1}
            height={72}
          />
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-3 text-center">
        <Value value={spent(last14.durationMin)} label="Time" />
        <Value value={num(last14.records)} label="Records" />
        {last14.bodyweight ? (
          <Value value={format.weight(last14.bodyweight.kg)} label="Bodyweight" />
        ) : (
          <div className="flex flex-col items-center">
            <Button kind="line" size="small" href="/profile/health">Add</Button>
            <span className="t-s text-mute">Bodyweight</span>
          </div>
        )}
      </div>
    </Card>
  );
}

function Value({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="t-d3 whitespace-nowrap">{value}</span>
      <span className="t-s text-mute">{label}</span>
    </div>
  );
}

function Tile({ icon, title, href }: { icon: IconName; title: string; href: string }) {
  return (
    <div className="flex min-w-0 flex-1">
      <Card href={href} gap="tight">
        <Icon name={icon} size={28} />
        <span className="font-black [overflow-wrap:anywhere]">{title}</span>
      </Card>
    </div>
  );
}
