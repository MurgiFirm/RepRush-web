'use client';
/**
 * The kit page's controls section: every control in every state, with a readout
 * of what it sent, so a reviewer can see that a double tap ran once or that a
 * unit switch sent nothing. The `demo-*` ids are for driving it from a browser.
 */
import { useEffect, useState } from 'react';
import {
  Button, IconButton, Switch, Chip, ChipRow, ChipSet, SegmentedTabs, OptionList, OptionSet,
  Stepper, Ruler, Wheel, TextField, CodeField, SearchField, FileBox,
  Card, Group, SectionHead, ListRow, SwitchRow, CheckRow, Tick,
} from '../controls';
import { __selfcheck as numberCheck } from '../controls/number';
import { __selfcheck as textCheck } from '../controls/text';
import { Spark } from '../base/small-art';
import { Part } from './part';

const LONG = 'Maximiliana Theodora Vanderbilt-Okonkwo the Unstoppable 60ch';
const BANGLA = 'আব্দুল্লাহ আল মামুন চৌধুরী, প্রতিদিন সকালে জিমে যায় এবং ভারী ওজন তোলে';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const failLater = () => wait(1000).then(() => { throw new Error("Couldn't save that. Try again."); });

const Read = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <p id={id} className="t-xs text-mute [overflow-wrap:anywhere]">{children}</p>
);

function Buttons() {
  const [count, setCount] = useState(0);
  const [sent, setSent] = useState(0);
  const [busy, setBusy] = useState(false);
  const add = () => setCount((n) => n + 1);

  return (
    <Part title="Button">
      <div id="demo-btn" className="flex flex-col gap-3">
        <Button>Main action</Button>
        <Button kind="chalk">Chalk action</Button>
        <Button kind="line">Line action</Button>
        <Button kind="quiet">Quiet action</Button>
        <Button disabled>Switched off</Button>
        <Button disabled why="Log a set first.">Off, and says why</Button>
        <Button kind="line" onPress={add}>Count me</Button>
        <Read id="demo-count">Counted {count}</Read>
        <Button onPress={() => wait(2000)}>Save for two seconds</Button>
        <Button kind="chalk" onPress={failLater}>Save and fail</Button>
        <Button busy={busy} onPress={() => { setBusy(true); void wait(2000).then(() => setBusy(false)); }}>
          Busy from outside
        </Button>
        <form
          onSubmit={(e) => { e.preventDefault(); setSent((n) => n + 1); }}
          className="flex flex-col gap-2"
        >
          <Button submit kind="line">Send the form</Button>
          <Read id="demo-sent">Sent {sent}</Read>
        </form>
        <Button href="/kitchen-sink?only=controls&again=1" kind="line" icon="next">A link</Button>
        <div className="flex gap-2">
          <Button kind="line" grow>Add a warm-up set before the first working set</Button>
          <Button kind="line" grow>Skip</Button>
        </div>
        <Button kind="line">Supercalifragilisticexpialidociousdeadlift</Button>
        <div className="flex flex-wrap gap-2">
          <Button size="small" icon="plus">Small</Button>
          <Button size="small" kind="chalk">Small chalk</Button>
          <Button size="small" kind="line">Small line</Button>
          <Button size="small" disabled>Small off</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <IconButton icon="bell" label="Notifications" badge={3} onPress={add} />
          <IconButton icon="msg" label="Messages" badge={12} />
          <IconButton icon="help" label="Help" badge={0} />
          <IconButton icon="close" label="Close" plain />
          <IconButton icon="lock" label="Locked" disabled />
          <IconButton icon="gear" label="Kit page" href="/kitchen-sink?only=controls&again=2" />
        </div>
      </div>
    </Part>
  );
}

function Switches() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  const [slow, setSlow] = useState(false);
  const [bad, setBad] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const row = 'flex items-center justify-between gap-3';

  return (
    <Part title="Switch">
      <div id="demo-switch" className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-6">
          <Switch label="Starts on" on={a} onChange={setA} />
          <Switch label="Starts off" on={b} onChange={setB} />
          <Switch label="Cannot change" on disabled onChange={() => {}} />
          <Switch label="Says why" on={false} disabled why="Turn on notifications first." onChange={() => {}} />
        </div>
        <div className={row}>
          <span className="t-s font-bold">Saves in two seconds</span>
          <Switch
            label="Saves slowly"
            on={slow}
            onChange={async (v) => {
              setLog((l) => [...l, `send ${v ? 'on' : 'off'}`]);
              await wait(2000);
              setSlow(v);
            }}
          />
        </div>
        <Read id="demo-slow">{log.join(', ') || 'Nothing sent'}</Read>
        <div className={row}>
          <span className="t-s font-bold">Fails after a second</span>
          <Switch label="Always fails" on={bad} onChange={() => failLater().then(() => setBad(true))} />
        </div>
      </div>
    </Part>
  );
}

function Rows() {
  const [tapped, setTapped] = useState('');
  const [sw, setSw] = useState(true);
  const [sw2, setSw2] = useState(false);
  const [done, setDone] = useState(false);
  const tap = (s: string) => () => setTapped(s);

  return (
    <Part title="List row">
      <div id="demo-rows" className="flex flex-col gap-4">
        <Card>
          <ListRow lead="dumbbell" title="Back squat" sub="4 sets, 110 kg × 3" onPress={tap('squat')} />
        </Card>
        <Read id="demo-tapped">Tapped {tapped || 'nothing'}</Read>
        <Card gap="tight">
          <ListRow lead="timer" title="Rest time" sub="2 min" end="down" onPress={tap('rest')} />
          <ListRow lead="swap" title="Swap it" sub="Rack taken?" end="more" onPress={tap('more')} />
          <ListRow lead="close" title="Remove from workout" danger end="none" onPress={tap('remove')} />
          <ListRow title="Goes nowhere" sub="So it shows no arrow" />
          <ListRow lead="user" title={LONG} sub={BANGLA} onPress={tap('long')} />
          <ListRow
            lead="friends"
            title={LONG}
            sub="With its own button"
            end={<Button size="small" onPress={tap('claim')}>Claim</Button>}
            onPress={tap('row under claim')}
          />
          <ListRow lead={<Spark size={28} />} title={BANGLA} end={<span className="t-s font-black">100 Spark</span>} onPress={tap('spark')} />
          <ListRow lead="cal" title="A link row" href="/kitchen-sink?only=controls&again=3" />
        </Card>
        <Group title="Workout" note="These count from the next set you tick.">
          <SwitchRow title="Start rest timer by itself" sub="When you tick a set" on={sw} onChange={setSw} />
          <SwitchRow title={LONG} lead="bell" on={sw2} onChange={setSw2} />
          <ListRow title="Default rest" sub="2 min" onPress={tap('default rest')} />
          <CheckRow title="Turn on reminders" sub="A nudge on training days" on={done} onChange={setDone} />
        </Group>
        <SectionHead title="5 exercises" action={{ label: 'Add', onPress: tap('add') }} />
        <SectionHead title="Placement lifts" end="7 of 10" />
        <SectionHead title={LONG} />
        <Card divided>
          <span className="font-bold">Divided</span>
          <span className="t-s text-mute">A line between the children.</span>
        </Card>
        <Card marked label="Your place"><span className="font-bold">Marked: yours, or next</span></Card>
        <Card tone="rush" hero><span className="t-d2">Rush, hero</span></Card>
        <Card tone="chalk"><span className="font-black">Chalk</span></Card>
        <Card tone="dashed"><span className="text-mute">Dashed</span></Card>
        <Card onPress={tap('card')} label="Tappable card"><span className="font-bold">A card you can tap</span></Card>
        <Card flush><span className="bg-raise p-3 t-s">Flush: no padding</span></Card>
        <div className="flex flex-wrap items-center gap-3">
          <Tick on />
          <Tick on={false} />
          <Tick on round />
          <Tick on={false} round />
        </div>
      </div>
    </Part>
  );
}

const SPLITS = ['Auto', 'Push', 'Pull', 'Legs', 'Full', 'Upper', 'Lower', 'Arms'].map((l) => ({ value: l, label: l }));
const KIT = ['Dumbbells', 'Kettlebells', 'Bands', 'Barbell', 'EZ bar', 'Trap bar'].map((l) => ({ value: l, label: l }));

function Chips() {
  const [feed, setFeed] = useState('Friends');
  const [split, setSplit] = useState('Auto');
  const [effort, setEffort] = useState<string | null>(null);
  const [kit, setKit] = useState<string[]>(['Dumbbells', 'Barbell']);

  return (
    <Part title="Chips">
      <div id="demo-chips" className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {['Friends', 'Discovery'].map((c) => (
            <Chip key={c} on={feed === c} onPress={() => setFeed(c)}>{c}</Chip>
          ))}
          <Chip icon="filter">Only a label</Chip>
        </div>
        <ChipRow label="Split" items={SPLITS} value={split} onChange={setSplit} />
        <Button size="small" kind="line" onPress={() => setSplit('Arms')}>Choose Arms from outside</Button>
        <ChipRow
          wrap
          label="Effort scale"
          items={[{ value: 'rir', label: 'Reps in reserve' }, { value: 'rpe', label: 'RPE' }, { value: 'off', label: 'Off' }, { value: 'long', label: LONG }]}
          value={effort}
          onChange={setEffort}
        />
        <ChipSet label="Equipment" items={KIT} value={kit} onChange={setKit} />
        <Read id="demo-chosen">{feed}, {split}, {effort ?? 'none'}, {kit.join(' ') || 'none'}</Read>
      </div>
    </Part>
  );
}

function Tabs() {
  const [four, setFour] = useState('You');
  const [five, setFive] = useState('You');
  const tabs = (l: string[]) => l.map((v) => ({ value: v, label: v }));

  return (
    <Part title="Segmented tabs">
      <div id="demo-tabs" className="flex flex-col gap-4">
        <SegmentedTabs label="Four views" tabs={tabs(['You', 'Body', 'League', 'Lifts'])} value={four} onChange={setFour} />
        <SegmentedTabs label="Five views" tabs={tabs(['You', 'Body', 'League', 'Lifts', 'Stats'])} value={five} onChange={setFive} />
        <SegmentedTabs
          label="Links"
          tabs={[
            { value: 'controls', label: 'Controls', href: '/kitchen-sink?only=controls' },
            { value: 'base', label: 'Base', href: '/kitchen-sink?only=base' },
          ]}
          value="controls"
        />
      </div>
    </Part>
  );
}

function Options() {
  const [goal, setGoal] = useState<string | null>('strength');
  const [sore, setSore] = useState<string[]>(['knees']);

  return (
    <Part title="Option cards">
      <div id="demo-options" className="flex flex-col gap-4">
        <OptionList
          label="Goal"
          value={goal}
          onChange={setGoal}
          options={[
            { value: 'strength', title: 'Strength', sub: 'Hit a number on one lift', icon: 'dumbbell' },
            { value: 'weight', title: 'Bodyweight', sub: 'Reach a weight and hold it', icon: 'scale' },
            { value: 'streak', title: 'Consistency', sub: 'Turn up, week after week', icon: 'cal' },
            { value: 'iron', title: 'Iron Regular', locked: 'Reach a 30-day streak' },
            { value: 'long', title: LONG, sub: BANGLA, art: <Spark size={28} /> },
          ]}
        />
        <OptionSet
          label="Anything sore"
          value={sore}
          onChange={setSore}
          options={[{ value: 'back', title: 'Back' }, { value: 'knees', title: 'Knees' }, { value: 'none', title: 'Nothing, I’m fine' }]}
        />
        <Read id="demo-picked">{goal ?? 'none'}; {sore.join(' ') || 'none'}</Read>
      </div>
    </Part>
  );
}

function Numbers() {
  const [weight, setWeight] = useState(20);
  const [reps, setReps] = useState(6);
  const [cm, setCm] = useState(178);
  const [unit, setUnit] = useState('cm');
  const [moves, setMoves] = useState(0);
  const [age, setAge] = useState(24);
  const [ages, setAges] = useState(0);
  const ft = unit === 'ft';
  const feet = (n: number) => `${Math.floor(Math.round(n) / 12)}′ ${Math.round(n) % 12}″`;

  return (
    <Part title="Numbers">
      <div id="demo-stepper" className="flex flex-wrap gap-3">
        <Stepper label="Weight" unit="kg" value={weight} onChange={setWeight} min={20} max={100} step={2.5} />
        <Stepper label="Reps" value={reps} onChange={setReps} min={0} max={100} step={1} />
      </div>
      <Read id="demo-numbers">{weight} kg, {reps} reps</Read>
      <div id="demo-ruler">
        <Ruler
          label="Height"
          value={ft ? cm / 2.54 : cm}
          onChange={(n) => { setCm(ft ? n * 2.54 : n); setMoves((m) => m + 1); }}
          min={ft ? 40 : 100}
          max={ft ? 98 : 250}
          step={1}
          unit={unit}
          format={ft ? feet : (n) => String(Math.round(n * 10) / 10)}
          units={[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft' }]}
          onUnit={setUnit}
        />
      </div>
      <Read id="demo-height">{cm.toFixed(2)} cm, {moves} changes</Read>
      <Button size="small" kind="line" onPress={() => setCm(190)}>Set 190 cm from outside</Button>
      <div id="demo-wheel">
        <Wheel label="Age" value={age} onChange={(n) => { setAge(n); setAges((a) => a + 1); }} min={5} max={100} />
      </div>
      <Read id="demo-age">Age {age}, {ages} changes</Read>
    </Part>
  );
}

function Fields() {
  const [v, setV] = useState<Record<string, string>>({ done: 'sam@mail.com', long: LONG });
  const set = (k: string) => (s: string) => setV((all) => ({ ...all, [k]: s }));
  const [entered, setEntered] = useState(0);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [codeError, setCodeError] = useState<string | undefined>();
  const [searches, setSearches] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const took = (f: File) => setFiles((l) => [...l, f.name]);

  return (
    <>
      <Part title="Text field">
        <div id="demo-fields" className="flex flex-col gap-4">
          <TextField label="Email" type="email" value={v.email ?? ''} onChange={set('email')} placeholder="you@mail.com"
            check={(s) => (s && !s.includes('@') ? 'That needs an @.' : null)} onSubmit={() => setEntered((n) => n + 1)} />
          <Read id="demo-entered">Entered {entered}</Read>
          <TextField label="Password" type="password" value={v.pass ?? ''} onChange={set('pass')} autoComplete="new-password" hint="At least 8 characters." />
          <TextField label="Username" value={v.user ?? ''} onChange={set('user')} status={v.user ? (v.user.length < 4 ? 'checking' : 'good') : undefined} />
          <TextField label="Display name" value={v.name ?? ''} onChange={set('name')} max={20} />
          <TextField label="About you" value={v.about ?? ''} onChange={set('about')} lines={3} max={80} />
          <TextField label="Whole number" type="number" value={v.n ?? ''} onChange={set('n')} />
          <TextField label="Decimal" type="decimal" value={v.d ?? ''} onChange={set('d')} />
          <TextField label="Date" type="date" value={v.date ?? ''} onChange={set('date')} />
          <TextField label="Time" type="time" value={v.time ?? ''} onChange={set('time')} />
          <TextField label="From the server" value={v.done ?? ''} onChange={set('done')} error="That email already has an account. Log in instead." />
          <TextField label={LONG} value={v.long ?? ''} onChange={set('long')} />
        </div>
      </Part>

      <Part title="Code field">
        <div id="demo-code" className="flex flex-col gap-3">
          <CodeField label="Code from the email" length={6} value={code} error={codeError}
            onChange={(s) => { setCode(s); setCodeError(undefined); }}
            onDone={(s) => { setCodes((l) => [...l, s]); if (s === '000000') setCodeError('That code is wrong. Check it and try again.'); }} />
          <Read id="demo-codes">Done: {codes.join(', ') || 'never'}</Read>
        </div>
      </Part>

      <Part title="Search field">
        <div id="demo-search" className="flex flex-col gap-3">
          <SearchField label="Search 97 things" recent="kit" onSearch={(q) => setSearches((l) => [...l, `"${q}"`])} />
          <Read id="demo-searches">Sent: {searches.join(', ') || 'nothing'}</Read>
        </div>
      </Part>

      <Part title="File box">
        <div id="demo-files" className="flex flex-col gap-3">
          <FileBox icon="folder" title="Choose a CSV file" sub="From another gym app or a spreadsheet" accept=".csv" onFile={took} />
          <FileBox icon="camera" title="Screenshot" accept="image/*" size="square" onFile={took} />
          <Read id="demo-took">Took: {files.join(', ') || 'nothing'}</Read>
        </div>
      </Part>
    </>
  );
}

export function DemoControls() {
  const [checks, setChecks] = useState('');
  useEffect(() => {
    try {
      setChecks([numberCheck(), textCheck()].join(', '));
    } catch (e) {
      setChecks(`FAILED: ${(e as Error).message}`);
    }
  }, []);

  return (
    <>
      <Part title="Checks">
        <p id="demo-checks" className="t-s text-mute">{checks}</p>
      </Part>
      <Buttons />
      <Switches />
      <Rows />
      <Chips />
      <Tabs />
      <Options />
      <Numbers />
      <Fields />
    </>
  );
}
