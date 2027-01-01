'use client';
/** The last 20 checks on this phone. */
import { useEffect, useState } from 'react';
import { BackBar, Button, Card, EmptyState, ListRow, RankPlate, Screen, ask, day, useFormat } from '@/components/kit';
import { clearChecks, readChecks, type Check } from '@/components/strength/calc-store';
import { rankLabel, shownRank } from '@/lib/ranks';

export default function CalculatorHistoryPage() {
  const fmt = useFormat();
  const [checks, setChecks] = useState<Check[] | null>(null);
  useEffect(() => setChecks(readChecks()), []);

  const clear = async () => {
    const answer = await ask({ title: `Clear all ${checks!.length}?`, body: 'Saved ranks stay.', yes: 'Clear them', no: 'Keep them', danger: true });
    if (answer !== 'yes') return;
    clearChecks();
    setChecks([]);
  };

  return (
    <Screen
      title="Past checks"
      top={<BackBar title="Past checks" parent="/ranks/calculator" />}
      foot={checks?.length ? <Button kind="line" onPress={clear}>Clear past checks</Button> : undefined}
    >
      {checks?.length === 0 && (
        <EmptyState pose="idle" title="No checks yet." body="Your last 20 stay here, on this phone.">
          <Button href="/ranks/calculator">Rank a lift</Button>
        </EmptyState>
      )}
      {!!checks?.length && (
        <Card divided>
          {checks.map((c) => (
            <ListRow
              key={c.at}
              lead={<RankPlate rank={shownRank(c.rank)} size={48} />}
              title={c.name}
              sub={`${fmt.set(c.weightKg, c.reps)}, ${day(new Date(c.at))}${c.saved ? ', saved' : ''}`}
              end={<span className="t-s font-black">{rankLabel(c.rank)}</span>}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
