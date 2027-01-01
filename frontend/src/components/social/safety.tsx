'use client';
/**
 * Report and block. Both are launch features, so both take three taps at most
 * and the other person is never told.
 */
import { useState } from 'react';
import { peopleApi, type ReportKind, type ReportReason } from '@/lib/api/people';
import { Button, OptionList, Rep, Sheet, TextField, ask, toast, useLoad, useOnline, Loaded, Card } from '@/components/kit';

export type Target = { kind: ReportKind; id: number; name?: string };

export function ReportSheet({ target, onClose, onSent }: { target: Target | null; onClose: () => void; onSent: (t: Target) => void }) {
  // Kept after closing, so the sheet slides away with its words still on it.
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  if (!last) return null;
  return <Form key={`${last.kind}-${last.id}`} target={last} open={!!target} onClose={onClose} onSent={onSent} />;
}

function Form({ target, open, onClose, onSent }: { target: Target; open: boolean; onClose: () => void; onSent: (t: Target) => void }) {
  const title = target.kind === 'person' ? `Report ${target.name}` : `Report this ${target.kind}`;
  const reasons = useLoad(`social/report-reasons/${target.kind}`, () => peopleApi.reasons(target.kind));
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const { online } = useOnline();

  const send = async () => {
    if (!reason) return;
    setState('busy');
    try {
      await peopleApi.report({ kind: target.kind, id: target.id, reason, note: note.trim() || undefined });
      setState('sent');
    } catch {
      setState('idle');
      toast('That didn’t send. Your choice is still here.', { bad: true });
    }
  };
  // Once it is sent, any way out of the sheet counts: the thing is gone.
  const close = () => {
    onClose();
    if (state === 'sent') onSent(target);
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      foot={
        state === 'sent' ? (
          <Button onPress={close}>Done</Button>
        ) : (
          <Button disabled={!reason || !online} why={online ? undefined : 'This needs a signal.'} busy={state === 'busy'} onPress={send}>
            Send
          </Button>
        )
      }
    >
      {state === 'sent' ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <Rep pose="clipboard" height={150} />
          <p className="t-d2">Got it. We’ll take a look.</p>
          <p className="text-mute">You won’t see it again.</p>
        </div>
      ) : (
        <Loaded from={reasons} what="the reasons" bones={<Card><span className="h-40" /></Card>}>
          {(list) => (
            <>
              <p className="t-s text-mute">
                They won’t know it was you.{target.kind === 'person' && ' This blocks them too.'}
              </p>
              <OptionList
                label="Reason"
                value={reason}
                onChange={(v) => setReason(v as ReportReason)}
                options={list.map((r) => ({ value: r.id, title: r.label }))}
              />
              {reason && <TextField label="Anything to add?" value={note} onChange={setNote} max={500} lines={3} />}
            </>
          )}
        </Loaded>
      )}
    </Sheet>
  );
}

/** Asks, blocks, says so. True once they are blocked. */
export async function askBlock(person: { id: number; name: string }): Promise<boolean> {
  const answer = await ask({
    pose: 'face-grit',
    title: `Block ${person.name}?`,
    body: 'You won’t see each other anywhere in RepRush, and you stop being friends. They aren’t told.',
    yes: `Block ${person.name}`,
    no: 'Never mind',
    danger: true,
  });
  if (answer !== 'yes') return false;
  try {
    await peopleApi.block(person.id);
  } catch {
    toast(navigator.onLine ? 'That didn’t go through. Try again.' : 'This needs a signal.', { bad: true });
    return false;
  }
  toast(`${person.name} is blocked.`);
  return true;
}
