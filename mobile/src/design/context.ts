/** What the screen around a node gives it: where a tap goes, what has been chosen, and the held ring. */
import { createContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

export const Nav = createContext<{ id: string; go: (to: string, back?: boolean) => void; picked: Record<number, number>; pick: (g: number, i: number) => void; hold?: SharedValue<number> }>({ id: '', go: () => {}, picked: {}, pick: () => {} });
