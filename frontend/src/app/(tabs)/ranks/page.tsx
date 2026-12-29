'use client';
/**
 * Ranks: You, Body, League, Lifts and Stats.
 *
 * Why the tabs replace the address: Back leaves Ranks instead of walking
 * through every tab that was looked at.
 */
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Bone, Loaded, Screen, SegmentedTabs, TopBar, useGo } from '@/components/kit';
import RankHelp from '@/components/strength/rank-help';
import Body from '@/components/strength/ranks/body';
import Lifts from '@/components/strength/ranks/lifts';
import { useRanks } from '@/components/strength/ranks/use-ranks';
import You from '@/components/strength/ranks/you';
import { rankTab, type RankTab } from '@/lib/rank-screens';
import { AnalysisPanel } from './analysis';
import { LeaguesPanel } from './leagues';
import type { Overview } from './types';

const TABS: { value: RankTab; label: string }[] = [
  { value: 'you', label: 'You' },
  { value: 'body', label: 'Body' },
  { value: 'league', label: 'League' },
  { value: 'lifts', label: 'Lifts' },
  { value: 'stats', label: 'Stats' },
];

function Ranks() {
  const go = useGo();
  const tab = rankTab(useSearchParams().get('tab'));
  const [help, setHelp] = useState(false);
  const ranks = useRanks();

  useEffect(() => {
    if (tab === 'calc') go('/ranks/calculator', { replace: true });
  }, [tab, go]);

  return (
    <Screen
      title="Ranks"
      top={
        <>
          <TopBar action={{ icon: 'help', label: 'How ranks work', onPress: () => setHelp(true) }} />
          <div className="px-5 pb-2">
            <SegmentedTabs
              label="Ranks"
              tabs={TABS}
              value={tab}
              onChange={(v) => go(v === 'you' ? '/ranks' : `/ranks?tab=${v}`, { replace: true })}
            />
          </div>
        </>
      }
    >
      {/* The league is about other people and asks for itself. */}
      {tab === 'league' ? (
        <LeaguesPanel />
      ) : tab === 'calc' ? null : (
        <Loaded from={ranks} what="your ranks" bones={<><Bone h={360} /><Bone h={220} /></>}>
          {(data) =>
            tab === 'body' ? <Body data={data} />
              : tab === 'lifts' ? <Lifts lifts={data.exercises} />
              : tab === 'stats' ? <AnalysisPanel data={data as unknown as Overview} />
              : <You data={data} />
          }
        </Loaded>
      )}
      <RankHelp open={help} onClose={() => setHelp(false)} />
    </Screen>
  );
}

export default function RanksPage() {
  return (
    <Suspense>
      <Ranks />
    </Suspense>
  );
}
