'use client';
/**
 * The two pages for new people (screens `welcomequest`, `firstweek`): a short
 * list to tick off, and the reward for doing all of it.
 */
import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { homeApi, type Starter } from '@/lib/api/home';
import { sfx } from '@/lib/feedback';
import { statsChanged } from '@/lib/shell-stats';
import {
  BackBar, Bone, Button, Card, EmptyState, ListRow, Loaded, Rep, Screen, Spark, Tick,
  feel, left, toast, useGo, useLoad, useOnline,
} from '@/components/kit';

const PAGES = {
  welcome: { title: 'Welcome quest', pose: 'clipboard', height: 220 },
  week: { title: 'First week', pose: 'run', height: 210 },
} as const;

/** Where each task gets done. `share` needs a workout to share. */
function doneAt(id: string, lastWorkoutId: number | null): string {
  const places: Record<string, string> = {
    reminders: '/settings/notifications',
    lifter: '/profile/edit',
    workout: '/workout',
    friend: '/friends/add',
    second: '/workout',
    ranks: '/ranks',
    share: lastWorkoutId ? `/share/workout/${lastWorkoutId}` : '/workout',
    streak: '/profile/calendar',
  };
  return places[id] ?? '/home';
}

const LEFT = ['All done.', 'One left.', 'Two left.', 'Three left.'];

export default function StarterPage({ which }: { which: 'welcome' | 'week' }) {
  const page = PAGES[which];
  const { user } = useAuth();
  const go = useGo();
  const { online } = useOnline();
  const starter = useLoad<Starter>('home/starter', () => homeApi.starter(user ?? {}));
  const [busy, setBusy] = useState(false);

  const quest = starter.data?.[which] ?? null;
  const last = starter.data?.lastWorkoutId ?? null;
  const open = quest?.tasks.find((t) => !t.done);

  const collect = async () => {
    setBusy(true);
    try {
      const { data } = await homeApi.collectStarter(which);
      sfx('celebrate');
      feel('commit');
      toast(`${data.spark} Spark is yours.`);
      statsChanged();
      await starter.reload();
      go('/home', { replace: true });
    } catch {
      toast('That didn’t go through. Try again.', { bad: true });
      setBusy(false);
    }
  };

  let foot: React.ReactNode;
  if (quest && !open) {
    foot = (
      <Button busy={busy} onPress={collect} disabled={!online} why={online ? undefined : 'Needs a connection.'}>
        {`Collect ${quest.spark} Spark`}
      </Button>
    );
  } else if (quest && open && which === 'welcome') {
    foot = <Button href={doneAt(open.id, last)}>Go and finish it</Button>;
  }

  return (
    <Screen title={page.title} top={<BackBar title={page.title} parent="/home" />} foot={foot}>
      <Loaded from={starter} what={page.title.toLowerCase()} bones={<><Bone h={220} /><Bone h={240} /></>}>
        {() =>
          !quest ? (
            <EmptyState pose="face-wink" title="That one’s behind you." body="Weekly quests are where it’s at now.">
              <Button href="/profile/quests">Weekly quests</Button>
            </EmptyState>
          ) : (
            <>
              <div className="flex justify-center">
                <Rep pose={page.pose} height={page.height} eager />
              </div>
              <div className="flex flex-col gap-1 text-center">
                <h2 className="t-d1">
                  {which === 'week' ? 'Survive a week.' : LEFT[quest.tasks.length - quest.done] ?? 'Nearly there.'}
                </h2>
                {'endsAt' in quest && (
                  <p className="text-mute">
                    {quest.done} of {quest.tasks.length} done, {left(Date.parse(quest.endsAt as string) - Date.now())} left
                  </p>
                )}
              </div>
              <Card gap="tight">
                {quest.tasks.map((t) => (
                  <ListRow
                    key={t.id}
                    lead={<Tick on={t.done} />}
                    title={t.label}
                    // In the welcome quest a finished task has nowhere left to take you.
                    href={which === 'week' || !t.done ? doneAt(t.id, last) : undefined}
                  />
                ))}
              </Card>
              <Card>
                <ListRow
                  lead={<Spark size={32} />}
                  title={`${quest.spark} Spark and ${quest.xp} XP`}
                  sub={`Plus the title “${quest.title}”`}
                />
              </Card>
            </>
          )
        }
      </Loaded>
    </Screen>
  );
}
