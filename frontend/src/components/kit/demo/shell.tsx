'use client';
/**
 * The kit page's shell section: bars, sheets, questions, toasts, win screens and
 * the loading states. `?only=shell&frame=1` shows the frame itself, with a page
 * that has a back bar, a form that guards its typing, and a docked bar.
 *
 * Load-bearing: the full-screen demos are portals marked `data-ks-frame`, which
 * hides the kit page under them, so there is still one `<main>` and one `<h1>`.
 */
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { sample } from '@/lib/sample';
import { Rep } from '../base/rep';
import { Flame } from '../base/small-art';
import { Button, IconButton } from '../controls';
import { AppFrame, TabBar } from '../shell/app-frame';
import { BackBar, StepBar, TopBar, type ShellStats } from '../shell/bars';
import { Bone, EmptyState, ErrorState, Loaded, MoreRows, useLoad } from '../shell/load';
import { useUnsavedGuard } from '../shell/nav';
import { TAB_ROOTS } from '../shell/nav-rules';
import { Moment, Rays } from '../shell/rays';
import { Screen } from '../shell/screen';
import { Dialog, Sheet } from '../shell/sheet';
import { ask } from '../shell/ask';
import { toast } from '../shell/toast';
import { Part } from './part';

const STATS: ShellStats = {
  level: { level: 12, intoLevel: 62, nextLevelXp: 100 },
  currency: 840,
  avatar: { avatarId: 'dev', profileImage: null, border: '' },
  streak: { current: 12, best: 30, freezes: 1 },
};
const HUGE: ShellStats = { ...STATS, level: { level: 100, intoLevel: 9, nextLevelXp: 10 }, currency: 1_284_500, streak: { current: 1000, best: 1000, freezes: 3 } };
const LIFTS = ['Back squat', 'Bench press', 'Deadlift'];

const rows = (items: string[]) => (
  <ul className="flex flex-col gap-2">
    {items.map((i) => (
      <li key={i} className="flex min-h-[52px] items-center rounded-card border-2 border-line bg-surface px-4 font-bold">{i}</li>
    ))}
  </ul>
);
const bones = (
  <>
    <Bone h={52} />
    <Bone h={52} />
    <Bone h={52} />
  </>
);
const empty = (
  <EmptyState pose="point" title="Aim at something." body="A goal gives every workout a point.">
    <Button kind="line">Set a goal</Button>
  </EmptyState>
);

const field = 'min-h-[52px] w-full rounded-btn border-2 border-line bg-surface px-4 text-fg';

function Loads() {
  const live = useLoad('demo/lifts', () => sample(LIFTS));
  const fake = (data: string[] | undefined, error?: string) => ({
    data, error, loading: false, stale: !!error, at: Date.now() - 3_600_000, reload: async () => {},
  });
  return (
    <Part title="Loading">
      <p className="t-s text-mute">Live: set reprush.sample to fail or empty, then reload.</p>
      <Loaded from={live} what="your lifts" bones={bones} empty={empty}>{rows}</Loaded>
      <Button kind="line" onPress={live.reload}>Reload</Button>
      {(
        [
          ['1. Loading', fake(undefined)],
          ['2. Data', fake(LIFTS)],
          ['3. Empty', fake([])],
          ['4. Failed', fake(undefined, 'no')],
          ['5. Refresh failed', fake(LIFTS, 'no')],
        ] as const
      ).map(([name, from]) => (
        <div key={name} className="flex flex-col gap-2">
          <h3 className="t-s font-black">{name}</h3>
          <Loaded from={from} what="your lifts" bones={bones} empty={empty}>{rows}</Loaded>
        </div>
      ))}
      <h3 className="t-s font-black">6. Failed offline: switch the network off and see 4</h3>
      <ErrorState what="your ranks" onRetry={() => toast('Trying again')} />
    </Part>
  );
}

function More() {
  const [count, setCount] = useState(20);
  return (
    <Part title="More rows">
      {rows(Array.from({ length: count }, (_, i) => `Row ${i + 1} of 45`))}
      <MoreRows
        more={count < 45}
        load={async () => {
          await sample(null);
          setCount((n) => Math.min(45, n + 20));
        }}
      />
    </Part>
  );
}

function Sheets() {
  const [open, setOpen] = useState<'' | 'plain' | 'long' | 'dirty' | 'stack' | 'dialog'>('');
  const [top, setTop] = useState(false);
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const close = () => setOpen('');

  return (
    <Part title="Sheets and questions">
      <Button kind="line" onPress={() => setOpen('plain')}>Open a sheet</Button>
      <Button kind="line" onPress={() => setOpen('long')}>Open a long sheet</Button>
      <Button kind="line" onPress={() => setOpen('dirty')}>Open a dirty sheet</Button>
      <Button kind="line" onPress={() => setOpen('stack')}>Open a sheet on a sheet</Button>
      <Button kind="line" onPress={() => setOpen('dialog')}>Open a dialog</Button>
      <Button
        kind="line"
        onPress={async () =>
          setSaid(await ask({ pose: 'sad', title: 'Leaving already?', body: 'Pause and come back later, or bin it.', yes: 'Pause it', third: 'Bin this workout', no: 'Keep lifting' }))
        }
      >
        Ask a question
      </Button>
      <Button
        kind="line"
        onPress={async () =>
          setSaid(await ask({ pose: 'face-shock', title: 'Delete leg day?', body: 'Its 14 sets go for good.', yes: 'Delete leg day', no: 'Keep it', danger: true }))
        }
      >
        Ask a dangerous question
      </Button>
      {said && <p className="t-s text-mute">Answer: {said}</p>}

      <Sheet open={open === 'plain'} onClose={close} title="What are we doing?" art={<Rep pose="clipboard" height={190} eager />} foot={<Button kind="line" href="/kitchen-sink?only=shell&frame=1">Go to the frame</Button>}>
        {rows(['Pick for me', 'Push day', 'Pull day'])}
      </Sheet>
      <Sheet open={open === 'long'} onClose={close} title="Every lift" foot={<Button onPress={close}>Done</Button>}>
        {rows(Array.from({ length: 30 }, (_, i) => `Lift ${i + 1}`))}
      </Sheet>
      <Sheet open={open === 'dirty'} onClose={() => { setText(''); close(); }} title="Name the routine" dirty={!!text} foot={<Button onPress={() => { toast(`Saved ${text || 'nothing'}`); setText(''); close(); }}>Save</Button>}>
        <input className={field} aria-label="Routine name" placeholder="Leg day" value={text} onChange={(e) => setText(e.target.value)} />
      </Sheet>
      <Sheet open={open === 'stack'} onClose={close} title="First sheet">
        <Button kind="line" onPress={() => setTop(true)}>Open the second</Button>
        <Sheet open={top} onClose={() => setTop(false)} title="Second sheet">
          <p>Back and Esc close this one only.</p>
        </Sheet>
      </Sheet>
      <Dialog open={open === 'dialog'} onClose={close} pose="clipboard" title="Log the whole lot." body="Count the bar too.">
        <Button onPress={close}>Got it</Button>
      </Dialog>
    </Part>
  );
}

/** A full-screen demo in place of the kit page. */
function Over({ children }: { children: ReactNode }) {
  return createPortal(<div data-ks-frame className="relative z-20 min-h-[100dvh]">{children}</div>, document.body);
}

function Wins() {
  const [tone, setTone] = useState<'gold' | 'orange' | 'night' | null>(null);
  const nice = <Button kind={tone === 'night' ? 'rush' : 'chalk'} onPress={() => setTone(null)}>Nice</Button>;
  return (
    <Part title="Win screens">
      {(['gold', 'orange', 'night'] as const).map((t) => (
        <Button key={t} kind="line" onPress={() => { window.scrollTo(0, 0); setTone(t); }}>{`${t === 'orange' ? 'An' : 'A'} ${t} moment`}</Button>
      ))}
      <div className="overflow-hidden rounded-card">
        <Rays tone="rush" height={200}><Rep pose="cheer" height={150} /></Rays>
      </div>
      {tone && (
        <Over>
          <Moment
            tone={tone}
            full={tone === 'night'}
            onSkip={tone === 'gold' ? undefined : () => setTone(null)}
            title={tone === 'gold' ? 'Gold III' : tone === 'orange' ? 'Payday.' : 'Level up'}
            body={tone === 'gold' ? '115 kg × 3. Stronger than 61% of lifters.' : 'New in the store: the Night Gym theme.'}
            art={tone === 'gold' ? <Rep pose="trophy" height={240} eager /> : <Rep pose="cheer" height={280} eager />}
            foot={nice}
          />
        </Over>
      )}
    </Part>
  );
}

function Frame() {
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  useUnsavedGuard(!!name);
  return (
    <Over>
      <AppFrame
        dock={
          <div className="border-t-2 border-line bg-surface px-5 py-3">
            <p className="font-black">Leg day, 24:45</p>
          </div>
        }
      >
        <Screen
          title="Frame"
          top={<BackBar title="Frame" parent="/kitchen-sink?only=shell" end={<IconButton icon="more" label="More" onPress={() => setOpen(true)} />} />}
          foot={<Button onPress={() => { toast('Saved', { undo: () => toast('Undone') }); setName(''); }}>Save</Button>}
        >
          <p className="text-mute">Type something, then go back.</p>
          <input className={field} aria-label="Name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          {rows(Array.from({ length: 12 }, (_, i) => `Row ${i + 1}`))}
          <input className={field} aria-label="Last field" placeholder="Last field" />
          <p>The last row.</p>
          <Sheet open={open} onClose={() => setOpen(false)} title="More">
            <p>Nothing here yet.</p>
          </Sheet>
        </Screen>
      </AppFrame>
    </Over>
  );
}

function Shell() {
  const framed = useSearchParams().get('frame') === '1';
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (framed) return ready ? <Frame /> : null;

  return (
    <>
      <Part title="Tab bar">
        {TAB_ROOTS.map((tab) => (
          <TabBar key={tab} active={tab} label={`Tab bar, ${tab.slice(1)}`} />
        ))}
      </Part>

      <Part title="Bars">
        <div className="-mx-4 flex flex-col gap-2">
          <TopBar stats={STATS} />
          <TopBar stats={HUGE} action={{ icon: 'help', label: 'How ranks work', onPress: () => toast('Ranks come from your best sets') }} />
          <TopBar />
          <BackBar title="Goals" parent="/kitchen-sink?only=shell" end={<IconButton icon="plus" label="New goal" />} />
          <BackBar title="A very long title that has to end somewhere" />
          <StepBar value={16} onBack={() => toast('Back a step')} />
        </div>
        <p className="t-s flex items-center gap-2 text-mute"><Flame /> Top bar with numbers, huge numbers, and as it loads.</p>
        <Button href="/kitchen-sink?only=shell&frame=1">Open the frame</Button>
      </Part>

      <Sheets />

      <Part title="Toasts">
        <Button kind="line" onPress={() => toast('Saved to your routines')}>A toast</Button>
        <Button kind="line" onPress={() => toast('Set removed', { undo: () => toast('Set is back') })}>With Undo</Button>
        <Button kind="line" onPress={() => toast('That didn’t save. Try again.', { bad: true })}>A bad one</Button>
      </Part>

      <Wins />
      <Loads />
      <More />
    </>
  );
}

export function DemoShell() {
  // `useSearchParams` needs a boundary for the static build.
  return (
    <Suspense fallback={null}>
      <Shell />
    </Suspense>
  );
}
