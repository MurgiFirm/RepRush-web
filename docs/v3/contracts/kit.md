# Contract: the kit

One import: `import { Button, Screen, useFormat } from '@/components/kit'`. Built by squad A, pieces P1-A1 to A4. Look: `docs/v3/DESIGN.md`. Live: `/kitchen-sink`. Missing something? Ask A; don't build a private copy. Not in the kit, because one squad owns them: number keypad and plate bar (B), body map (D), post and quest card (E).

Shared types:

```ts
type Tone = 'rush' | 'done' | 'fire' | 'mute' | Tier          // Tier and Rank come from '@/lib/ranks'
type IconName = 'dumbbell'|'home'|'plate'|'friends'|'user'|'bell'|'help'|'gear'|'back'|'next'|'down'|'close'|'more'|'plus'|'minus'|'check'|'timer'|'share'|'search'|'filter'|'edit'|'trophy'|'chart'|'cal'|'heart'|'lock'|'swap'|'msg'|'copy'|'play'|'camera'|'globe'|'wifi'|'bag'|'list'|'scale'|'folder'|'eye'
type Pose = 'idle'|'wave'|'point'|'clipboard'|'flex'|'cheer'|'trophy'|'fire'|'run'|'drink'|'sleep'|'sad'|'face-smirk'|'face-laugh'|'face-shock'|'face-grit'|'face-wink'|'face-sleepy'|'lift-1'|'lift-2'|'lift-3'|'lift-4'|'lift-5'|'lift-6'
type Lifter = 'dev'|'nia'|'leo'|'mara'|'omar'|'yuki'            // new values of users.avatarId; old values are mapped
type Person = { name: string; avatarId?: string|null; profileImage?: string|null; border?: string|null }
type Press = { onPress?: () => void | Promise<unknown>; href?: string }   // one of the two; href goes through useGo
```

## Tokens

Tailwind colour names (also `--k-<name>` as RGB channels, so `rgb(var(--k-rush) / .5)` and `bg-rush/50` work): `page surface raise line fg mute rush rush-text rush-edge ink chalk chalk-edge done done-bg done-text bubble bubble-text fire fire-bg`. `ink` and `chalk` never change with the theme. Text on `rush`, `fire`, `done`, any tier colour or rays is always `ink`. `TIER_HEX[tier]` for tier colours in SVG.

| Kind | Names |
|---|---|
| Type | `t-d0` 64, `t-d1` 32, `t-d2` 24, `t-d3` 18, `t-d4` 15 (Dela Gothic One). `t-body` 16, `t-s` 14, `t-xs` 12 (Zen Kaku). Weights `font-medium font-bold font-black`. Sizes are rem. Colour is separate: `text-fg`, `text-mute`, `text-rush-text` |
| Radius | `rounded-small` 12, `rounded-icon` 14, `rounded-btn` 16, `rounded-card` 18, `rounded-hero` 22, `rounded-sheet` 28 |
| Space | Tailwind's 1 2 3 4 5 6 = 4 8 12 16 20 24. Side margin is `px-5`, and `Screen` already sets it |
| Motion | `enter(i?)`, `pop()`, `land()`, `rise()`, `fade()`: spread on a `motion.*` element. Less motion is handled inside them |
| Haptics | `feel('tick' \| 'commit' \| 'rankup' \| 'no')`: light, medium, strong, refused. Kit controls already call it. Sound stays `sfx()` in `@/lib/feedback` |

Never use old names (`primary`, `card`, `muted-foreground`, `surface` as a class, `text-sm`) in a new screen.

## Frame

```ts
Screen     { title: string; top?: ReactNode; foot?: ReactNode; gap?: 'tight'|'normal'|'loose'; bleed?: boolean; tone?: 'page'|'edge'|'dark'; center?: boolean; children }
TopBar     { action?: { icon: IconName; label: string; href?: string; onPress?: () => void; badge?: number }; stats?: ShellStats }
BackBar    { title: string; parent?: string; end?: ReactNode; onBack?: () => void }
StepBar    { value: number; onBack: () => void; end?: ReactNode }          // setup: back arrow and progress
AppFrame   { children; dock?: ReactNode }                                  // squad A mounts it in (tabs)/layout.tsx, nobody else does
```

- `Screen` sets `title` as the page's hidden `<h1>` unless `top` is a `BackBar`, keeps `foot` above the home bar, keyboard and tab bar, and keeps content free of the dock (RR-002). `edge` is the deep red interlude, `dark` the near-black tour. `bleed` drops the side margin.
- `BackBar` without `parent` has no arrow. For the Profile tab only.
- `TopBar` reads level, streak, Spark and, for the bell, `useUnread()` (`lib/use-unread.ts`, squad E) by itself. `stats` is for the kit page only.
- `AppFrame` shows the tab bar on `/workout /home /ranks /friends /profile` and side tabs from 900 px. Column is 480 px at most, on every width.
- **Old pages** sit in `<OldFrame title>` from `@/components/layout/old-frame` (F-A1), which draws the `TopBar` for them. **Rewriting a page: leave `OldFrame` out and use `Screen`.** Never both, or there are two top bars.
- **Routes.** One screen, one URL: the one printed under it in `SCREENS.md`. Sheets, questions and moments have none. A new page goes in the `(tabs)` route group, so the shell wraps it. The shell itself links to `/profile`, `/notifications`, `/profile/calendar` and `/profile/store`.

## Controls

```ts
Button       Press & { children; kind?: 'rush'|'chalk'|'line'|'quiet'; size?: 'big'|'small'; icon?: IconName; submit?: boolean; disabled?: boolean; why?: string; busy?: boolean; grow?: boolean }
IconButton   Press & { icon: IconName; label: string; badge?: number; plain?: boolean; disabled?: boolean }
Chip         { children; on?: boolean; onPress?: () => void; icon?: IconName }
ChipRow<V>   { label: string; items: { value: V; label: string; icon?: IconName }[]; value: V|null; onChange: (v: V) => void; wrap?: boolean }
ChipSet<V>   same, but value: V[] and onChange: (v: V[]) => void            // many at once, with ticks
SegmentedTabs<V> { label: string; tabs: { value: V; label: string; href?: string }[]; value: V; onChange?: (v: V) => void }
Switch       { label: string; on: boolean; onChange: (on: boolean) => void | Promise<unknown>; disabled?: boolean; why?: string }
OptionList<V>{ label: string; options: Option<V>[]; value: V|null; onChange: (v: V) => void }
OptionSet<V> same, but value: V[] and onChange: (v: V[]) => void
  Option<V> = { value: V; title: string; sub?: string; icon?: IconName; art?: ReactNode; locked?: string }
Stepper      { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step: number; unit?: string; format?: (n: number) => string }
Ruler        { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step: number; format?: (n: number) => string; unit: string; units?: { value: string; label: string }[]; onUnit?: (u: string) => void }
Wheel        { label: string; value: number; onChange: (n: number) => void; min: number; max: number }
TextField    { label: string; value: string; onChange: (s: string) => void; type?: 'text'|'email'|'password'|'number'|'decimal'|'date'|'time'; placeholder?: string; hint?: string; error?: string; check?: (s: string) => string|null; status?: 'checking'|'good'; max?: number; lines?: number; autoComplete?: string; autoFocus?: boolean; onSubmit?: () => void }
CodeField    { label: string; length: number; value: string; onChange: (s: string) => void; onDone?: (s: string) => void; error?: string }
SearchField  { label: string; onSearch: (q: string) => void; recent?: string; initial?: string }
FileBox      { icon: IconName; title: string; sub?: string; accept: string; onFile: (f: File) => void; size?: 'square'|'wide' }
```

- **Button.** `rush` is the default and there is one per screen. Destructive buttons are `line` and name the thing. `quiet` is text only. Drops 3 px, fires on release, sliding off cancels. A promise from `onPress` locks it until it settles and shows a spinner after 300 ms at the same width; otherwise it ignores a second tap for 400 ms. `disabled` with `why` looks off and says why when tapped. `grow` shares a row.
- **Switch** changes at once. If the promise rejects it flips back and a toast says why.
- **OptionList** never moves on by itself. **Stepper** and **Ruler**: hold to speed up, tap the number to type, a comma works as the decimal mark, values stop at `min` and `max`.
- **TextField** runs `check` on leaving the field, and again while typing once it has failed. `max` shows a counter near the limit. `lines` above 1 makes a text area. Password has a show button.
- **SearchField** calls `onSearch` 300 ms after typing stops, has a clear button, and keeps the last 5 searches under the `recent` key.

## Rows and cards

```ts
Card         Partial<Press> & { children; gap?: 'tight'|'normal'|'loose'; tone?: 'surface'|'rush'|'chalk'|'dashed'; hero?: boolean; marked?: boolean; flush?: boolean; divided?: boolean; label?: string }
Group        { title: string; note?: string; children }                    // small heading, then a Card of rows
SectionHead  { title: string; end?: string; action?: Press & { label: string } }
ListRow      Partial<Press> & { title: ReactNode; sub?: ReactNode; lead?: IconName|ReactNode; end?: 'next'|'more'|'down'|'none'|ReactNode; danger?: boolean }
SwitchRow    { title: string; sub?: string; lead?: IconName|ReactNode } & Omit<Switch, 'label'>
CheckRow     { title: string; sub?: string; lead?: ReactNode; on: boolean; onChange: (on: boolean) => void }
Tick         { on: boolean; round?: boolean }                              // the green square or red round tick, for quest tasks
```

`ListRow` shows `next` when it goes somewhere and nothing when it does not. `lead` as an icon name draws the boxed icon.

## Game parts

```ts
RankPlate    { rank: { tier: Tier; division: Division } | null; size?: number; ghost?: boolean }   // null is the grey "?" plate; ghost keeps the shape, greyed
LiftRow      Partial<Press> & { name: string; rank: Rank|null; note?: string; gain?: number }      // plate, name, LP bar. gain shows "+66 LP" in green
RankToBeat   { rank: Rank|null; label: string; target: string; progress: number }                  // "Do this for Gold III", "115 × 3"
SetHead      { unit: string; weightless?: boolean }
SetRow       { n: number|'W'; last?: string; weight: string; reps: string; state: 'todo'|'active'|'done'; cell?: 'weight'|'reps'; weightless?: boolean; onCell: (c: 'weight'|'reps') => void; onTick: () => void; onRemove?: () => void }
PersonRow    Partial<Press> & { person: Person; sub?: string; end?: ReactNode }
BoardRow     Partial<Press> & { place: number; person: Person; rank: Rank|null; value: string; me?: boolean }
Avatar       { person: Person; size?: number; live?: boolean }             // live is the "Training now" dot
Portrait     { person: Person; height?: number; banner?: string | null }   // the wide coloured lifter card; `banner` is a CSS paint behind the lifter
Medal        { glyph: 'bolt'|'flame'|'weight'|'star'|'trophy'|'biceps'|'crown'|'target'|'heart'|'mountain'; color?: 'bronze'|'silver'|'gold'|'platinum'|'mythic'|'fire'; size?: number; off?: boolean; label: string }
StatTile     { value: string; label: string; icon?: IconName|ReactNode; size?: 'big'|'small' }   // put 2 or 3 in <TileRow>
Progress     { value: number; label: string; tone?: Tone; size?: 'big'|'normal'|'small' }         // 0 to 100
Gauge        { value: number; label: string; size?: number }
Bars         { label: string; data: { label: string; value: number; text?: string }[]; mark?: number; height?: number }
Line         { label: string; points: { x: number; y: number; text?: string }[]; target?: number; forecast?: { x: number; y: number }; height?: number }
Donut        { label: string; parts: { label: string; value: number; tone: Tone }[]; size?: number }
Week         { days: ('done'|'rest'|'missed'|'frozen'|'none')[]; today?: number; first?: 'monday'|'sunday' }   // 7 circles
Flame, Spark { size?: number }        Money { amount: number }             // Spark icon and number
Rays         { tone: Tone|'orange'|'grey'|'night'; children; full?: boolean; height?: number }
Rep          { pose: Pose; height: number; eager?: boolean }               // reserves its box, loads when near, decorative for screen readers
RepLifting   { height: number }                                            // six-frame loop; one still frame with less motion
Bubble       { children; side?: 'left'|'right'|'none' }        Say { pose: Pose; children; height?: number }
Logo         { size?: number; on?: 'theme'|'red' }             Wordmark { height?: number; on?: 'theme'|'red' }
Icon         { name: IconName; size?: number }                 Glyph { name: string; size?: number }
```

Rep: full poses from 100 px, faces below that, never under 48. One bubble per screen. Charts carry a hidden text list of their values.

**Body map:** squad D's, `import { BodyMap } from '@/components/kit/body-map'`. Props and colours: `strength.md`, "Body map".

## Over the page

```ts
Sheet        { open: boolean; onClose: () => void; title: string; children; foot?: ReactNode; art?: ReactNode; dirty?: boolean }
Dialog       { open: boolean; onClose: () => void; pose?: Pose; title: string; body?: ReactNode; children }          // children are the buttons
ask({ pose?, title, body?, yes, no, danger?, third? }): Promise<'yes' | 'no' | 'third'>
toast(text: string, opts?: { undo?: () => void; bad?: boolean }): void
```

- `Sheet` closes by drag, back, Esc, outside tap and its close button; with `dirty` it asks first. Focus goes back to what opened it.
- `ask` resolves `'no'` on any dismissal. With `danger`, "yes" is the quiet `line` button and "no" is red.
- One toast at a time, 4 s, or 5 s with Undo, above whatever is docked. Never the only sign that something failed.

## Loading, empty, error, offline

```ts
useLoad<T>(key: string, get: () => Promise<{ data: T }>): { data?: T; loading: boolean; error?: string; stale: boolean; reload: () => Promise<void> }
Loaded<T>    { from: ReturnType<typeof useLoad<T>>; what: string; bones: ReactNode; empty?: ReactNode; isEmpty?: (d: T) => boolean; children: (d: T) => ReactNode }
Bone         { h: number; w?: number|string; round?: boolean }
EmptyState   { pose: Pose; title: string; body: string; children?: ReactNode }
ErrorState   { what: string; onRetry: () => void }
OfflineLine  {}                                    // Screen draws it by itself
MoreRows     { more: boolean; load: () => Promise<unknown> }   // put after a list; loads the next 20 when near
```

`Loaded` covers cases 88 to 91: bones after 150 ms, the last answer saved for this account at once, "Couldn't load <what>" with Try again, and old data left on screen when a refresh fails. `key` is the cache name, for example `ranks/me`.

## Hooks and formatters

```ts
useGo(): (href: string, o?: { replace?: boolean }) => void     // use this or href, never router.push or next/link
useBack(parent: string): () => void
useUnsavedGuard(dirty: boolean): void                          // asks on back, tab, link, sheet close and tab close
useOnline(): { online: boolean; pending: number; needsLogin: boolean }
useReducedMotion(): boolean
useFormat(): {
  unit: 'kg'|'lb'; lengthUnit: 'cm'|'in'; step: number         // 2.5 kg or 5 lb
  weight(kg: number, o?: { bare?: boolean }): string           // "82.5 kg", "181.9 lb"
  set(kg: number, reps: number, o?: { bare?: boolean; bodyweight?: boolean }): string  // "110 kg × 3", "8 reps", "+10 kg × 6"
  volume(kg: number): string                                   // "640 kg", "48.2 t", "1,285 t", "21,605 lb", "2.8M lb"
  length(cm: number): string; height(cm: number): string       // "84 cm", "33.1 in"; "178 cm", "5′ 10″"
  toKg(shown: number): number; fromKg(kg: number): number
}
num(n) "1,912", "1.3M"   parseNum("82,5") → 82.5 or null
day(date) "Today", "Yesterday", "Thursday" (last 6 days), "19 December", "19 December 2025" (other years), "Tomorrow"
ago(date) "Just now", "20 min ago", "2 h ago", then day()     left(ms) "2 d 14 h", "9 h", "4 min"
mins(sec) "52 min", "1 h 5 min"     clock(sec) "24:45", "1:02:10"
```

Dates: pass an ISO string or `Date`; `YYYY-MM-DD` is read as a local day. Stored numbers stay kg and cm.

## An endpoint that does not exist yet

The frontend is finished first, against the server as it is on v3 today. Where a screen needs an answer the server cannot give yet:

- The sample answer lives in `frontend/src/lib/sample/<feature>.ts`, typed with the shape from that feature's contract. One file per feature, owned by the squad that owns the feature.
- **The `lib/api/<feature>.ts` function returns it**, as `Promise<{ data: T }>` like every other call, so `useLoad` and error handling work unchanged: `inbox: () => sample(INBOX)`. `sample(value)` is in `lib/sample/index.ts` and waits 300 ms, so loading states are seen.
- A screen never imports from `lib/sample`, and never knows. When the real endpoint lands, one line in `lib/api` changes and the sample goes.
- A write that has no endpoint yet changes the sample in memory, so the screen reacts, and is gone after a reload. **Never do this for a workout, a set or a bodyweight:** those always go through `lib/offline` to the real server.
- Mark each with `// SAMPLE: <method and path it stands in for>`. `grep -rn "SAMPLE:" frontend/src` is the list of backend work left.

## Layouts

```tsx
// Tab page
<Screen title="Ranks" top={<><TopBar action={{ icon: 'help', label: 'How ranks work', onPress: openHelp }} /><SegmentedTabs … /></>}>…</Screen>
// Sub page
<Screen title="Goals" top={<BackBar title="Goals" parent="/home" end={<IconButton icon="plus" label="New goal" onPress={openNew} />} />} foot={<Button …>Save</Button>}>…</Screen>
// Sheet, and a question
<Sheet open={open} onClose={close} title="Rest time" foot={<Button …>Save</Button>}>…</Sheet>
if (await ask({ pose: 'face-shock', title: 'Delete leg day?', body: 'Its 14 sets go for good.', yes: 'Delete leg day', no: 'Keep it', danger: true }) === 'yes') …
// Win with rays on top. Whole-screen version: full, with everything inside Rays
<Moment tone="gold" title="First Rep" art={<Medal glyph="bolt" size={220} label="First Rep" />} body="Lowest bar we have." foot={<Button kind="chalk" …>Nice</Button>} />
// Setup question
<Screen title="Main goal" top={<StepBar value={16} onBack={back} />} foot={<Button …>Next</Button>}><Say pose="point">What are we chasing?</Say><OptionList … /></Screen>
// Message screen: offline, streak lost, not found
<Screen title="Page not found" center foot={<Button href="/home">Take me home</Button>}><EmptyState pose="face-shock" title="Wrong gym." body="This page doesn’t exist, or the link has expired." /></Screen>
```

`Moment { tone; title: string; art: ReactNode; body?: ReactNode; children?: ReactNode; foot: ReactNode; full?: boolean; onSkip?: () => void }`.
