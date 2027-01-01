'use client';
/** "How ranks work", opened from the question mark on a top bar. */
import { Button, Card, RankPlate, Say, Sheet } from '@/components/kit';
import { TIERS } from '@/lib/ranks';

const FOUR = [
  ['We compare you fairly', 'Your best set against your bodyweight, sex and age.'],
  ['Every lift gets a rank', 'Three divisions a tier. I is the start, III is the top.'],
  ['Lifts make muscles, muscles make you', 'Your Bodyrank is all of them together.'],
  ['Ranks fade', 'Skip a muscle for 30 days and it starts to slip.'],
];

export default function RankHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How ranks work" foot={<Button onPress={onClose}>Makes sense</Button>}>
      <Say pose="clipboard">Four things. Then you can argue with your friends.</Say>
      <ol className="flex flex-col gap-3">
        {FOUR.map(([title, body], i) => (
          <li key={title}>
            <Card>
              <div className="flex gap-3">
                <span aria-hidden className="t-d1 w-8 shrink-0 text-rush-text">{i + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-black">{title}</span>
                  <span className="t-s text-mute">{body}</span>
                </span>
              </div>
            </Card>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-between gap-1">
        {TIERS.filter((t) => t !== 'unranked').map((tier) => (
          <RankPlate key={tier} rank={{ tier, division: 1 }} size={36} />
        ))}
      </div>
    </Sheet>
  );
}
