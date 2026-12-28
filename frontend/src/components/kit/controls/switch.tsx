'use client';
/**
 * The on/off switch.
 *
 * Why it keeps its own state: it moves the moment it is tapped, before anything
 * is saved. A tap while saving is kept and sent after, so the last one wins; a
 * failed save puts it back and says why.
 * Load-bearing: not locked like a button, or that second tap would be lost.
 */
import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { feel } from '../base/feel';
import { toast } from '../shell/toast';
import { snap } from './snap';

export type SwitchProps = {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void | Promise<unknown>;
  disabled?: boolean;
  why?: string;
};

function useSwitch(on: boolean, onChange: SwitchProps['onChange']) {
  const [wanted, setWanted] = useState<boolean | null>(null);
  const want = useRef(on);
  const saving = useRef(false);
  const shown = wanted ?? on;

  const toggle = async () => {
    const next = saving.current ? !want.current : !on;
    want.current = next;
    setWanted(next);
    if (saving.current) return;
    saving.current = true;
    try {
      let sent: boolean;
      do {
        sent = want.current;
        const result = onChange(sent);
        // Nothing to wait for: let go in the same render the caller updates in.
        if (!result || typeof result.then !== 'function') break;
        await result;
      } while (want.current !== sent);
    } catch (e) {
      toast((e as Error)?.message || "Couldn't save that. Try again.", { bad: true });
    } finally {
      saving.current = false;
      setWanted(null);
    }
  };

  return { shown, toggle };
}

/** The switch itself. `SwitchRow` names it by its title and stretches it over the row. */
export function SwitchControl({
  on, onChange, disabled, why, label, labelledBy, describedBy, className,
}: Omit<SwitchProps, 'label'> & { label?: string; labelledBy?: string; describedBy?: string; className?: string }) {
  const { shown, toggle } = useSwitch(on, onChange);

  const press = () => {
    if (disabled) {
      if (why) {
        feel('no');
        toast(why);
      }
      return;
    }
    feel('tick');
    void toggle();
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled && !why}
      aria-disabled={(disabled && !!why) || undefined}
      onClick={press}
      className={cn('flex shrink-0 select-none items-center rounded-full', className)}
    >
      <span className={cn('relative block h-[32px] w-[52px] overflow-hidden rounded-full bg-raise', disabled && 'opacity-50')}>
        {/* The off border and the on colour cross-fade over the track. */}
        <span className="kc-fade absolute inset-0 rounded-full border-2 border-line" />
        <span className={cn('kc-fade absolute inset-0 rounded-full bg-done', shown ? 'opacity-100' : 'opacity-0')} />
        <motion.span
          initial={false}
          animate={{ x: shown ? 20 : 0 }}
          transition={snap()}
          className="absolute left-[4px] top-[4px] h-[24px] w-[24px] rounded-full bg-chalk"
        />
      </span>
    </button>
  );
}

export function Switch(props: SwitchProps) {
  return <SwitchControl {...props} className="kc-switch relative" />;
}
