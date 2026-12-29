'use client';
/**
 * The one way a workout starts, for the builder, the chooser, a routine's page
 * and Home. Asks first when one is still open, so there are never two.
 */
import { useCallback, useRef } from 'react';
import { ask, day, useGo } from '@/components/kit';
import { flushOutbox, queueBinSession, queueStartSession } from '@/lib/offline';
import { clearDraft } from '@/lib/workout/draft';
import { findUnfinished, openUnfinished } from '@/lib/workout/start';
import type { LivePlan } from '@/lib/workout/types';
import { toast } from '@/components/kit/shell/toast';

const at = (iso: string) => `${day(iso)} ${new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
const sets = (n: number) => (n === 0 ? 'no sets yet' : n === 1 ? '1 set' : `${n} sets`);

export function useStartWorkout(): (w: { title: string; plan: LivePlan; routineId?: number }) => Promise<void> {
  const go = useGo();
  const busy = useRef(false);
  return useCallback(async ({ title, plan, routineId }) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const open = await findUnfinished();
      if (open) {
        const name = open.title.toLowerCase();
        const answer = await ask({
          pose: 'face-shock', title: 'You’re mid-workout.',
          body: `${open.title}, ${sets(open.sets)}, started ${at(open.startedAt)}.`,
          yes: 'Get back to it', third: 'Bin it and start new', no: 'Not now',
        });
        if (answer === 'yes') {
          try {
            go(`/workout/session/${await openUnfinished(open.id)}`);
          } catch {
            toast('Couldn’t open it. Check your signal and try again.', { bad: true });
          }
          return;
        }
        if (answer !== 'third') return;
        const sure = await ask({
          title: `Bin ${name}?`,
          body: open.sets === 0 ? 'Nothing is logged in it yet.' : open.sets === 1 ? 'Its 1 set goes for good.' : `Its ${open.sets} sets go for good.`,
          yes: 'Bin it', no: 'Keep it', danger: true,
        });
        if (sure !== 'yes') return;
        queueBinSession(open.id);
      }
      const temp = queueStartSession(title, undefined, plan, routineId);
      void flushOutbox();
      clearDraft();
      go(`/workout/session/${temp}`);
    } finally {
      busy.current = false;
    }
  }, [go]);
}
