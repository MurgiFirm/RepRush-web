'use client';
/** "What are we doing?": pick for me, a routine, or nothing yet. */
import { Button, Card, ListRow, Rep, Sheet, useLoad, useOnline } from '@/components/kit';
import { Icon } from '@/components/kit/base/icon';
import type { IconName } from '@/components/kit/types';
import { recoveryLine } from '@/components/strength/home-face';
import { homeApi } from '@/lib/api/home';
import { routinesApi } from '@/lib/api/routines';
import { routineMinutes } from '@/lib/workout/build-plan';
import type { Routine, Routines } from '@/lib/workout/draft';

const SHOWN = 6;

function Choice({ icon, title, sub, marked, note, onPress }: {
  icon: IconName; title: string; sub: string; marked?: boolean; note?: string; onPress: () => void;
}) {
  return (
    <Card onPress={onPress} marked={marked}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex shrink-0"><Icon name={icon} size={24} /></span>
        <span className="flex min-w-0 flex-1 flex-col [overflow-wrap:anywhere]">
          <span className="font-bold">{title}</span>
          <span className="t-s text-mute">{sub}</span>
        </span>
        {note && <span className="t-s shrink-0 font-bold text-rush-text">{note}</span>}
      </span>
    </Card>
  );
}

const about = (r: Routine) =>
  `${r.exercises.length === 1 ? '1 exercise' : `${r.exercises.length} exercises`}, ${routineMinutes(r.exercises)} min`;

export default function Chooser({ open, onClose, onPickForMe, onRoutine, onEmpty }: {
  open: boolean;
  onClose: () => void;
  onPickForMe: () => void;
  onRoutine: (id: number) => void;
  onEmpty: () => void;
}) {
  const { online } = useOnline();
  const lists = useLoad<Routines>('routines', () => routinesApi.routines());
  const summary = useLoad('home/summary', () => homeApi.summary());
  const folder = lists.data?.folders.find((f) => f.isDefault) ?? lists.data?.folders[0];
  const routines = folder?.routines.length ? folder.routines : lists.data?.loose ?? [];
  const fatigue = summary.data?.recovery?.fatigue;
  const then = (run: () => void) => () => { onClose(); run(); };

  return (
    <Sheet open={open} onClose={onClose} title="What are we doing?" art={<Rep pose="clipboard" height={190} />}>
      {online && (
        <Choice icon="dumbbell" title="Pick for me" sub={fatigue ? recoveryLine(fatigue) : 'We’ll choose'} marked onPress={then(onPickForMe)} />
      )}
      {routines.slice(0, SHOWN).map((r) => (
        <Choice
          key={r.id} icon="folder" title={r.name} sub={about(r)}
          note={r.id === lists.data?.nextRoutineId ? 'Up next' : undefined}
          onPress={then(() => onRoutine(r.id))}
        />
      ))}
      {routines.length > SHOWN && <Card><ListRow title="All my routines" href="/profile/routines" /></Card>}
      <Choice icon="plus" title="Empty workout" sub="Add lifts as you go" onPress={then(onEmpty)} />
      {!online && !lists.data && <p className="t-s text-mute">Your routines need a connection the first time.</p>}
      <Button kind="line" href="/workout/programs">Browse programs</Button>
    </Sheet>
  );
}
