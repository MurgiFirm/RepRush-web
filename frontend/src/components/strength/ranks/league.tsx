'use client';
/**
 * Ranks, League: this week's table, who moves up and down, and how long is left.
 *
 * Load-bearing: the rows stay in the server's order (equal LP is its call), and
 * a row with no `userId` is somebody hidden: no name of theirs, no link.
 */
import { useEffect, useRef, useState } from 'react';
import { BoardRow, Bone, Button, Card, Loaded, Say, left, num, useLoad, useOnline } from '@/components/kit';
import { ranksApi, type League } from '@/lib/api/ranks';
import { leagueItems, leagueLine, FOLD_OVER } from '@/lib/rank-screens';

/** The time now, once a minute, and once a second in the last minute before `end`. */
function useNow(end: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const rest = end - now;
    const next = rest > 60_000 ? Math.min(60_000, rest - 60_000) : 1000;
    const timer = window.setTimeout(() => setNow(Date.now()), next);
    return () => window.clearTimeout(timer);
  }, [end, now]);
  return now;
}

/** The week is over: ask for the new table, then every 30 s, five times at most. */
function useNewWeek(over: boolean, online: boolean, endsAt: string, reload: () => unknown) {
  const tries = useRef(0);
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    tries.current = 0;
  }, [endsAt]);
  useEffect(() => {
    if (!over || !online) return;
    const ask = () => {
      if (tries.current >= 5) return;
      tries.current++;
      void latest.current();
    };
    ask();
    const timer = window.setInterval(ask, 30_000);
    return () => window.clearInterval(timer);
  }, [over, online]);
}

const zones = (l: League) => {
  if (!l.promoteTop && !l.demoteBottom) return 'Too few people to move this week.';
  const up = l.league.up && l.promoteTop ? `Top ${l.promoteTop} move up.` : '';
  const down = l.league.down && l.demoteBottom ? `Bottom ${l.demoteBottom} drop.` : '';
  return `${up} ${down}`.trim();
};

function Table({ data, asOf, reload }: { data: League; asOf?: number; reload: () => unknown }) {
  const { online } = useOnline();
  const [all, setAll] = useState(false);
  const end = Date.parse(data.endsAt);
  const now = useNow(end);
  const over = !(end - now > 0);
  // `left` counts whole minutes, so the last one is counted here.
  const remaining = end - now < 60_000 ? `${Math.max(0, Math.ceil((end - now) / 1000))} s` : left(end - now);
  useNewWeek(over, online, data.endsAt, reload);

  const promote = data.league.up ? data.promoteTop : 0;
  const demote = data.league.down ? data.demoteBottom : 0;
  const you = data.rows.findIndex((r) => r.you);
  const items = leagueItems(data.rows.length, you, promote, demote, all);
  const zone = (i: number) => (i < promote ? ', moving up' : i >= data.rows.length - demote ? ', dropping' : '');

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-[1_1_10rem] flex-col gap-1">
            <h2 className="t-d2">{data.league.name} League</h2>
            <p className="t-s text-mute">{zones(data)}</p>
          </div>
          {over ? (
            <p role="status" className="t-s font-bold">{online ? 'Counting up the week…' : 'New week. Connect to see it.'}</p>
          ) : (
            <p className="flex flex-col items-center">
              <span className="t-d3 text-rush-text">{remaining}</span>
              <span className="t-s text-mute">left</span>
            </p>
          )}
        </div>
        {!online && asOf && (
          <p className="t-s text-mute">As of {new Date(asOf).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.</p>
        )}
      </Card>

      <Card gap="tight">
        <ol className="-m-2 flex flex-col gap-1">
          {items.map((item) => {
            if (!('row' in item)) {
              if (item.mark === 'up') return <li key={item.key} aria-hidden className="t-s px-3 py-1.5 font-black text-done-text">Moving up</li>;
              if (item.mark === 'gap') return <li key={item.key} aria-hidden className="text-center text-mute">…</li>;
              return (
                <li key={item.key} aria-hidden className="flex flex-col gap-1">
                  <span className="mx-3 h-0.5 bg-line" />
                  {item.mark === 'down' && <span className="t-s px-3 py-1 font-black text-mute">Dropping</span>}
                </li>
              );
            }
            const r = data.rows[item.row];
            return (
              <li key={r.userId ?? `hidden-${item.row}`}>
                <span className="sr-only">Place {r.position}{zone(item.row)}:</span>
                <BoardRow
                  place={r.position}
                  person={{ name: r.name, avatarId: r.avatarId, profileImage: r.profileImage }}
                  rank={r.rank}
                  value={num(r.weeklyLp)}
                  me={r.you}
                  href={r.you ? '/profile' : r.userId !== null && r.username ? `/u/${encodeURIComponent(r.username)}` : undefined}
                />
              </li>
            );
          })}
        </ol>
        {data.rows.length > FOLD_OVER && (
          <Button kind="line" size="small" onPress={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show all ${data.rows.length}`}
          </Button>
        )}
      </Card>

      <Say pose="face-grit">{leagueLine(data.rows, demote, remaining)}</Say>
    </>
  );
}

export default function LeagueTab() {
  const from = useLoad('ranks/league', ranksApi.league);
  return (
    <Loaded
      from={from}
      what="your league"
      bones={<><Bone h={90} />{Array.from({ length: 8 }, (_, i) => <Bone key={i} h={58} />)}</>}
    >
      {(data) => <Table data={data} asOf={from.at} reload={from.reload} />}
    </Loaded>
  );
}
