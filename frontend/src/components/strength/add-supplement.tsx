'use client';
/**
 * A supplement to track, or one being changed. No advice about amounts, ever.
 */
import { useEffect, useState } from 'react';
import { ask, Button, ChipRow, parseNum, Sheet, SwitchRow, TextField, toast } from '@/components/kit';
import { supplementsApi, type Plan } from '@/lib/api/supplements';
import { sayNo } from '@/lib/api/people';

const UNITS = ['mg', 'g', 'mcg', 'IU', 'ml', 'capsule', 'scoop'];
const WHEN = [{ value: 'daily', label: 'Every day' }, { value: 'training', label: 'Training days' }];

const start = (plan?: Plan) => ({
  name: plan?.name ?? '',
  amount: plan ? String(plan.amount) : '',
  unit: plan?.unit ?? 'mg',
  when: plan?.schedule.when ?? ('daily' as 'daily' | 'training'),
  remindAt: plan?.schedule.remindAt ?? null,
});

export function AddSupplement({
  open, onClose, plan, taken = [], onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** Given when changing one. */
  plan?: Plan;
  /** The others already tracked, so a name is not added twice. */
  taken?: Plan[];
  onSaved?: () => void;
}) {
  const [form, setForm] = useState(() => start(plan));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});

  useEffect(() => {
    if (!open) return;
    setForm(start(plan));
    setDirty(false);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a refetch must not wipe typing
  }, [open, plan?.id]);

  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
    setErrors({});
  };

  const save = async () => {
    const name = form.name.trim();
    const amount = parseNum(form.amount);
    if (!name) return setErrors({ name: 'It needs a name.' });
    if (!plan && name.toLowerCase() === 'creatine') return setErrors({ name: 'Creatine has its own card.' });
    if (taken.some((t) => t.id !== plan?.id && t.name.toLowerCase() === name.toLowerCase()))
      return setErrors({ name: 'You already track that.' });
    if (amount === null || !(amount > 0 && amount <= 100_000)) return setErrors({ amount: 'A number above 0.' });
    const schedule = { when: form.when, remindAt: form.remindAt };
    setBusy(true);
    try {
      if (plan) {
        await supplementsApi.update(plan.id, { name, unit: form.unit, defaultDose: amount });
        await supplementsApi.setSchedule(plan.id, schedule);
      } else {
        await supplementsApi.addPlan({ name, unit: form.unit, amount, schedule });
      }
      onClose();
      onSaved?.();
    } catch (e) {
      toast(sayNo(e, 'Couldn’t save. Try again.'), { bad: true });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!plan) return;
    const answer = await ask({
      title: `Remove ${plan.name}?`,
      body: 'Its history goes too.',
      yes: 'Remove it',
      no: 'Keep it',
      danger: true,
    });
    if (answer !== 'yes') return;
    try {
      await supplementsApi.remove(plan.id);
      onClose();
      onSaved?.();
    } catch (e) {
      toast(sayNo(e, 'Couldn’t remove it. Try again.'), { bad: true });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={plan ? plan.name : 'Add supplement'}
      dirty={dirty}
      tall
      foot={<Button onPress={save} busy={busy}>Save</Button>}
    >
      <div className="flex flex-col gap-4">
        <TextField label="Name" value={form.name} onChange={(name) => set({ name })} max={40} error={errors.name} />
        <TextField label="Amount" type="decimal" value={form.amount} onChange={(amount) => set({ amount })} error={errors.amount} />
        <ChipRow
          label="Unit"
          // A unit it already has that is not in the list stays choosable.
          items={(UNITS.includes(form.unit) ? UNITS : [...UNITS, form.unit]).map((u) => ({ value: u, label: u }))}
          value={form.unit}
          onChange={(unit) => set({ unit })}
          wrap
        />
        <p className="font-black">When?</p>
        <ChipRow label="When" items={WHEN} value={form.when} onChange={(when) => set({ when: when as 'daily' | 'training' })} wrap />
        <SwitchRow title="Remind me" lead="bell" on={form.remindAt !== null} onChange={(on) => set({ remindAt: on ? '21:00' : null })} />
        {form.remindAt !== null && (
          <TextField label="Time" type="time" value={form.remindAt} onChange={(remindAt) => set({ remindAt })} />
        )}
        {plan && <Button kind="line" onPress={remove}>{`Remove ${plan.name}`}</Button>}
      </div>
    </Sheet>
  );
}
