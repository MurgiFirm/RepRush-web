'use client';
/**
 * Bodyweight and measurements: the newest number, which way it is going, and
 * every entry behind it.
 *
 * Why the change is never coloured: up is not good and down is not bad.
 */
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ask, BackBar, Bone, Button, Card, Chip, ChipRow, day as dayWords, EmptyState, ErrorState,
  IconButton, Line, ListRow, MoreRows, Screen, toast, useFormat, useLoad,
} from '@/components/kit';
import { AddMeasure } from '@/components/strength/add-measure';
import { useEntries } from '@/components/strength/health-data';
import { LogWeight } from '@/components/strength/log-weight';
import { creatineApi, profileApi } from '@/lib/api';
import { sayNo } from '@/lib/api/people';
import { changeWords, dayNumber, inRange, METRICS, metricOf, RANGES, type Entry, type MetricId } from '@/lib/health';
import { localDay } from '@/lib/local-day';

const PAGE = 20;
const CHIPS = METRICS.map((m) => ({ value: m.id, label: m.name }));

function Health() {
  const asked = useSearchParams().get('m');
  const [id, setId] = useState<MetricId>(() => metricOf(asked).id);
  const metric = metricOf(id);
  const { entries, error, reload } = useEntries(metric);
  const fmt = useFormat();
  const creatine = useLoad<{ logs: { loggedAt: string }[] }>('creatine/history', () => creatineApi.getHistory(60));
  const [range, setRange] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const [sheet, setSheet] = useState<'weight' | 'measure' | null>(null);

  useEffect(() => setShown(PAGE), [id]);

  const choose = (next: string) => {
    setId(next as MetricId);
    // Replaced, not added: Back leaves Health rather than walking through chips.
    window.history.replaceState(window.history.state, '', next === 'bodyweight' ? '/profile/health' : `/profile/health?m=${next}`);
  };

  const show = (value: number) =>
    metric.kind === 'weight' ? fmt.weight(value) : metric.kind === 'length' ? fmt.length(value) : `${Math.round(value * 10) / 10}%`;
  const add = () => setSheet(metric.id === 'bodyweight' ? 'weight' : 'measure');

  // The line follows one side of a limb: the right, or the left when that is all there is.
  const side = entries?.some((e) => e.key === metric.keys[0]) ? metric.keys[0] : metric.keys[metric.keys.length - 1];
  const series = entries?.filter((e) => e.key === side) ?? [];
  const newest = series[series.length - 1];
  const inside = inRange(series, RANGES[range].days, localDay());
  const change = inside.length > 1 ? changeWords(inside[inside.length - 1].value - inside[0].value, show) : null;
  const rows = entries ? [...entries].reverse() : [];
  const sideOf = (e: Entry) => (metric.keys.length > 1 ? (e.key === metric.keys[0] ? 'Right' : 'Left') : '');

  const remove = async (e: Entry) => {
    const when = dayWords(e.date);
    const answer = await ask({
      title: 'Delete this entry?',
      body: /^(Today|Yesterday)$/.test(when) ? `${show(e.value)}, ${when.toLowerCase()}.` : `${show(e.value)} on ${when}.`,
      yes: 'Delete it',
      no: 'Keep it',
      danger: true,
    });
    if (answer !== 'yes') return;
    try {
      await profileApi.deleteHealth(e.key, e.id);
      await reload();
    } catch (err) {
      toast(sayNo(err, 'Couldn’t delete it. Try again.'), { bad: true });
    }
  };

  const takenToday = creatine.data?.logs.some((l) => localDay(new Date(l.loggedAt)) === localDay());

  return (
    <Screen
      title="Health"
      top={<BackBar title="Health" parent="/profile" end={<IconButton icon="plus" label="Add an entry" onPress={add} />} />}
    >
      <ChipRow label="Measurement" items={CHIPS} value={metric.id} onChange={choose} />

      {!entries ? (
        error ? <ErrorState what="your entries" onRetry={() => void reload()} /> : (
          <>
            <Bone h={200} />
            <Bone h={120} />
          </>
        )
      ) : !newest ? (
        <EmptyState pose="idle" title="Nothing here yet." body="Add one number a month. That’s plenty.">
          <Button onPress={add}>Add the first one</Button>
        </EmptyState>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <p className="t-d1 tabular-nums">{show(newest.value)}</p>
                {change && <p className="t-s font-bold text-mute">{change}</p>}
              </div>
              <Chip on={false} onPress={() => setRange((r) => (r + 1) % RANGES.length)}>{RANGES[range].name}</Chip>
            </div>
            {inside.length > 1 ? (
              <Line
                label={`${metric.name}, ${RANGES[range].name}`}
                points={inside.map((e) => ({ x: dayNumber(e.date), y: e.value, text: `${dayWords(e.date)}: ${show(e.value)}` }))}
              />
            ) : (
              <p className="t-s text-mute">
                {inside.length ? 'One more and there’s a line here.' : 'Nothing in this stretch. Try a longer one.'}
              </p>
            )}
          </Card>

          <Card divided>
            {rows.slice(0, shown).map((e) => (
              <ListRow
                key={`${e.key}-${e.id || e.date}`}
                title={show(e.value)}
                sub={e.waiting ? 'Sends when you’re online' : [sideOf(e), dayWords(e.date)].filter(Boolean).join(', ')}
                end={e.waiting ? 'none' : (
                  <IconButton plain icon="more" label={`More for ${show(e.value)}, ${dayWords(e.date)}`} onPress={() => remove(e)} />
                )}
              />
            ))}
          </Card>
          <MoreRows more={rows.length > shown} load={async () => setShown((n) => n + PAGE)} />
        </>
      )}

      {metric.id === 'bodyweight' && (
        <Card>
          <ListRow
            title="Supplements"
            sub={creatine.data ? (takenToday ? 'Creatine taken today' : 'Nothing taken today') : undefined}
            lead="bag"
            href="/profile/health/supplements"
          />
        </Card>
      )}

      <LogWeight open={sheet === 'weight'} onClose={() => setSheet(null)} onSaved={() => void reload()} />
      <AddMeasure
        open={sheet === 'measure'}
        metric={metric.id}
        onClose={() => setSheet(null)}
        onSaved={(saved) => {
          choose(saved);
          if (saved === metric.id) void reload();
        }}
      />
    </Screen>
  );
}

export default function HealthPage() {
  return (
    <Suspense fallback={null}>
      <Health />
    </Suspense>
  );
}
