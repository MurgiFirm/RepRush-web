'use client';
/**
 * Ranks need a sex and a bodyweight: the card that says which is missing, and
 * the sheet that takes them.
 *
 * Load-bearing: the bodyweight starts unset. A ruler left where it opened would
 * otherwise save a weight nobody chose, and every rank would be scaled by it.
 */
import { useState } from 'react';
import { Button, Card, Icon, OptionList, Ruler, Sheet, toast, useFormat, useOnline } from '@/components/kit';
import { errorWords } from '@/lib/api/errors';
import { profileApi } from '@/lib/api/profile';
import type { Need } from '@/lib/api/ranks';
import { useAuth } from '@/lib/auth-context';
import { localDay } from '@/lib/history-stats';
import { queueBodyWeight } from '@/lib/offline/body-weight';

export default function NeedsCard({ needs }: { needs: Need[] }) {
  const { refresh } = useAuth();
  const { online } = useOnline();
  const fmt = useFormat();
  const [open, setOpen] = useState(false);
  const [sex, setSex] = useState<'male' | 'female' | null>(null);
  const [shown, setShown] = useState<number | null>(null);

  if (!needs.length) return null;
  const askSex = needs.includes('sex');
  const askWeight = needs.includes('bodyweight');
  const both = askSex && askWeight;
  const what = [askSex && 'sex', askWeight && 'bodyweight'].filter(Boolean).join(' and ');
  const imperial = fmt.unit === 'lb';
  const why = !online ? 'Needs a connection.' : askSex && !sex ? 'Pick who to compare you with.' : askWeight && shown === null ? 'Set your bodyweight.' : null;

  const save = async () => {
    const kg = askWeight && shown !== null ? fmt.toKg(shown) : null;
    try {
      await profileApi.update({ ...(sex ? { sex } : {}), ...(kg ? { weightKg: kg } : {}) });
      if (kg) queueBodyWeight(kg, localDay(new Date()));
      await refresh();
      setOpen(false);
      toast('Done. Here are your ranks.');
    } catch (e) {
      toast(errorWords(e, 'That didn’t save.'), { bad: true });
    }
  };

  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-icon bg-raise">
            <Icon name="user" size={22} />
          </span>
          <h2 className="t-d3 min-w-0">{both ? 'Two things first' : 'One thing first'}</h2>
        </div>
        <p className="text-mute">Ranks compare you with people your size. Add your {what}.</p>
        <Button onPress={() => setOpen(true)}>{both ? 'Add them' : 'Add it'}</Button>
      </Card>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={both ? 'Two things' : 'One thing'}
        foot={<Button onPress={save} disabled={!!why} why={why ?? undefined}>Save</Button>}
      >
        {askSex && (
          <>
            <p className="font-black">Compare me with</p>
            <OptionList
              label="Compare me with"
              options={[{ value: 'male' as const, title: 'Men' }, { value: 'female' as const, title: 'Women' }]}
              value={sex}
              onChange={setSex}
            />
          </>
        )}
        {askWeight && (
          <>
            <p className="font-black">Bodyweight</p>
            <Ruler
              label="Bodyweight"
              value={shown ?? (imperial ? 154 : 70)}
              onChange={setShown}
              min={imperial ? 66 : 30}
              max={imperial ? 550 : 250}
              step={imperial ? 1 : 0.5}
              unit={fmt.unit}
            />
          </>
        )}
      </Sheet>
    </>
  );
}
