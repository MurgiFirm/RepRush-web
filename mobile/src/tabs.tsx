/**
 * The five tab screens, as drawn on the Home, Train, Ranks, Friends and Profile pages of the design.
 *
 * SAMPLE: everything shown here is the design's example data. Nothing is read from or saved to a
 * server yet; the next step is to feed these from the same lib/api as the web app.
 */
import { useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { art } from './art';
import { Bump, Burst, Pop } from './motion';
import { tier, useTheme } from './theme';
import { Art, Avatar, Bar, Btn, Card, Chips, Flame, Gauge, Glyph, Grow, Head, Icon, IconBox, IconName, ListRow, Num, Plate, Press, Row, Say, Scroll, Segmented, Sep, Spark, T, Toggle, TopBar } from './ui';

export type Go = (to: 'home' | 'train' | 'ranks' | 'friends' | 'profile' | 'workout') => void;
export type Soon = (what: string) => void;
type P = { go: Go; soon: Soon };

export const LIFTS = [
  { name: 'Back squat', sets: 4, kg: 110, reps: 3 },
  { name: 'Romanian deadlift', sets: 3, kg: 90, reps: 8 },
  { name: 'Leg press', sets: 3, kg: 180, reps: 10 },
  { name: 'Hip thrust', sets: 3, kg: 120, reps: 8 },
  { name: 'Calf raise', sets: 3, kg: 60, reps: 12 },
];

const Duo = ({ a, b, h }: { a: keyof typeof art; b: keyof typeof art; h: number }) => (
  <Row gap={8} style={{ justifyContent: 'center' }}><Art n={a} h={h} /><Art n={b} h={h} /></Row>
);

export function Home({ go, soon }: P) {
  const { c } = useTheme();
  const bars = [40, 48, 36, 55, 50, 62, 44, 66, 58, 72, 60, 78, 70, 92];
  return (
    <>
      <TopBar icon="bell" onIcon={() => soon('Notifications')} onMe={() => go('profile')} />
      <Scroll>
        <View style={{ backgroundColor: c.rush, borderRadius: 22, padding: 20, gap: 12 }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, gap: 8 }}>
              <T v="sBlack" color={c.ink}>Today, about 55 min</T>
              <T v="d1" color={c.ink}>Leg day</T>
              <T v="bold" color={c.ink}>Quads, glutes, hamstrings. No, you can’t swap it for arms.</T>
            </View>
            <Art n="point" h={170} style={{ marginRight: -8 }} />
          </View>
          <Btn label="Start workout" kind="chalk" onPress={() => go('workout')} />
        </View>

        <Card onPress={() => soon('Quests')} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconBox n="list" />
          <View style={{ flex: 1, gap: 6 }}><T v="black">Weekly quests</T><Bar v={33} color={c.fire} h={10} /></View>
          <T v="d4">1 of 3</T>
        </Card>

        <Card gap={16}>
          <Head title="Recovery" />
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 22, height: 8, backgroundColor: c.fire, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
              <View style={{ width: 54, height: 150, borderRadius: 14, borderWidth: 4, borderColor: c.fire, padding: 5, justifyContent: 'flex-end' }}>
                <Grow h={104} delay={200} style={{ borderRadius: 7, backgroundColor: c.fire }} />
              </View>
            </View>
            <Duo a="body-tiredFront" b="body-tiredBack" h={210} />
          </Row>
          <Row>
            <View style={{ height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: c.done }}><T v="sBold" color={c.ink}>Ready to train</T></View>
            <T v="s" color={c.mute} style={{ flex: 1 }}>Legs are fresh. Chest needs one more day.</T>
          </Row>
        </Card>

        <Card onPress={() => soon('Goals')}>
          <Head title="Bench 100 kg" action="All goals" onAction={() => soon('Goals')} />
          <Row gap={16}>
            <View style={{ alignItems: 'center' }}>
              <Gauge v={78} />
              <Num v="d2" to={78} f={(n) => `${Math.round(n)}%`} style={{ marginTop: -18 }} />
            </View>
            <View style={{ gap: 4 }}><T v="s" color={c.mute}>Estimated max</T><T v="d3">96 kg</T><T v="s" color={c.mute}>19 days left</T></View>
          </Row>
        </Card>

        <Card>
          <Head title="Last 14 workouts" action="Stats" onAction={() => soon('Statistics')} />
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View><Num v="d1" to={48.2} f={(n) => `${n.toFixed(1)} t`} /><T v="sBold" color={c.doneText}>Up 12%</T></View>
            <View style={{ width: 170, height: 72, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
              {bars.map((v, i) => <Grow key={i} h={(v / 100) * 72} delay={150 + i * 30} style={{ flex: 1, borderRadius: 4, backgroundColor: i === bars.length - 1 ? c.rush : c.mute }} />)}
            </View>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            {[['11 h', 'Time'], ['9', 'Records'], ['82.4 kg', 'Bodyweight']].map(([v, l]) => (
              <View key={l} style={{ alignItems: 'center' }}><T v="d3">{v}</T><T v="s" color={c.mute}>{l}</T></View>
            ))}
          </Row>
        </Card>

        <Row>
          {([['Leaderboards', 'trophy'], ['Calculator', 'plate']] as [string, IconName][]).map(([t, i]) => (
            <View key={t} style={{ flex: 1 }}><Card onPress={() => soon(t)} gap={8}><Icon n={i} s={28} /><T v="black">{t}</T></Card></View>
          ))}
        </Row>
      </Scroll>
    </>
  );
}

export function Train({ go, soon }: P) {
  const { c } = useTheme();
  const [chip, setChip] = useState(0);
  return (
    <>
      <Row style={{ height: 56, paddingHorizontal: 20, justifyContent: 'space-between' }}>
        <Press onPress={() => soon('Routines')}><Row gap={8}><T v="d2">Leg day</T><Icon n="down" s={20} /></Row></Press>
        <Press onPress={() => soon('Tracker settings')} label="Tracker settings"><IconBox n="gear" /></Press>
      </Row>
      <View style={{ paddingHorizontal: 20 }}><Chips items={['1 hour', 'Intermediate', 'Big gym']} on={chip} onPick={setChip} /></View>
      <Scroll>
        <Head title="Target muscles" />
        <Row>
          {([['Quads', '46%', 'body-quads'], ['Glutes', '31%', 'body-glutes'], ['Hamstrings', '23%', 'body-hams']] as const).map(([n, v, b]) => (
            <Card key={n} gap={6} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 6, paddingVertical: 12 }}>
              <Art n={b} h={116} /><T v="sBold">{n}</T><T v="d3">{v}</T>
            </Card>
          ))}
        </Row>
        <Head title="5 exercises" action="Add" onAction={() => soon('The exercise picker')} />
        <Card gap={8}>
          {LIFTS.map((l) => (
            <ListRow key={l.name} left={<IconBox n="dumbbell" />} title={l.name} sub={`${l.sets} sets, ${l.kg} kg × ${l.reps}`} right={<Icon n="more" color={c.mute} w={4} />} onPress={() => soon('Swapping a lift')} />
          ))}
        </Card>
      </Scroll>
      <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}><Btn label="Start workout" onPress={() => go('workout')} /></View>
    </>
  );
}

function RankRow({ rank, name, lp, v }: { rank: string; name: string; lp: string; v: number }) {
  const { c } = useTheme();
  const t = rank.slice(0, -1) as keyof typeof tier;
  return (
    <Row>
      <Plate rank={rank} s={50} />
      <View style={{ flex: 1, gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}><T v="black">{name}</T><T v="black" color={c.mute}>{lp}</T></Row>
        <Bar v={v} color={tier[t]} h={10} />
        <T v="s" color={c.mute}>{`${t} ${'I'.repeat(Number(rank.slice(-1)))}`}</T>
      </View>
    </Row>
  );
}

export function Ranks({ go, soon }: P) {
  const { c } = useTheme();
  const [tab, setTab] = useState(0);
  const placed = ['Gold1', 'Silver2', 'Gold3', 'Platinum1', 'Silver2', 'Bronze3', 'Gold1', 'off', 'off', 'off'];
  const league: [number, keyof typeof art, string, string, string, number][] = [
    [1, 'av-omar', '#C9C4F4', 'Omar', 'Platinum2', 412], [2, 'av-nia', '#FFD166', 'Nia', 'Gold3', 388], [3, 'av-yuki', '#BFE0FF', 'Yuki', 'Platinum1', 351],
    [4, 'av-dev', '#FFD9B8', 'You', 'Gold2', 340], [5, 'av-leo', '#BFE8E2', 'Leo', 'Gold1', 296], [6, 'av-mara', '#FFB3C0', 'Mara', 'Silver3', 270],
  ];
  return (
    <>
      <TopBar icon="help" onIcon={() => soon('How ranks work')} onMe={() => go('profile')} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 4 }}><Segmented items={['You', 'Body', 'League', 'Lifts', 'Stats']} on={tab} onPick={(i) => (i < 3 ? setTab(i) : soon(i === 3 ? 'Ranked lifts' : 'Rank stats'))} /></View>
      <Scroll k={tab}>
        {tab === 0 && (
          <>
            <View style={{ backgroundColor: tier.Gold, borderRadius: 22, paddingVertical: 24, paddingHorizontal: 20, alignItems: 'center', gap: 12 }}>
              <T v="black" color={c.ink}>Your Bodyrank</T>
              <Pop from={0.4} turn={-35} delay={100}><Plate rank="Gold2" s={170} /></Pop>
              <T v="d1" color={c.ink} style={{ fontSize: 44, lineHeight: 56 }}>Gold II</T>
              <T v="bold" color={c.ink}>Stronger than 52% of lifters</T>
              <Row style={{ width: 290 }}>
                <Num v="sBlack" color={c.ink} to={71} f={(n) => `${Math.round(n)} LP`} />
                <View style={{ flex: 1 }}><Bar v={71} color={c.ink} track="#B8921F" /></View>
                <T v="sBlack" color={c.ink}>Gold III</T>
              </Row>
            </View>
            <Say pose="clipboard" text="Your calves are holding you back. Someone had to say it." />
            <Card>
              <Head title="Placement lifts" action="7 of 10" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{placed.map((p, i) => <Pop key={i} delay={250 + i * 45}><Plate rank={p} s={54} /></Pop>)}</View>
              <Btn label="Rank another lift" onPress={() => soon('The rank calculator')} />
            </Card>
            <Card gap={20}>
              <RankRow rank="Platinum1" name="Hip thrust" lp="30 LP" v={30} />
              <RankRow rank="Gold2" name="Back squat" lp="71 LP" v={71} />
              <RankRow rank="Silver3" name="Bench press" lp="64 LP" v={64} />
            </Card>
          </>
        )}
        {tab === 1 && (
          <>
            <Card gap={16}>
              <Duo a="body-rankFront" b="body-rankBack" h={296} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                {Object.entries(tier).map(([t, col]) => <Row key={t} gap={4}><View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: col }} /><T v="xs">{t}</T></Row>)}
              </View>
            </Card>
            <Head title="Weakest first" />
            <Card>
              <RankRow rank="Bronze1" name="Calves" lp="22 LP" v={22} />
              <RankRow rank="Bronze2" name="Rear delts" lp="40 LP" v={40} />
              <RankRow rank="Bronze3" name="Forearms" lp="61 LP" v={61} />
            </Card>
          </>
        )}
        {tab === 2 && (
          <>
            <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 4 }}><T v="d2">Iron League</T><T v="s" color={c.mute}>Top 5 move up. Bottom 5 drop.</T></View>
              <View style={{ alignItems: 'center' }}><T v="d3" color={c.rushText}>2 d 14 h</T><T v="s" color={c.mute}>left</T></View>
            </Card>
            <Card gap={4} style={{ padding: 8 }}>
              <T v="sBlack" color={c.doneText} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>Moving up</T>
              {league.map(([n, a, bg, name, rank, v]) => {
                const me = name === 'You';
                return (
                  <View key={name}>
                    <Row style={{ padding: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: me ? c.rush : 'transparent' }}>
                      <T v="d4" center color={me ? c.ink : c.text} style={{ width: 24 }}>{n}</T>
                      <Avatar n={a} s={42} bg={bg} />
                      <T v="black" color={me ? c.ink : c.text} style={{ flex: 1 }}>{name}</T>
                      <Plate rank={rank} s={34} />
                      <T v="black" color={me ? c.ink : c.text} style={{ width: 52, textAlign: 'right' }}>{v}</T>
                    </Row>
                    {n === 5 ? <Sep /> : null}
                  </View>
                );
              })}
            </Card>
            <Say pose="face-shock" text="11 LP behind Yuki. That’s one good set of rows." h={92} />
          </>
        )}
      </Scroll>
    </>
  );
}

function Post({ a, bg, name, rank, when, cap, stats, body, fires, photo, soon }: { a: keyof typeof art; bg: string; name: string; rank: string; when: string; cap: string; stats: string[][]; body: keyof typeof art; fires: number; photo?: boolean; soon: Soon }) {
  const { c } = useTheme();
  const [mine, setMine] = useState(false);
  const react = () => { setMine(!mine); if (!mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
  return (
    <Card>
      <Row>
        <Avatar n={a} s={48} bg={bg} />
        <View style={{ flex: 1 }}><T v="black">{name}</T><T v="s" color={c.mute}>{when}</T></View>
        <Plate rank={rank} s={42} />
      </Row>
      {photo ? <Image source={art.barbell.src} style={{ width: '100%', height: 190, borderRadius: 14 }} resizeMode="cover" /> : null}
      <T>{cap}</T>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={16}>{stats.map(([v, l]) => <View key={l}><T v="d3">{v}</T><T v="s" color={c.mute}>{l}</T></View>)}</Row>
        <Art n={body} h={124} />
      </Row>
      <Row gap={8}>
        <Press quiet onPress={react} label="Fire" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, borderRadius: 20, borderWidth: 2, paddingHorizontal: 14, borderColor: mine ? c.text : c.line, backgroundColor: mine ? c.text : 'transparent' }}>
          <View><Bump value={mine} by={1.6}><Flame s={18} /></Bump>{mine ? <Burst color={c.fire} reach={26} /> : null}</View>
          <Bump value={mine}><T v="sBold" color={mine ? c.bg : c.text}>{fires + (mine ? 1 : 0)}</T></Bump>
        </Press>
        {photo ? (
          <Press onPress={() => soon('Muscle reactions')} label="Strong" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, borderRadius: 20, borderWidth: 2, borderColor: c.line, paddingHorizontal: 14 }}>
            <Glyph n="biceps" s={18} color={c.text} /><T v="sBold">5</T>
          </Press>
        ) : null}
        <Press onPress={() => soon('Comments')} label="Comments" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, borderRadius: 20, borderWidth: 2, borderColor: c.line, paddingHorizontal: 14 }}>
          <Icon n={'msg' as IconName} s={18} /><T v="sBold">{photo ? 4 : 2}</T>
        </Press>
      </Row>
    </Card>
  );
}

export function Friends({ go, soon }: P) {
  const { c } = useTheme();
  const [tab, setTab] = useState(0);
  const list: [keyof typeof art, string, string, string, string][] = [
    ['av-omar', '#C9C4F4', 'Omar', 'Platinum2', 'Training now'], ['av-nia', '#FFD166', 'Nia', 'Gold3', 'Trained today'],
    ['av-yuki', '#BFE0FF', 'Yuki', 'Platinum1', 'Trained yesterday'], ['av-leo', '#BFE8E2', 'Leo', 'Gold1', '3 days ago'], ['av-mara', '#FFB3C0', 'Mara', 'Silver3', 'Rest day'],
  ];
  return (
    <>
      <TopBar icon="help" onIcon={() => soon('Help')} onMe={() => go('profile')} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 4 }}><Segmented items={['Feed', 'Friends', 'Boards', 'Invites']} on={tab} onPick={(i) => (i < 2 ? setTab(i) : soon(i === 2 ? 'Leaderboards' : 'Invites'))} /></View>
      <Scroll k={tab}>
        {tab === 0 ? (
          <>
            <Chips items={['Friends', 'Discovery']} on={0} onPick={(i) => i && soon('Discovery')} />
            <Post soon={soon} a="av-nia" bg="#FFD166" name="Nia" rank="Gold3" when="20 min ago" cap="Squatted more than Sam. Just noting it for the record." stats={[['58 min', 'Time'], ['9.4 t', 'Volume'], ['3', 'Records']]} body="body-niaBody" fires={12} photo />
            <Post soon={soon} a="av-omar" bg="#C9C4F4" name="Omar" rank="Platinum2" when="2 h ago" cap="Bench felt light. Checked twice, it wasn’t." stats={[['44 min', 'Time'], ['6.1 t', 'Volume'], ['1', 'Record']]} body="body-omarBody" fires={8} />
          </>
        ) : (
          <>
            <Card gap={8}>
              {list.map(([a, bg, name, rank, sub], i) => (
                <View key={name} style={{ gap: 8 }}>
                  {i ? <Sep /> : null}
                  <ListRow left={<Avatar n={a} s={48} bg={bg} />} title={name} sub={sub} right={<Plate rank={rank} s={42} />} onPress={() => soon(`${name}’s profile`)} />
                </View>
              ))}
            </Card>
            <Btn label="Add a friend" onPress={() => soon('Add a friend')} />
          </>
        )}
      </Scroll>
    </>
  );
}

export function Profile({ soon }: P) {
  const { c, light, toggle } = useTheme();
  const grid: [string, IconName][] = [['Store', 'bag'], ['Quests', 'list'], ['Medals', 'trophy'], ['Health', 'heart'], ['Routines', 'folder'], ['Lifts', 'dumbbell'], ['Stats', 'chart'], ['Calendar', 'cal']] as [string, IconName][];
  return (
    <>
      <Row style={{ height: 56, paddingHorizontal: 20, justifyContent: 'space-between' }}>
        <View style={{ width: 44 }} />
        <T v="d3">sam_lifts</T>
        <Press onPress={() => soon('Settings')} label="Settings"><IconBox n="gear" /></Press>
      </Row>
      <Scroll>
        <View style={{ backgroundColor: '#FFD9B8', borderRadius: 22, height: 180, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}><Art n="av-dev" h={172} /></View>
        <Row style={{ justifyContent: 'space-between' }}>
          <View><T v="d1">Sam</T><T color={c.mute}>Title: Fresh Meat</T></View>
          <Btn label="Edit" kind="line" small onPress={() => soon('Editing your profile')} />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
          {grid.map(([t, i]) => (
            <View key={t} style={{ width: '25%', alignItems: 'center' }}>
              <Press onPress={() => soon(t)} style={{ alignItems: 'center', gap: 6 }}>
                <Pop delay={120 + grid.findIndex((g) => g[0] === t) * 35} from={0.8}><View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: c.surface, borderWidth: 2, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}><Icon n={i} s={26} /></View></Pop>
                <T v="xs">{t}</T>
              </Press>
            </View>
          ))}
        </View>
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><T v="black">Light theme</T><T v="s" color={c.mute}>Chalk, for sunny gyms.</T></View>
          <Toggle on={light} onPress={toggle} />
        </Card>
        <Card>
          <Head title="Level 12" />
          <Bar v={62} />
          <Row style={{ justifyContent: 'space-between' }}><T v="sBold" color={c.mute}>1,840 of 2,960 XP</T><T v="sBold">Level 13</T></Row>
        </Card>
        <Card>
          <Head title="Last 7 days" action="Stats" onAction={() => soon('Statistics')} />
          <Duo a="body-weekFront" b="body-weekBack" h={260} />
        </Card>
        <Card>
          <Head title="Medals" action="All 22" onAction={() => soon('Medals')} />
          <Row style={{ justifyContent: 'space-around' }}>
            {([['bolt', '#F2C438'], ['flame', '#FF8A1F'], ['weight', '#B8C2CC']] as const).map(([g, col]) => (
              <View key={g} style={{ alignItems: 'center', justifyContent: 'center', width: 84, height: 94 }}>
                <Svg width={84} height={94} viewBox="0 0 100 112" style={{ position: 'absolute' }}>
                  <Path d="M30 60L22 108L50 94L78 108L70 60Z" fill="#FF3B5C" stroke="#17151C" strokeWidth={4} strokeLinejoin="round" />
                  <Path d="M50 4L83 20L91 55L68 84H32L9 55L17 20Z" fill={col} stroke="#17151C" strokeWidth={5} strokeLinejoin="round" />
                </Svg>
                <View style={{ marginBottom: 20 }}><Glyph n={g} s={36} color="#17151C" /></View>
              </View>
            ))}
          </Row>
        </Card>
        <Row gap={4} style={{ justifyContent: 'center' }}><Spark s={16} /><T v="s" color={c.mute}>840 Spark to spend</T></Row>
      </Scroll>
    </>
  );
}
