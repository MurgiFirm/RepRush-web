'use client';
/**
 * The kit page's game section: ranks, sets, people, charts and numbers, each
 * with normal, empty, extreme and unknown cases. The first two parts are laid
 * out as docs/brand-anime/round-3/preview/components.png, for checking by eye.
 *
 * Load-bearing: the kg and lb switch writes the cached profile, because that is
 * what `useFormat` reads, so it needs a login. It puts back what was there when
 * the page is left.
 */
import { useEffect, useRef, useState } from 'react';
import { TIERS, type Division, type Rank, type Tier } from '@/lib/ranks';
import { account, dropMine, readMine, writeMine } from '@/lib/account';
import { cn } from '@/lib/utils';
import { Flame } from '../base/small-art';
// Through the folder's barrel, as a screen gets them: it is what loads game.css.
import {
  Avatar, Bars, BoardRow, Donut, Gauge, LiftRow, Line, Medal, PersonRow, Portrait, Progress, RankPlate,
  RankToBeat, SetHead, SetRow, StatTile, TileRow, Week, ago, clock, day, left, mins, num, useFormat,
} from '../game';
import { __selfcheck as avatarCheck } from '../game/avatar';
import { __selfcheck as formatCheck } from '../game/format';
import type { Person } from '../types';
import { Part } from './part';

const rank = (tier: Tier, division: Division, lp = 0): Rank => ({ tier, division, lp, percentile: 50 });
const PLATES = TIERS.slice(1).flatMap((tier) => (tier === 'olympian' ? [1] : [1, 2, 3]).map((d) => ({ tier, division: d as Division })));

const LONG = 'Bulgarian split squat with a very long name for testing only';
const PEOPLE: Person[] = [
  { name: 'Omar', avatarId: 'omar' },
  { name: 'Nia', avatarId: 'nia', border: '#F2C438' },
  { name: 'ইশিতা', avatarId: 'yuki' },
  { name: 'محمد', avatarId: 'dev', border: 'linear-gradient(135deg, #3FD6B0, #8B8CF7)' },
  { name: LONG, avatarId: 'leo' },
  { name: 'Broken photo', avatarId: 'mara', profileImage: '/no-such-photo.jpg' },
];

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn('flex min-w-0 flex-col gap-3 rounded-card border-2 border-line bg-surface p-4', className)}>{children}</div>
);
const Note = ({ children }: { children: React.ReactNode }) => <p className="t-s text-mute">{children}</p>;
const Plain = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="min-h-11 max-w-full rounded-small bg-line px-3.5 t-s font-black break-words">{children}</button>
);

const PROFILE = 'reprush_user_v1';

function UnitSwitch() {
  const f = useFormat();
  const before = useRef<object | null>();

  useEffect(() => {
    const restore = () => {
      if (before.current === undefined) return;
      if (before.current === null) dropMine(PROFILE);
      else writeMine(PROFILE, before.current);
    };
    window.addEventListener('pagehide', restore);
    return () => {
      window.removeEventListener('pagehide', restore);
      restore();
    };
  }, []);

  const choose = (units: 'metric' | 'imperial') => {
    const saved = readMine<{ preferences?: any } | null>(PROFILE, null);
    if (before.current === undefined) before.current = saved;
    const user = saved ?? {};
    const prefs = typeof user.preferences === 'string' ? JSON.parse(user.preferences) : user.preferences;
    writeMine(PROFILE, { ...user, preferences: JSON.stringify({ ...prefs, units }) });
    window.dispatchEvent(new Event('reprush:prefs'));
  };

  // Units live in a person's profile, so there is nothing to switch for nobody.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(account() !== null), []);
  if (!signedIn) return <Note>Log in to try pounds.</Note>;

  return (
    <div className="flex flex-wrap gap-2">
      {(['metric', 'imperial'] as const).map((u) => {
        const on = (u === 'imperial') === (f.unit === 'lb');
        return (
          <button key={u} type="button" aria-pressed={on} onClick={() => choose(u)} className={cn('min-h-11 rounded-full border-2 px-3.5 t-s font-bold', on ? 'border-fg bg-fg text-page' : 'border-line')}>
            {u === 'metric' ? 'Kilos' : 'Pounds'}
          </button>
        );
      })}
    </div>
  );
}

type LiveSet = { id: number; kg: number; reps: number; done: boolean };
const SETS: LiveSet[] = [
  { id: 1, kg: 110, reps: 3, done: false },
  { id: 2, kg: 115, reps: 3, done: false },
  { id: 3, kg: 110, reps: 2, done: false },
];

function LiveSets() {
  const f = useFormat();
  const [sets, setSets] = useState(SETS);
  const [at, setAt] = useState<{ id: number; cell: 'weight' | 'reps' }>({ id: 1, cell: 'weight' });
  const [removed, setRemoved] = useState<LiveSet | null>(null);
  const [ticks, setTicks] = useState(0);
  const tick = (id: number) => setSets((all) => all.map((s) => (s.id === id ? { ...s, done: !s.done } : s)));

  return (
    <Card>
      <span className="t-d3">Back squat</span>
      <SetHead unit={f.unit} />
      <div className="flex flex-col gap-1" id="demo-live">
        {sets.map((s, i) => (
          <SetRow
            key={s.id}
            n={i + 1}
            last={f.set(110, 3, { bare: true })}
            weight={String(f.fromKg(s.kg))}
            reps={String(s.reps)}
            state={s.done ? 'done' : at.id === s.id ? 'active' : 'todo'}
            cell={at.cell}
            onCell={(cell) => setAt({ id: s.id, cell })}
            onTick={() => {
              setTicks((n) => n + 1);
              tick(s.id);
            }}
            onRemove={() => {
              setRemoved(s);
              setSets((all) => all.filter((x) => x.id !== s.id));
            }}
          />
        ))}
        {!sets.length && <Note>No sets left.</Note>}
      </div>
      <div className="flex flex-wrap gap-2">
        {removed && (
          <Plain
            onClick={() => {
              setSets((all) => [...all, removed].sort((a, b) => a.id - b.id));
              setRemoved(null);
            }}
          >
            Undo remove
          </Plain>
        )}
        {/* What a sync from another phone does: the state changes under the row. */}
        {sets[0] && <Plain onClick={() => tick(sets[0].id)}>Tick set 1 from elsewhere</Plain>}
        <Plain onClick={() => setSets(SETS)}>Reset</Plain>
      </div>
      <Note>Ticks tapped: <span id="demo-ticks">{ticks}</span></Note>
    </Card>
  );
}

function Checks() {
  const [result, setResult] = useState('');
  useEffect(() => {
    try {
      setResult([formatCheck(), avatarCheck()].join(', '));
    } catch (e) {
      setResult(`FAILED: ${(e as Error).message}`);
    }
  }, []);
  return (
    <Part title="Checks">
      <p className="t-s" id="demo-game-checks">{result}</p>
      <Note>
        {num(1912)}, {num(1_300_000)}, {day('2025-12-19')}, {ago(new Date(Date.now() - 20 * 60_000))}, {left(9 * 3_600_000)},{' '}
        {left(1000 * 86_400_000)}, {mins(3900)}, {clock(3730)}, {day(null)}
      </Note>
    </Part>
  );
}

export function DemoGame() {
  const f = useFormat();
  const [progress, setProgress] = useState(71);
  const [grown, setGrown] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <UnitSwitch />

      <Part title="Rank plate, eight tiers and three divisions">
        <div className="flex flex-wrap gap-6" id="demo-plates">
          {PLATES.map((p) => <RankPlate key={`${p.tier}${p.division}`} rank={p} size={96} />)}
        </div>
      </Part>

      <Part title="Set row">
        <div className="flex flex-col gap-6" id="demo-states">
          {(['todo', 'active', 'done'] as const).map((state) => (
            <SetRow key={state} n={1} last={f.set(110, 3, { bare: true })} weight={String(f.fromKg(110))} reps="3" state={state} cell="weight" onCell={() => {}} onTick={() => {}} />
          ))}
        </div>
      </Part>

      <Part title="Rank to beat">
        <RankToBeat rank={rank('gold', 2, 71)} label="Do this for Gold III" target={f.set(115, 3, { bare: true })} progress={progress} />
        <div className="flex flex-wrap gap-2">
          <Plain onClick={() => setProgress(100)}>Beat it</Plain>
          <Plain onClick={() => setProgress(71)}>Back to 71</Plain>
        </div>
        <RankToBeat rank={null} label="One set ranks this lift" target={f.set(0, 1)} progress={0} />
        <RankToBeat rank={rank('titan', 3, 100)} label="Do this for Olympian, on the longest bench press there is" target={f.set(1_284_500, 12)} progress={Number.NaN} />
      </Part>

      <Part title="Medals">
        <div className="flex flex-wrap gap-6" id="demo-medals">
          <Medal glyph="bolt" color="gold" size={140} label="First Rep" />
          <Medal glyph="flame" color="fire" size={140} label="On fire" />
          <Medal glyph="weight" color="silver" size={140} label="Heavy Metal" />
          <Medal glyph="biceps" color="bronze" size={140} label="Regular" />
          <Medal glyph="star" color="mythic" size={140} label="Mythic" />
          <Medal glyph="star" size={140} off label="Not yet" />
        </div>
        <div className="flex flex-wrap gap-3">
          {(['crown', 'target', 'heart', 'mountain', 'trophy'] as const).map((g) => (
            <Medal key={g} glyph={g} color="platinum" size={56} label={g} />
          ))}
        </div>
      </Part>

      <Part title="Plate sizes, ghost and unknown">
        <div className="flex flex-wrap items-center gap-3">
          <RankPlate rank={rank('gold', 2)} size={24} />
          <RankPlate rank={rank('gold', 2)} size={46} />
          <RankPlate rank={rank('olympian', 1)} size={84} />
          <RankPlate rank={null} size={84} />
          <RankPlate rank={rank('champion', 2)} size={84} ghost />
          <RankPlate rank={rank('silver', 3)} size={84} ghost />
        </div>
        <RankPlate rank={rank('titan', 1)} size={230} />
      </Part>

      <Part title="Lift row">
        <Card>
          <LiftRow name="Back squat" rank={rank('gold', 3, 8)} gain={66} note="Gold II to Gold III" />
          <LiftRow name="Romanian deadlift" rank={rank('silver', 3, 64)} onPress={() => {}} />
          <LiftRow name={LONG} rank={rank('olympian', 1, 100)} gain={1_284_500} />
          <LiftRow name="ডেডলিফট" rank={rank('bronze', 1, 0)} />
          <LiftRow name="Seated calf raise" rank={null} />
          <LiftRow name="محمد" rank={rank('unranked', 1)} note="Not enough sets yet" />
        </Card>
      </Part>

      <Part title="Sets, live">
        <LiveSets />
        <Card>
          <SetHead unit={f.unit} />
          <SetRow n="W" last={f.set(60, 8, { bare: true })} weight={String(f.fromKg(60))} reps="8" state="done" onCell={() => {}} onTick={() => {}} />
          <SetRow n={12} last={f.set(1000.25, 100, { bare: true })} weight={String(f.fromKg(1000.25))} reps="100" state="todo" onCell={() => {}} onTick={() => {}} />
          <SetRow n={13} weight="" reps="" state="todo" onCell={() => {}} onTick={() => {}} />
        </Card>
        <Card>
          <SetHead unit={f.unit} weightless />
          <SetRow n={1} last={f.set(0, 8)} weight="" reps="8" state="active" cell="reps" weightless onCell={() => {}} onTick={() => {}} />
        </Card>
      </Part>

      <Part title="People">
        <Card className="gap-2">
          <PersonRow person={PEOPLE[0]} sub="Training now" end={<RankPlate rank={rank('platinum', 2)} size={40} />} onPress={() => {}} />
          <PersonRow person={PEOPLE[1]} sub="Trained today" end={<Plain onClick={() => {}}>Accept</Plain>} />
          <PersonRow person={PEOPLE[4]} sub="1,000 days ago" end={<RankPlate rank={null} size={40} />} href="/kitchen-sink?only=game" />
          <PersonRow person={PEOPLE[5]} />
        </Card>
        <Card className="gap-1 !p-2">
          <BoardRow place={1} person={PEOPLE[0]} rank={rank('platinum', 2)} value="412" onPress={() => {}} />
          <BoardRow place={4} person={PEOPLE[3]} rank={rank('gold', 2)} value="340" me />
          <BoardRow place={5} person={{ name: 'Someone' }} rank={null} value="296" />
          <BoardRow place={100} person={PEOPLE[2]} rank={rank('titan', 3)} value="12,345" me />
          <BoardRow place={9999} person={PEOPLE[4]} rank={rank('olympian', 1)} value={f.volume(1_284_500)} />
        </Card>
        <div className="flex flex-wrap items-center gap-3">
          {PEOPLE.map((p) => <Avatar key={p.name} person={p} size={56} live={p.name === 'Omar'} />)}
        </div>
        <Portrait person={PEOPLE[0]} />
        <Portrait person={PEOPLE[3]} height={150} banner="linear-gradient(135deg, #3FD6B0, #8B8CF7)" />
        <Portrait person={PEOPLE[5]} height={120} />
      </Part>

      <Part title="Tiles">
        <TileRow>
          <StatTile icon={<Flame size={26} />} value="31" label="Streak" />
          <StatTile icon="dumbbell" value="148" label="Workouts" />
          <StatTile icon="trophy" value="22" label="Medals" />
        </TileRow>
        <TileRow>
          <StatTile value={f.weight(1_284_500)} label="Lifted" />
          <StatTile value="100" label="Level" />
          <StatTile value="1,000 d" label="Longest streak" />
        </TileRow>
        <TileRow>
          <StatTile value="0" label="Records" />
          <StatTile value="–" label="Average time" />
          <StatTile value="Squat" label="Favourite" />
        </TileRow>
        <Card>
          <TileRow>
            <StatTile size="small" value="11 h" label="Time" />
            <StatTile size="small" value="9" label="Records" />
            <StatTile size="small" value={f.weight(82.4)} label="Bodyweight" />
          </TileRow>
        </Card>
      </Part>

      <Part title="Progress and gauge">
        <Progress value={62} label="Level 12" />
        <Progress value={grown ? 100 : 33} label="Weekly quests" tone="fire" size="small" />
        <Progress value={0} label="Nothing yet" tone="gold" size="big" />
        <Progress value={Number.NaN} label="Unknown" tone="done" />
        <div className="flex flex-wrap items-end gap-4">
          <Gauge value={grown ? 96 : 78} label={`Bench ${f.weight(100)}`} />
          <Gauge value={0} label="Not started" size={96} />
          <Gauge value={100} label="Done" size={96} />
          <Gauge value={Number.NaN} label="Unknown" size={96} />
        </div>
        <Plain onClick={() => setGrown((g) => !g)}>Change the numbers</Plain>
      </Part>

      <Part title="Bars">
        <Card>
          <Bars
            label="Volume, last 14 workouts"
            data={[40, 48, 36, 55, 50, 62, 44, 66, 58, 72, 60, 78, 70, grown ? 40 : 92].map((v, i) => ({ label: `Workout ${i + 1}`, value: v, text: f.volume(v * 100) }))}
            mark={13}
            height={72}
          />
          <Bars label="Rank-ups this week" data={'MTWTFSS'.split('').map((d, i) => ({ label: d, value: [1, 0, 1, 0, 2, 0, 0][i] }))} mark={4} height={70} />
          <Note>All zeros, one huge value, one bar, none.</Note>
          <Bars label="All zeros" data={[0, 0, 0, 0, 0].map((v, i) => ({ label: `Day ${i + 1}`, value: v }))} />
          <Bars label="One huge value" data={[1, 2, 1_284_500, 3].map((v, i) => ({ label: `Day ${i + 1}`, value: v }))} mark={2} />
          <Bars label="One bar" data={[{ label: 'Today', value: 5 }]} />
          <Bars label="No data" data={[]} />
        </Card>
      </Part>

      <Part title="Line">
        <Card>
          <Line label="Estimated max, with target and forecast" points={[60, 62, 63, 66, 67, grown ? 80 : 70].map((y, x) => ({ x, y, text: f.weight(y) }))} target={100} forecast={{ x: 9, y: 100 }} />
          <Note>Flat, one point, all zeros, one huge value, none.</Note>
          <Line label="Flat" points={[0, 1, 2, 3].map((x) => ({ x, y: 82.4 }))} height={60} />
          <Line label="One point" points={[{ x: 0, y: 82.4 }]} height={60} />
          <Line label="All zeros" points={[0, 1, 2].map((x) => ({ x, y: 0 }))} height={60} />
          <Line label="One huge value" points={[1, 2, 1_284_500, 3].map((y, x) => ({ x, y }))} height={80} />
          <Line label="No data" points={[]} height={60} />
        </Card>
      </Part>

      <Part title="Donut">
        <Card>
          <div className="flex flex-wrap items-center gap-5">
            <Donut
              label="Your spread"
              parts={[
                { label: 'Gold', value: grown ? 2 : 9, tone: 'gold' },
                { label: 'Silver', value: 6, tone: 'silver' },
                { label: 'Bronze', value: 3, tone: 'bronze' },
                { label: 'Platinum', value: 2, tone: 'platinum' },
              ]}
            />
            <Donut label="One part" parts={[{ label: 'Gold', value: 4, tone: 'gold' }]} size={90} />
            <Donut label="No ranks yet" parts={[{ label: 'Gold', value: 0, tone: 'gold' }]} size={90} />
            <Donut label="One huge part" parts={[{ label: 'Titan', value: 1_284_500, tone: 'titan' }, { label: 'Bronze', value: 1, tone: 'bronze' }]} size={90} />
          </div>
        </Card>
      </Part>

      <Part title="Week">
        <Week days={['done', 'done', 'rest', 'done', 'done', grown ? 'done' : 'none', 'none']} today={5} />
        <Week days={['done', 'frozen', 'missed', 'rest', 'none', 'none', 'none']} today={3} first="sunday" />
        <Week days={[]} />
      </Part>

      <Checks />
    </div>
  );
}
