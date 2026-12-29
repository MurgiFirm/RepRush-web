/**
 * One design screen as a page: header and footer stay put, the middle scrolls.
 */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { all, TabBar, useGo } from '../frame';
import { useTheme, type Colors } from '../theme';
import { useSharedValue } from 'react-native-reanimated';
import { Nav } from './context';
import { Draw, Page, type Node } from './render';

export type Screen = { name: string; flow: string; bg: string; sheet?: boolean; head: Node[]; body: Node[]; foot: (Node & { tabs?: string })[] };

export const tone = (c: Colors, v: string) => (v[0] === '$' ? c[v.slice(1) as keyof Colors] : v);

/** What a screen's taps and choices do. */
export function Choices({ id, children }: { id: string; children: React.ReactNode }) {
  const go = useGo(id);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const hold = useSharedValue(0);
  return <Nav.Provider value={{ id, go, hold, picked, pick: (g, i) => setPicked((p) => ({ ...p, [g]: i })) }}>{children}</Nav.Provider>;
}

function Body({ id }: { id: string }) {
  const { c, light } = useTheme();
  const go = useGo(id);
  const s = all[id];
  const bg = tone(c, s.bg);
  const tabs = s.foot.find((n) => n.tabs)?.tabs;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={['top', 'bottom']}>
      <StatusBar style={light ? 'dark' : 'light'} />
      {s.head.map((n, i) => <Draw key={i} n={n} />)}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Page nodes={s.body} />
      </ScrollView>
      {s.foot.map((n, i) => (n.tabs ? null : <Draw key={i} n={n} />))}
      {tabs ? <TabBar active={tabs} onTab={(to) => go(to)} /> : null}
    </SafeAreaView>
  );
}

export function DesignScreen({ id }: { id: string }) {
  const { c } = useTheme();
  if (!all[id]) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return <Choices id={id}><Body id={id} /></Choices>;
}
