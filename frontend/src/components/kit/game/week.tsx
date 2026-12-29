'use client';
/**
 * Seven circles for one week of the streak.
 *
 * Load-bearing: every state differs by what is inside (tick, snowflake, dash,
 * border), not only by colour, and each circle says its day and state.
 */
import { cn } from '@/lib/utils';
import { Icon } from '../base/icon';
import { PopOn } from './anim';

type Day = 'done' | 'rest' | 'missed' | 'frozen' | 'none';

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SAYS: Record<Day, string> = { done: 'done', rest: 'rest day', missed: 'missed', frozen: 'frozen', none: 'to come' };
const PAINT: Record<Day, string> = {
  done: 'bg-fire text-ink',
  frozen: 'bg-[#96E3FA] text-ink',
  rest: 'bg-raise text-mute',
  missed: 'border-line',
  none: 'bg-raise',
};

const snowflake = (
  <svg width="62%" height="62%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
  </svg>
);

/** `days` in order from the week's first day; `today` is its index. */
export function Week({ days, today, first = 'monday' }: { days: Day[]; today?: number; first?: 'monday' | 'sunday' }) {
  const start = first === 'sunday' ? 0 : 1;
  return (
    <div className="kg-own w-full">
      <ul className="kg-week mx-auto grid w-full max-w-[328px] grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => {
          const state: Day = days[i] ?? 'none';
          const day = NAMES[(start + i) % 7];
          return (
            <li key={i} className="flex min-w-0 flex-col items-center gap-1.5">
              <span className="t-s font-bold text-mute" aria-hidden>{day[0]}</span>
              <PopOn k={state} on={state === 'done' || state === 'frozen'} className="block aspect-square w-full max-w-10">
                <span
                  role="img"
                  aria-label={`${day}, ${SAYS[state]}${i === today ? ', today' : ''}`}
                  className={cn(
                    'flex h-full w-full items-center justify-center rounded-full border-[3px] border-transparent',
                    PAINT[state],
                    i === today && 'border-fg',
                  )}
                >
                  {state === 'done' && <span className="flex w-1/2 [&>svg]:h-auto [&>svg]:w-full"><Icon name="check" size={20} /></span>}
                  {state === 'frozen' && snowflake}
                  {state === 'rest' && <span className="flex w-1/2 [&>svg]:h-auto [&>svg]:w-full"><Icon name="minus" size={20} /></span>}
                </span>
              </PopOn>
            </li>
        );
      })}
    </ul>
    </div>
  );
}
