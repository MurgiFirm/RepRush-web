'use client';
/**
 * The dashed box that takes a file, by tap or by drop.
 *
 * Load-bearing: a real file input lies over it, so keyboard and screen reader
 * need nothing extra. Its value is cleared after each pick, or choosing the same
 * file again would say nothing.
 */
import { useId, useState, type DragEvent } from 'react';
import { cn } from '@/lib/utils';
import type { IconName } from '../types';
import { Icon } from '../base/icon';
import { feel } from '../base/feel';
import { toast } from '../shell/toast';
import { accepts } from './text';

export function FileBox({
  icon, title, sub, accept, onFile, size = 'wide',
}: {
  icon: IconName;
  title: string;
  sub?: string;
  accept: string;
  onFile: (f: File) => void;
  size?: 'square' | 'wide';
}) {
  const id = useId();
  const [name, setName] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const small = size === 'square';

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!accepts(file, accept)) {
      feel('no');
      toast("That kind of file won't work here. Choose another.", { bad: true });
      return;
    }
    setName(file.name);
    onFile(file);
  };

  const drag = (e: DragEvent, on: boolean) => {
    e.preventDefault();
    setOver(on);
  };

  return (
    <label
      onDragOver={(e) => drag(e, true)}
      onDragLeave={(e) => drag(e, false)}
      onDrop={(e) => {
        drag(e, false);
        take(e.dataTransfer.files[0]);
      }}
      className={cn(
        'kc-file kc-scale relative flex cursor-pointer select-none flex-col items-center justify-center rounded-card border-2 border-dashed border-mute text-center [overflow-wrap:anywhere]',
        small ? 'min-h-28 w-28 max-w-full gap-2 p-2' : 'min-h-[12.5rem] w-full gap-3 p-4',
        over && 'bg-raise',
      )}
    >
      <Icon name={icon} size={small ? 28 : 44} />
      <span key={name} id={`${id}-title`} className={cn('kc-in max-w-full', small ? 't-xs font-bold' : 'font-black')}>
        {name ?? title}
      </span>
      {(name || sub) && (
        <span id={`${id}-sub`} className={cn('text-mute', small ? 't-xs' : 't-s')}>
          {name ? 'Choose another' : sub}
        </span>
      )}
      <input
        type="file"
        accept={accept}
        aria-labelledby={`${id}-title`}
        aria-describedby={name || sub ? `${id}-sub` : undefined}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
