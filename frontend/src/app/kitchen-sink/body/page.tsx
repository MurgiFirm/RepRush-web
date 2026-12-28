'use client';
/**
 * Proof sheet for the body map, on its own page so `kitchen-sink/page.tsx` and every page without a
 * body never load the outlines. Dev surface, no login. The dark/white switch is here because the
 * pictures are see-through at the edges, and a white fringe or a dark halo only shows on one of them.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { BodyFit, BodyMap, __selfcheck, type BodyMapProps } from '@/components/kit/body-map';
import { muscleLabel, type MuscleId } from '@/lib/muscles';

const TIERS_SHOWN: BodyMapProps['fills'] = {
  traps: 'unranked',
  forearms: 'bronze',
  lats: 'silver',
  quads: 'gold',
  mid_chest: 'platinum',
  abs: 'diamond',
  glutes: 'champion',
  biceps: 'titan',
  hamstrings: 'olympian',
};

function Shown({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export default function BodyKitchenSink() {
  const [white, setWhite] = useState(false);
  const [picked, setPicked] = useState<MuscleId | null>(null);
  useEffect(__selfcheck, []);

  const tappable = { side: 'both', height: 296, fills: TIERS_SHOWN, picked, onPick: setPicked } as const;

  return (
    <div
      className="kit min-h-screen space-y-8 p-4"
      style={white ? { background: '#fff', color: '#14121a' } : { background: '#16141b', color: '#fff' }}
    >
      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite">{picked ? muscleLabel(picked) : 'Tap a muscle'}</p>
        <button type="button" aria-pressed={white} onClick={() => setWhite(!white)} className="rounded-full border px-4 py-2 text-sm">
          White background
        </button>
      </div>
      <Shown title="Man, nine tiers, tappable">
        <BodyFit {...tappable} figure="man" label="Man: muscle ranks" />
      </Shown>
      <Shown title="Woman, nine tiers, tappable">
        <BodyFit {...tappable} figure="woman" label="Woman: muscle ranks" />
      </Shown>
      <Shown title="Recovery, 230 px">
        <BodyMap
          side="both"
          height={230}
          figure="man"
          fills={{ upper_chest: 'fire', mid_chest: 'fire', lower_chest: 'fire', triceps: 'warm', front_delt: 'warm' }}
          label="Tired: chest. Nearly recovered: triceps, front delts"
        />
      </Shown>
      <Shown title="A workout, front only, 300 px">
        <BodyMap
          side="front"
          height={300}
          figure="man"
          fills={{ quads: 'main', glutes: 'helper', hamstrings: 'light' }}
          label="Muscles worked: quads, helped by glutes and hamstrings"
        />
      </Shown>
      <Shown title="Nothing trained, 116 px">
        <div className="flex justify-around">
          {(['front', 'back', 'front'] as const).map((side, i) => (
            <BodyMap key={i} side={side} height={116} figure={i === 2 ? 'woman' : 'man'} fills={{}} label="No muscles worked yet" />
          ))}
        </div>
      </Shown>
    </div>
  );
}
