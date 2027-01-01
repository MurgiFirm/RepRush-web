'use client';
/** Picking a rest. The small version until the live workout brings its own. */
import { ChipRow, Sheet, clock } from '@/components/kit';

export const REST_CHOICES = [60, 90, 120, 180];
export const restLabel = (sec: number) => (sec % 60 ? clock(sec) : `${sec / 60} min`);

export default function RestChoice({ open, onClose, value, onPick }: {
  open: boolean;
  onClose: () => void;
  value: number;
  onPick: (sec: number) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Rest between sets">
      <ChipRow
        label="Rest between sets"
        wrap
        items={REST_CHOICES.map((s) => ({ value: s, label: clock(s) }))}
        value={value}
        onChange={(s) => { onPick(s); onClose(); }}
      />
    </Sheet>
  );
}
