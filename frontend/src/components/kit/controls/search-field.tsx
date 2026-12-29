'use client';
/**
 * The search box. It waits for typing to stop, and shows recent searches when
 * focused and empty.
 *
 * Load-bearing: the same words are never sent twice in a row, and only settled
 * ones (Enter, or leaving the box) are remembered, not every half-typed word.
 */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../base/icon';
import { Chip } from './chips';
import { addRecent, readRecent } from './recent';

const WAIT_MS = 300;

export function SearchField({
  label, onSearch, recent, initial = '',
}: {
  label: string;
  onSearch: (q: string) => void;
  /** The key the last five searches are kept under; none are without it. */
  recent?: string;
  initial?: string;
}) {
  const [words, setWords] = useState(initial);
  const [focused, setFocused] = useState(false);
  const [past, setPast] = useState<string[]>([]);
  const field = useRef<HTMLInputElement>(null);
  const sent = useRef(initial.trim());
  const timer = useRef(0);
  const search = useRef(onSearch);
  search.current = onSearch;

  useEffect(() => {
    if (recent) setPast(readRecent(recent));
  }, [recent]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const send = (s: string) => {
    window.clearTimeout(timer.current);
    const q = s.trim();
    if (q === sent.current) return;
    sent.current = q;
    search.current(q);
  };

  const type = (s: string) => {
    setWords(s);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => send(s), WAIT_MS);
  };

  const keep = (s: string) => {
    if (recent && s.trim()) setPast(addRecent(recent, s.trim()));
  };

  return (
    <div
      className="flex min-w-0 flex-col gap-3"
      onFocus={() => setFocused(true)}
      // Still inside (the clear button, a recent chip) is still focused.
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setFocused(false);
        keep(words);
      }}
    >
      <div
        className="kc-search flex min-h-[3.25rem] items-center gap-3 rounded-btn border-2 border-line bg-surface pl-4 pr-1.5 focus-within:border-rush"
        onClick={() => field.current?.focus()}
      >
        <span className="flex text-mute"><Icon name="search" size={22} /></span>
        <input
          ref={field}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label={label}
          placeholder={label}
          value={words}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            send(words);
            keep(words);
          }}
          className="kc-input min-w-0 flex-1 self-stretch text-ellipsis bg-transparent text-base font-bold text-fg outline-none placeholder:font-medium placeholder:text-mute"
        />
        {words && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setWords('');
              send('');
              field.current?.focus();
            }}
            className="kc-scale kc-in flex h-11 w-11 shrink-0 items-center justify-center rounded-icon text-mute"
          >
            <Icon name="close" size={20} />
          </button>
        )}
      </div>
      {focused && !words && past.length > 0 && (
        <div
          role="group"
          aria-label="Recent searches"
          className="kc-in flex flex-wrap gap-2"
          // Or the box loses focus, and the chips with it, before the tap lands.
          onPointerDown={(e) => e.preventDefault()}
        >
          {past.map((w) => (
            <Chip
              key={w}
              onPress={() => {
                setWords(w);
                send(w);
                keep(w);
                field.current?.focus();
              }}
            >
              {w}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
