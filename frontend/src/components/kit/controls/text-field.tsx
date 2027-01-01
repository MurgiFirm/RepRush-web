'use client';
/**
 * A labelled text field, with one line under it for hint, error, status or count.
 *
 * Load-bearing: the line keeps its height once a field can have a message, so
 * nothing jumps when one arrives. 16 px text, or iPhones zoom on focus. `max`
 * counts letters as people see them and never clips while a word is still being
 * composed (Bangla and other input methods).
 */
import {
  useId, useRef, useState,
  type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent,
} from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '../base/icon';
import { clip, letters } from './text';

type Type = 'text' | 'email' | 'password' | 'number' | 'decimal' | 'date' | 'time';

/** What each type asks of the phone's keyboard. Numbers stay text: no spinners, commas allowed. */
const KEYS: Record<Type, InputHTMLAttributes<HTMLInputElement>> = {
  text: { type: 'text' },
  email: { type: 'email', inputMode: 'email', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false },
  password: { type: 'password', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false },
  number: { type: 'text', inputMode: 'numeric' },
  decimal: { type: 'text', inputMode: 'decimal' },
  date: { type: 'date' },
  time: { type: 'time' },
};

export type TextFieldProps = {
  label: string;
  value: string;
  onChange: (s: string) => void;
  type?: Type;
  placeholder?: string;
  hint?: string;
  error?: string;
  /** Runs on leaving the field, and while typing once it has failed. */
  check?: (s: string) => string | null;
  status?: 'checking' | 'good';
  max?: number;
  /** Above 1 makes a text area. */
  lines?: number;
  autoComplete?: string;
  autoFocus?: boolean;
  onSubmit?: () => void;
  /** The label is only read out: the placeholder says what the field is for. */
  hideLabel?: boolean;
};

export function TextField(props: TextFieldProps) {
  const {
    label, value, onChange, type = 'text', placeholder, hint, error, check, status, max,
    lines = 1, autoComplete, autoFocus, onSubmit,
  } = props;
  const id = useId();
  const note = `${id}-note`;
  const [found, setFound] = useState<string | null>(null);
  const failed = useRef(false);
  const composing = useRef<string | null>(null);
  const [show, setShow] = useState(false);

  const wrong = error || found;
  const left = max === undefined ? null : max - letters(value).length;
  const count = left !== null && left <= Math.ceil(max! * 0.2) ? `${Math.max(0, left)} left` : null;
  // Naming a message prop, even as undefined, is what reserves the line.
  const line = 'error' in props || 'status' in props || hint !== undefined || !!check || max !== undefined;

  const verify = (s: string) => {
    const message = check ? check(s) : null;
    if (message) failed.current = true;
    setFound(message);
  };

  const set = (s: string) => {
    onChange(s);
    if (failed.current) verify(s);
  };

  const hold = (el: HTMLInputElement | HTMLTextAreaElement, before: string) => {
    if (max === undefined) return set(el.value);
    const { text, caret } = clip(before, el.value, max);
    if (caret !== null) {
      el.value = text;
      // Email fields have no caret to set, and throw if asked.
      if (el.selectionStart !== null) el.setSelectionRange(caret, caret);
    }
    set(text);
  };

  const shared = {
    id,
    value,
    placeholder,
    autoComplete,
    autoFocus,
    'aria-invalid': wrong ? true : undefined,
    'aria-describedby': line ? note : undefined,
    onChange: (e: ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => {
      if (composing.current !== null) set(e.target.value);
      else hold(e.target, value);
    },
    onCompositionStart: () => { composing.current = value; },
    onCompositionEnd: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => {
      const before = composing.current ?? value;
      composing.current = null;
      hold(e.currentTarget, before);
    },
    onBlur: () => verify(value),
    className: cn(
      'kc-input w-full min-w-0 rounded-btn border-2 bg-surface px-4 text-base font-bold text-fg outline-none placeholder:font-medium placeholder:text-mute focus:border-rush',
      wrong ? 'border-rush' : 'border-line',
      type === 'password' && 'pr-14',
    ),
  };

  const enter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    verify(value);
    if (!onSubmit) return;
    e.preventDefault();
    onSubmit();
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={cn('t-s font-black [overflow-wrap:anywhere]', props.hideLabel && 'sr-only')}>{label}</label>
      <div className="relative">
        {lines > 1 ? (
          <textarea {...shared} rows={lines} className={cn(shared.className, 'block resize-none py-3.5')} />
        ) : (
          <input
            {...shared}
            {...KEYS[type]}
            type={type === 'password' && show ? 'text' : KEYS[type].type}
            onKeyDown={enter}
            className={cn(shared.className, 'h-auto min-h-14 py-3')}
          />
        )}
        {type === 'password' && (
          <button
            type="button"
            aria-label="Show password"
            aria-pressed={show}
            onClick={() => setShow(!show)}
            className={cn('kc-scale absolute inset-y-0 right-1.5 my-auto flex h-11 w-11 items-center justify-center rounded-icon', show ? 'text-fg' : 'text-mute')}
          >
            <Icon name="eye" size={22} />
          </button>
        )}
      </div>
      {line && (
        <div id={note} className="t-s -mt-1 flex min-h-[1.4em] items-start gap-3">
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {wrong ? (
              <span key={wrong} role="alert" className="kc-in block text-rush-text">{wrong}</span>
            ) : status === 'checking' ? (
              <span role="status" className="kc-in block text-mute">Checking…</span>
            ) : status === 'good' ? (
              <span role="status" className="kc-in flex items-center gap-1 font-bold text-done-text">
                <Icon name="check" size={16} />
                Free
              </span>
            ) : hint ? (
              <span className="block text-mute">{hint}</span>
            ) : null}
          </span>
          {count && <span className="kc-in shrink-0 whitespace-nowrap text-mute tabular-nums">{count}</span>}
        </div>
      )}
    </div>
  );
}
