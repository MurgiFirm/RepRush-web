'use client';
/**
 * The parts of your own profile: the twelve doors and the cards under them.
 *
 * Load-bearing: the doors need no data, so they work with no signal and before
 * anything has loaded. A card waiting on an answer shows a bone, never a
 * made-up number.
 */
import type { MouseEvent } from 'react';
import {
  Bone, Bubble, Card, Icon, Medal, Progress, Rep, SectionHead, Week,
  mins, num, useFormat, useGo, type IconName,
} from '@/components/kit';
import { useMedia } from '@/components/kit/shell/hooks';
import { BodyMap } from '@/components/kit/body-map';
import type { Overview, ProfileCard } from '@/lib/api/me';
import type { Rewards } from '@/lib/api/rewards';
import { muscleLabel, type MuscleId } from '@/lib/muscles';
import { bodyFills, shownMedals, streakSay, weekOf } from '@/lib/profile-cards';

const DOORS: [string, IconName, string][] = [
  ['Store', 'bag', '/profile/store'],
  ['Quests', 'list', '/profile/quests'],
  ['Medals', 'trophy', '/profile/medals'],
  ['Health', 'heart', '/profile/health'],
  ['Routines', 'folder', '/profile/routines'],
  ['Lifts', 'dumbbell', '/profile/lifts'],
  ['Stats', 'chart', '/profile/stats'],
  ['Calendar', 'cal', '/profile/calendar'],
  ['My stuff', 'bag', '/profile/inventory'],
  ['History', 'timer', '/profile/history'],
  ['Reactions', 'heart', '/profile/reactions'],
  ['Share', 'share', '/profile/share'],
];

/** `claim` is how many quests are waiting to be collected: a red dot on Quests. */
export function Doors({ claim = 0 }: { claim?: number }) {
  const go = useGo();
  const follow = (href: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    go(href);
  };
  return (
    // Four across; three when the text is large enough to need the room.
    <ul className="grid gap-x-2 gap-y-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(max(min(3.9rem, 29%), 22%), 1fr))' }}>
      {DOORS.map(([name, icon, href]) => {
        const dot = name === 'Quests' && claim > 0;
        return (
          <li key={name} className="flex min-w-0">
            <a
              href={href}
              onClick={follow(href)}
              aria-label={dot ? `Quests, ${claim} to claim` : undefined}
              className="k-press flex w-full min-w-0 flex-col items-center gap-1.5 rounded-small"
            >
              <span className="relative flex h-[60px] w-[60px] items-center justify-center rounded-[18px] border-2 border-line bg-surface">
                <Icon name={icon} size={26} />
                {dot && <span aria-hidden className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-page bg-rush" />}
              </span>
              <span className="t-xs max-w-full hyphens-auto text-center font-bold [overflow-wrap:anywhere]">{name}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Streak({ data, first }: { data: Overview; first: 'monday' | 'sunday' }) {
  const { current, best, days } = data.streaks;
  const say = streakSay(current);
  const today = days[days.length - 1]?.date;
  const trained = data.memories.filter((d) => d.muscles.length || d.sets).map((d) => d.date);
  const week = today ? weekOf(today, trained, first) : null;
  return (
    <Card gap="normal">
      <SectionHead title="Streak" action={{ label: `Best ${num(best)}`, href: '/profile/calendar' }} />
      {/* With large text the bubble drops under her instead of turning into a column of words. */}
      <div className="flex flex-wrap items-center gap-3">
        <Rep pose={say.pose} height={80} />
        <div className="flex min-w-0 flex-[1_1_8.5rem]">
          <Bubble>{say.line}</Bubble>
        </div>
      </div>
      {week && <Week days={week.days} today={week.today} first={first} />}
    </Card>
  );
}

function Level({ data }: { data: Overview }) {
  const { level, intoLevel, nextLevelXp } = data.levels;
  return (
    <Card>
      <SectionHead title={`Level ${level}`} action={{ label: 'Rewards', href: '/profile/levels' }} />
      <Progress label="XP to the next level" value={(intoLevel / nextLevelXp) * 100} />
      <div className="t-s flex flex-wrap justify-between gap-x-3 font-bold tabular-nums">
        <span className="text-mute">{`${num(intoLevel)} of ${num(nextLevelXp)} XP`}</span>
        <span>{`Level ${level + 1}`}</span>
      </div>
    </Card>
  );
}

function LastWeek({ data }: { data: Overview }) {
  const fills = bodyFills(data.last7);
  const names = (Object.keys(fills) as MuscleId[]).map(muscleLabel);
  return (
    <Card>
      <SectionHead title="Last 7 days" action={{ label: 'Stats', href: '/profile/stats' }} />
      <div className="flex justify-center">
        <BodyMap
          side="both"
          height={260}
          fills={fills}
          label={names.length ? `Trained in the last 7 days: ${names.join(', ')}` : 'No muscles trained in the last 7 days'}
        />
      </div>
      {!names.length && <p className="t-s text-center text-mute">Train something and it lights up here.</p>}
    </Card>
  );
}

function Medals({ rewards }: { rewards: Rewards | undefined }) {
  // Three in a row on the narrowest phones too.
  const small = useMedia('(max-width: 359px)');
  if (!rewards) return <Bone h={160} />;
  const shown = shownMedals(rewards.medals, rewards.equippedMedals);
  const total = rewards.medals.reduce((n, f) => n + f.earned, 0);
  return (
    <Card>
      <SectionHead title="Medals" action={{ label: total ? `All ${total}` : 'All medals', href: '/profile/medals' }} />
      {shown.length ? (
        <div className="flex flex-wrap justify-around gap-2">
          {shown.map((m) => <Medal key={m.id} glyph={m.glyph} color={m.color} size={small ? 72 : 84} label={m.label} />)}
        </div>
      ) : (
        <p className="t-s text-mute">Finish a workout for your first.</p>
      )}
    </Card>
  );
}

function Totals({ data }: { data: Overview }) {
  const fmt = useFormat();
  const { duration, volume, reps } = data.totals;
  const figures = [[mins(duration), 'Time'], [fmt.volume(volume), 'Lifted'], [num(reps), 'Reps']];
  return (
    <Card href="/profile/stats">
      <h2 className="t-d3">Totals, 7 days</h2>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-2">
        {figures.map(([value, name]) => (
          <span key={name} className="flex min-w-0 flex-col">
            <span className="t-d3 tabular-nums">{value}</span>
            <span className="t-s text-mute">{name}</span>
          </span>
        ))}
      </div>
    </Card>
  );
}

function Routines({ data }: { data: Overview }) {
  const n = data.counts.routines;
  return (
    <Card href="/profile/routines">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="t-d3 min-w-0 flex-[1_1_7rem] [overflow-wrap:anywhere]">Routines</h2>
        <span className="t-s font-bold text-mute">{n ? `${num(n)} ${n === 1 ? 'routine' : 'routines'}` : 'None yet'}</span>
        <Icon name="next" size={20} />
      </div>
    </Card>
  );
}

/** The cards that are switched on, in the person's order. */
export function Cards({
  list, data, rewards, first,
}: {
  list: ProfileCard[];
  data: Overview;
  rewards: Rewards | undefined;
  first: 'monday' | 'sunday';
}) {
  return (
    <>
      {list.filter((c) => c.on).map(({ id }) => {
        if (id === 'streak') return <Streak key={id} data={data} first={first} />;
        if (id === 'level') return <Level key={id} data={data} />;
        if (id === 'last7') return <LastWeek key={id} data={data} />;
        if (id === 'medals') return <Medals key={id} rewards={rewards} />;
        if (id === 'totals') return <Totals key={id} data={data} />;
        return <Routines key={id} data={data} />;
      })}
    </>
  );
}
