'use client';
/** Swapping a lift for one that trains the same thing, and the rest of its menu. */
import { useMemo, useState } from 'react';
import { Button, Card, ListRow, MoreRows, RankPlate, Say, Sheet, mins } from '@/components/kit';
import LiftPicker from '@/components/workout/lifts/lift-picker';
import { useAuth } from '@/lib/auth-context';
import { shownRank } from '@/lib/ranks';
import { matches, useLifts, useMyLifts, type Lift } from '@/lib/workout/lifts';

const PAGE = 8;

/** A list kept on the account as JSON text, or nothing. */
function words(value: unknown): string[] {
  try {
    const list = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(list) ? list.filter((w): w is string => typeof w === 'string') : [];
  } catch {
    return [];
  }
}

export default function LiftSwap({
  open, onClose, lift, restSec, onPick, onRest, onRemove,
}: {
  open: boolean;
  onClose: () => void;
  lift: Lift;
  restSec: number;
  onPick: (l: Lift) => void;
  onRest: () => void;
  onRemove: () => void;
}) {
  const { user } = useAuth() as { user: { equipment?: unknown; limitations?: unknown } | null };
  const { list } = useLifts();
  const mine = useMyLifts();
  const [count, setCount] = useState(PAGE);
  const [all, setAll] = useState(false);
  const near = useMemo(
    () => matches(lift, list ?? [], { equipment: words(user?.equipment), limits: words(user?.limitations), ranked: new Set(Object.keys(mine)) }),
    [lift, list, mine, user?.equipment, user?.limitations],
  );

  const take = (l: Lift) => {
    onPick(l);
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={`Swap ${lift.name.toLowerCase()}`}>
        <Say pose="clipboard">Rack taken? These hit the same muscles.</Say>
        {near.length > 0 ? (
          <Card>
            {near.slice(0, count).map((m) => (
              <ListRow
                key={m.lift.id}
                lead="swap"
                title={m.lift.name}
                sub={`${m.score}% match`}
                end={<RankPlate rank={shownRank(mine[m.lift.id]?.rank)} size={44} />}
                onPress={() => take(m.lift)}
              />
            ))}
            <MoreRows more={count < near.length} load={async () => setCount((n) => n + PAGE)} />
          </Card>
        ) : (
          <p className="text-mute">Nothing close enough with your equipment.</p>
        )}
        <Button kind="line" onPress={() => setAll(true)}>Pick another lift</Button>
        <Card>
          <ListRow lead="timer" title="Change rest time" end={<span className="font-black">{mins(restSec)}</span>} onPress={() => { onClose(); onRest(); }} />
          <ListRow lead="close" title="Remove from workout" danger onPress={() => { onClose(); onRemove(); }} />
        </Card>
      </Sheet>
      <LiftPicker open={open && all} onClose={() => setAll(false)} title="Swap for" muscle={lift.primary[0]} onPick={take} />
    </>
  );
}
