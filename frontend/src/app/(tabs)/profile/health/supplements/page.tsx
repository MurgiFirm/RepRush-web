'use client';
/**
 * What you take: creatine with its streak, the rest as one switch each.
 *
 * Why creatine's days are worked out here: the server groups them by UTC day,
 * which east of Greenwich puts a morning dose on yesterday.
 * Load-bearing: a switch waits for the server before it settles, so two quick
 * taps end where it shows.
 */
import { useEffect, useState } from 'react';
import {
  BackBar, Bone, Button, Card, ErrorState, ListRow, Screen, SectionHead, Sheet, Stepper,
  Switch, SwitchRow, TextField, toast, useLoad, Week,
} from '@/components/kit';
import { AddSupplement } from '@/components/strength/add-supplement';
import { readMine, writeMine } from '@/lib/account';
import { creatineApi, supplementsApi } from '@/lib/api';
import { sayNo } from '@/lib/api/people';
import type { Plan } from '@/lib/api/supplements';
import { daysInARow, rowWords } from '@/lib/health';
import { localDay } from '@/lib/local-day';
import { usePrefs } from '@/lib/prefs';
import { weekOf } from '@/lib/profile-cards';

const AMOUNT = 'reprush_creatine_g';
type Dose = { id: number; amountGrams: number; loggedAt: string };

/** A failed switch throws the words the switch then shows. */
const needSignal = async (send: () => Promise<unknown>) => {
  try {
    await send();
  } catch (e) {
    throw new Error(navigator.onLine ? sayNo(e, 'Couldn’t save that. Try again.') : 'This needs a signal.');
  }
};

function Creatine() {
  const history = useLoad<{ logs: Dose[] }>('creatine/history', () => creatineApi.getHistory(60));
  const { prefs } = usePrefs();
  const [chosen, setChosen] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  useEffect(() => setChosen(readMine<number | null>(AMOUNT, null)), []);

  if (!history.data)
    return history.error ? <ErrorState what="your creatine" onRetry={() => void history.reload()} /> : <Bone h={200} />;

  const today = localDay();
  const logs = [...history.data.logs].sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt));
  const dayOf = (l: Dose) => localDay(new Date(l.loggedAt));
  const days = new Set(logs.map(dayOf));
  const todays = logs.filter((l) => dayOf(l) === today);
  const amount = chosen ?? logs[0]?.amountGrams ?? 5;
  const at = todays[0] && new Date(todays[0].loggedAt);
  const week = weekOf(today, Array.from(days), prefs.weekStart);

  const toggle = async (on: boolean) => {
    await needSignal(() => (on ? creatineApi.logDose(amount) : Promise.all(todays.map((l) => creatineApi.deleteLog(l.id)))));
    await history.reload();
  };

  return (
    <Card>
      <SectionHead title="Creatine" end={rowWords(daysInARow(days, today))} />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPicking(true)}
          aria-label={`Change the amount, ${amount} g`}
          className="k-press flex min-h-11 min-w-0 flex-1 flex-col items-start rounded-small text-left"
        >
          <span className="t-d2 tabular-nums">{`${amount} g`}</span>
          <span className="t-s text-mute">
            {at ? `Taken at ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}` : 'Not yet today'}
          </span>
        </button>
        <Switch label="Creatine taken today" on={todays.length > 0} onChange={toggle} />
      </div>
      <Week days={week.days} today={week.today} first={prefs.weekStart} />
      <Sheet open={picking} onClose={() => setPicking(false)} title="Creatine, a dose">
        <Stepper
          label="Grams"
          unit="g"
          min={1}
          max={20}
          step={0.5}
          value={amount}
          onChange={(n) => {
            setChosen(n);
            writeMine(AMOUNT, n);
          }}
        />
      </Sheet>
    </Card>
  );
}

function Reminder() {
  const reminder = useLoad<{ remindAt: string | null }>('creatine/reminder', () => creatineApi.reminder());
  const [allowed, setAllowed] = useState(true);
  useEffect(() => setAllowed(typeof Notification !== 'undefined' && Notification.permission === 'granted'), []);
  if (!reminder.data) return null;
  const { remindAt } = reminder.data;

  const set = async (next: string | null) => {
    await needSignal(() => creatineApi.setReminder(next));
    await reminder.reload();
  };

  return (
    <Card>
      <SwitchRow
        title="Remind me"
        lead="bell"
        sub={!allowed && remindAt ? 'Turn on notifications first' : `Every day at ${remindAt ?? '8:00'}`}
        on={remindAt !== null}
        onChange={(on) => set(on ? '08:00' : null)}
      />
      {remindAt !== null && (
        <TextField
          label="Time"
          type="time"
          value={remindAt}
          onChange={(v) => {
            if (v) void set(v).catch((e: Error) => toast(e.message, { bad: true }));
          }}
        />
      )}
      {remindAt !== null && !allowed && <Button kind="line" href="/profile/settings">Turn on notifications</Button>}
    </Card>
  );
}

export default function SupplementsPage() {
  const plans = useLoad<Plan[]>('supplements/today', () => supplementsApi.plans());
  /** `null` closed, `'new'`, or the one being changed. */
  const [sheet, setSheet] = useState<Plan | 'new' | null>(null);
  const changing = sheet && sheet !== 'new' ? sheet : undefined;

  const toggle = (plan: Plan) => async (on: boolean) => {
    await needSignal(() =>
      on ? supplementsApi.logDose(plan.id, plan.amount) : Promise.all(plan.logIds.map((id) => supplementsApi.deleteLog(id))),
    );
    await plans.reload();
  };

  return (
    <Screen
      title="Supplements"
      top={<BackBar title="Supplements" parent="/profile/health" />}
      foot={<Button kind="line" onPress={() => setSheet('new')}>Add a supplement</Button>}
    >
      <Creatine />

      {!plans.data ? (
        plans.error ? <ErrorState what="your supplements" onRetry={() => void plans.reload()} /> : <Bone h={180} />
      ) : plans.data.length > 0 && (
        <Card divided>
          {plans.data.map((p) => (
            <ListRow
              key={p.id}
              title={p.name}
              sub={`${p.amount.toLocaleString('en-US')} ${p.unit}, ${p.schedule.when === 'training' ? 'training days' : 'every day'}`}
              lead="bag"
              onPress={() => setSheet(p)}
              // The amount too: someone may also keep a supplement of their own called Creatine.
              end={<Switch label={`${p.name}, ${p.amount} ${p.unit}, taken today`} on={p.takenToday > 0} onChange={toggle(p)} />}
            />
          ))}
        </Card>
      )}

      <Reminder />

      <AddSupplement
        open={sheet !== null}
        plan={changing}
        taken={plans.data}
        onClose={() => setSheet(null)}
        onSaved={() => void plans.reload()}
      />
    </Screen>
  );
}
