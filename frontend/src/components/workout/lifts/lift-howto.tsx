'use client';
/**
 * How a lift is done: two photos, the steps, and the muscles.
 *
 * Why it loads under `lift/<id>`: what was read once opens again with no signal.
 */
import { useEffect, useState } from 'react';
import { Bone, Button, ChipRow, Loaded, Rep, Sheet, useGo, useLoad } from '@/components/kit';
import { BodyMap } from '@/components/kit/body-map';
import { exercisesApi } from '@/lib/api/exercises';
import { muscleLabel, type MuscleId } from '@/lib/muscles';
import { useMyLifts } from '@/lib/workout/lifts';

type Detail = { instructions?: string[]; images?: string[]; primary: string[]; secondary: string[] };
type Tab = 'how' | 'muscles' | 'history';

const listed = (ids: string[]) =>
  ids.map((m, i) => (i ? muscleLabel(m as MuscleId).toLowerCase() : muscleLabel(m as MuscleId))).join(', ').replace(/, ([^,]*)$/, ' and $1');

function Photos({ images, name }: { images: string[]; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!images.length || broken) {
    return (
      <div className="flex h-[230px] shrink-0 items-center justify-center rounded-[22px] bg-rush">
        <Rep pose="lift-3" height={190} />
      </div>
    );
  }
  return (
    <div className="flex h-[230px] shrink-0 gap-0.5 overflow-hidden rounded-[22px] bg-raise">
      {images.slice(0, 2).map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- remote photos, shown as they come
        <img key={src} src={src} alt={`${name}: ${i ? 'end' : 'start'}`} onError={() => setBroken(true)} className="min-w-0 flex-1 object-cover" />
      ))}
    </div>
  );
}

function Body({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const from = useLoad<Detail>(`lift/${id}`, () => exercisesApi.catalogExercise(id));
  const sets = useMyLifts()[id]?.sets ?? 0;
  const go = useGo();
  const [tab, setTab] = useState<Tab>('how');

  return (
    <Loaded from={from} what="this lift" bones={<><Bone h={230} /><Bone h={52} /><Bone h={120} /></>}>
      {(lift) => (
        <>
          <Photos images={lift.images ?? []} name={name} />
          <ChipRow
            label="About this lift"
            value={tab}
            items={[
              { value: 'how', label: 'How to' },
              { value: 'muscles', label: 'Muscles' },
              ...(sets > 0 ? [{ value: 'history', label: 'My history' }] : []),
            ]}
            onChange={(v) => {
              if (v !== 'history') return setTab(v as Tab);
              onClose();
              go(`/ranks/lift/${encodeURIComponent(id)}`);
            }}
          />
          {tab === 'how' ? (
            lift.instructions?.length ? (
              <ol className="flex flex-col gap-3">
                {lift.instructions.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span aria-hidden className="t-d3 w-6 shrink-0 text-rush-text">{i + 1}</span>
                    <span className="min-w-0 flex-1">{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-mute">Nobody wrote this one down yet.</p>
            )
          ) : (
            <>
              <BodyMap
                side="both"
                height={150}
                label={`Muscles worked: ${listed(lift.primary)}`}
                fills={Object.fromEntries([
                  ...lift.secondary.map((m) => [m, 'helper' as const]),
                  ...lift.primary.map((m) => [m, 'main' as const]),
                ])}
              />
              <p className="text-center font-black">{listed(lift.primary)}</p>
              {lift.secondary.length > 0 && (
                <p className="t-s text-center text-mute">{listed(lift.secondary)} help{lift.secondary.length === 1 ? 's' : ''}</p>
              )}
            </>
          )}
        </>
      )}
    </Loaded>
  );
}

export default function LiftHowTo({ open, onClose, liftId, name }: { open: boolean; onClose: () => void; liftId: string; name: string }) {
  // The last lift stays drawn while the sheet slides away.
  const [last, setLast] = useState({ id: liftId, name });
  useEffect(() => {
    if (open) setLast({ id: liftId, name });
  }, [open, liftId, name]);
  const id = open ? liftId : last.id;
  const title = open ? name : last.name;

  return (
    <Sheet open={open} onClose={onClose} title={title || 'How to'} tall>
      {!id ? null : id.startsWith('custom:') ? (
        <>
          <Photos images={[]} name={title} />
          <p className="font-bold">Your own lift. You know how it goes.</p>
          <Button kind="line" onPress={onClose}>Got it</Button>
        </>
      ) : (
        <Body key={id} id={id} name={title} onClose={onClose} />
      )}
    </Sheet>
  );
}
