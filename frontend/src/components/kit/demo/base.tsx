'use client';
/**
 * The kit page's base section: colours, type, icons, logo and Rep, for checking
 * by eye against docs/brand-anime/round-3/preview, and the base self-checks.
 */
import { useEffect, useState } from 'react';
import { __selfcheck as skinsCheck } from '@/lib/skins';
import { Button } from '../controls/button';
import { __selfcheck as avatarCheck } from '../game/avatar';
import { ICONS } from '../base/icon-paths';
import { GLYPHS } from '../base/glyph-paths';
import { Glyph, Icon } from '../base/icon';
import { Logo, Wordmark } from '../base/logo';
import { Rep, RepLifting, SIZES } from '../base/rep';
import { Bubble, Flame, Money, Say, Spark } from '../base/small-art';
import type { IconName, Pose } from '../types';
import { Part } from './part';

const COLOURS = [
  'page', 'surface', 'raise', 'line', 'fg', 'mute', 'rush', 'rush-text', 'rush-edge', 'ink', 'chalk',
  'chalk-edge', 'done', 'done-bg', 'done-text', 'bubble', 'bubble-text', 'fire', 'fire-bg',
];
const TYPE = ['t-d0', 't-d1', 't-d2', 't-d3', 't-d4', 't-body', 't-s', 't-xs'];
const POSES = (Object.keys(SIZES) as string[]).filter((p) => !/^(av|lift)-/.test(p)) as Pose[];

export function DemoBase() {
  const [checks, setChecks] = useState('');
  // After mount: one check reads the browser.
  useEffect(() => {
    try {
      setChecks([skinsCheck(), avatarCheck()].join(', '));
    } catch (e) {
      setChecks(`FAILED: ${(e as Error).message}`);
    }
  }, []);

  return (
    <>
      <p className="t-s text-mute">{checks}</p>

      <Part title="Colour">
        <div className="grid grid-cols-4 gap-2">
          {COLOURS.map((c) => (
            <div key={c} className="min-w-0">
              <div className="h-10 rounded-small border-2 border-line" style={{ background: `rgb(var(--k-${c}))` }} />
              <div className="t-xs truncate text-mute">{c}</div>
            </div>
          ))}
        </div>
      </Part>

      <Part title="Type">
        {TYPE.map((t) => (
          <p key={t} className={t}>{t} Squat 110 × 3</p>
        ))}
        <p className="t-body font-bold">Bold 0123456789</p>
        <p className="t-body font-black">Black 0123456789</p>
        <p className="t-body">বাংলা and العربية fall back</p>
      </Part>

      <Part title="Icons">
        <div className="flex flex-wrap gap-3">
          {(Object.keys(ICONS) as IconName[]).map((n) => (
            <span key={n} title={n}><Icon name={n} /></span>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.keys(GLYPHS).map((n) => (
            <span key={n} title={n}><Glyph name={n} size={32} /></span>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <Flame /> <Flame size={16} /> <Spark /> <Money amount={3968} />
        </div>
      </Part>

      <Part title="Logo">
        <Wordmark height={44} />
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex h-24 w-24 items-center justify-center rounded-hero bg-rush">
            <Logo size={68} on="red" />
          </div>
          {[64, 48, 32, 16].map((s) => (
            <div key={s} className="flex flex-col items-center gap-2">
              <Logo size={s} />
              <span className="t-xs text-mute">{s}px</span>
            </div>
          ))}
        </div>
        <div className="rounded-hero bg-rush p-4"><Wordmark height={36} on="red" /></div>
      </Part>

      <Part title="Rep">
        <div className="flex flex-wrap items-end gap-3">
          {POSES.map((p) => (
            <figure key={p} className="flex flex-col items-center">
              <Rep pose={p} height={p.startsWith('face-') ? 80 : 120} />
              <figcaption className="t-xs text-mute">{p}</figcaption>
            </figure>
          ))}
        </div>
      </Part>

      <Part title="Speech">
        <Say pose="face-smirk" height={80}>You’ve got one more in you.</Say>
        <Say pose="point">Start here. It’s the squat rack.</Say>
        <div className="flex"><Bubble side="right">Tail on the right.</Bubble></div>
        <div className="flex"><Bubble side="none">No tail.</Bubble></div>
      </Part>

      <Part title="Buttons, first version">
        <div id="demo-buttons" className="flex flex-col gap-3">
          <Button>Main action</Button>
          <Button kind="chalk">Chalk action</Button>
          <Button kind="line">Line action</Button>
          <Button disabled>Switched off</Button>
          <div className="flex gap-2">
            <Button kind="line" grow>Add a warm-up set before the first working set</Button>
            <Button kind="line" grow>Skip</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small">Small</Button>
            <Button size="small" kind="chalk">Small chalk</Button>
            <Button size="small" kind="line">Small line</Button>
          </div>
        </div>
      </Part>

      <Part title="Lift loop">
        <div className="flex justify-center rounded-card bg-rush py-4">
          <RepLifting height={240} />
        </div>
      </Part>
    </>
  );
}
