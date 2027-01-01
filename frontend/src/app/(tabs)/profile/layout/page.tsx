'use client';
/**
 * Which cards your profile shows, and in what order.
 *
 * Load-bearing: dragging is never the only way. The handle takes the arrow keys,
 * a focused row shows Move up and Move down, and the menu on every row has both.
 * Only the handle drags, so a finger anywhere else still scrolls the page.
 */
import { useEffect, useState, type KeyboardEvent } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  BackBar, Bone, Button, Card, ErrorState, Icon, IconButton, Say, Screen, Sheet, Switch, toast,
  useBack, useLoad, useReducedMotion, useUnsavedGuard,
} from '@/components/kit';
import { meApi, type ProfileCard } from '@/lib/api/me';
import { sayNo } from '@/lib/api/people';

const NAMES: Record<ProfileCard['id'], string> = {
  streak: 'Streak', level: 'Level', last7: 'Last 7 days', medals: 'Medals', totals: 'Totals', routines: 'Routines',
};

type RowProps = {
  card: ProfileCard;
  at: number;
  of: number;
  calm: boolean;
  onMove: (by: -1 | 1) => void;
  onToggle: (on: boolean) => void;
  onMenu: () => void;
};

function Row({ card, at, of, calm, onMove, onToggle, onMenu }: RowProps) {
  const drag = useDragControls();
  const name = NAMES[card.id];
  const place = `${name}, ${at + 1} of ${of}`;
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    onMove(e.key === 'ArrowUp' ? -1 : 1);
    // Moving the row in the page drops the focus; put it back.
    requestAnimationFrame(() => handle.focus());
  };
  return (
    <Reorder.Item
      value={card}
      dragListener={false}
      dragControls={drag}
      // Without springs for less motion: rows simply swap.
      transition={calm ? { duration: 0 } : undefined}
      className="group relative flex min-w-0 flex-wrap items-center gap-x-1 rounded-btn bg-surface py-1"
    >
      <button
        type="button"
        aria-label={`Move ${place}`}
        onKeyDown={keys}
        onPointerDown={(e) => drag.start(e)}
        className="flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-icon text-mute active:cursor-grabbing"
      >
        <Icon name="list" size={22} />
      </button>
      <span className="min-w-0 flex-[1_1_4.5rem] font-black [overflow-wrap:anywhere]">{name}</span>
      <span className="ml-auto flex items-center gap-1">
        <IconButton plain icon="more" label={`More for ${name}`} onPress={onMenu} />
        <Switch label={place} on={card.on} onChange={onToggle} />
      </span>
      {/* For the keyboard: shown only while focus is visible, so a tap never makes the row jump. */}
      <span className="hidden basis-full justify-end gap-2 px-1 pb-1 group-has-[:focus-visible]:flex">
        <Button kind="line" size="small" disabled={at === 0} onPress={() => onMove(-1)}>Move up</Button>
        <Button kind="line" size="small" disabled={at === of - 1} onPress={() => onMove(1)}>Move down</Button>
      </span>
    </Reorder.Item>
  );
}

export default function ProfileLayoutPage() {
  const cards = useLoad('profile/cards', () => meApi.cards());
  const back = useBack('/profile');
  const calm = useReducedMotion();
  const [list, setList] = useState<ProfileCard[] | null>(null);
  const [menu, setMenu] = useState<ProfileCard['id'] | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const dirty = !!list && JSON.stringify(list) !== JSON.stringify(cards.data);

  useEffect(() => {
    if (cards.data) setList((now) => now ?? cards.data!);
  }, [cards.data]);

  useUnsavedGuard(dirty && !done);
  useEffect(() => {
    if (done) back();
  }, [done, back]);

  const move = (id: ProfileCard['id'], by: -1 | 1) =>
    setList((now) => {
      if (!now) return now;
      const i = now.findIndex((c) => c.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= now.length) return now;
      const next = [...now];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const save = async () => {
    if (!list) return;
    setSaving(true);
    try {
      await meApi.saveCards(list);
      await cards.reload();
      toast('Saved');
      setDone(true);
    } catch (e) {
      toast(sayNo(e, 'Couldn’t save. Try again.'), { bad: true });
    } finally {
      setSaving(false);
    }
  };

  const at = list?.findIndex((c) => c.id === menu) ?? -1;

  return (
    <Screen
      title="Layout"
      top={<BackBar title="Layout" parent="/profile" />}
      foot={<Button onPress={save} busy={saving} disabled={!dirty}>Save</Button>}
    >
      <Say pose="face-smirk">Put your best bits at the top.</Say>
      {!list ? (
        cards.error ? <ErrorState what="your layout" onRetry={() => void cards.reload()} /> : <Bone h={340} />
      ) : (
        <Card>
          <Reorder.Group axis="y" values={list} onReorder={setList} className="flex flex-col gap-1">
            {list.map((card, i) => (
              <Row
                key={card.id}
                card={card}
                at={i}
                of={list.length}
                calm={calm}
                onMove={(by) => move(card.id, by)}
                onToggle={(on) => setList((now) => now && now.map((c) => (c.id === card.id ? { ...c, on } : c)))}
                onMenu={() => setMenu(card.id)}
              />
            ))}
          </Reorder.Group>
        </Card>
      )}
      <Sheet open={at >= 0} onClose={() => setMenu(null)} title={menu ? NAMES[menu] : ''}>
        <div className="flex flex-col gap-3">
          <Button kind="line" disabled={at <= 0} onPress={() => { move(menu!, -1); setMenu(null); }}>Move up</Button>
          <Button kind="line" disabled={!list || at >= list.length - 1} onPress={() => { move(menu!, 1); setMenu(null); }}>Move down</Button>
        </div>
      </Sheet>
    </Screen>
  );
}
