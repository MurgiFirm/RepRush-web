/**
 * The design's colours and type, for Ink and Chalk.
 *
 * Why it exists: every part takes its colour and type from here, so a theme switch is one value.
 * The numbers are copied from docs/brand-anime/round-3/build/kit.js (the OpenPencil source).
 * ponytail: a second copy of the web's kit.css; join them into one token file when the web kit merges.
 */
import { createContext, useContext } from 'react';
import type { TextStyle } from 'react-native';

export const ink = {
  bg: '#17151C', surface: '#221F29', raise: '#2F2B38', line: '#3D3848', text: '#F7F3EA', mute: '#B5AEBC',
  rush: '#FF3B5C', rushText: '#FF6680', rushEdge: '#A81F3B', ink: '#17151C', chalk: '#F7F3EA', chalkEdge: '#B9AF9C',
  done: '#2BC48A', doneBg: '#1C3B33', doneText: '#2BC48A', bub: '#F7F3EA', bubText: '#17151C', fire: '#FF8A1F', fireBg: '#3B2A20',
};
export type Colors = typeof ink;
export const chalk: Colors = {
  ...ink, bg: '#F7F3EA', surface: '#FFFFFF', raise: '#EDE6D8', line: '#D8CFBE', text: '#17151C', mute: '#665E6C',
  rushText: '#C4163A', doneBg: '#D3F2E5', doneText: '#0F7A52', bub: '#17151C', bubText: '#F7F3EA', fireBg: '#FFE6CC',
};
export const tier = { Bronze: '#C8794A', Silver: '#B8C2CC', Gold: '#F2C438', Platinum: '#3FD6B0', Diamond: '#8B8CF7', Champion: '#EE5CC4', Titan: '#E33B3B', Olympian: '#96E3FA' };

export const Theme = createContext<{ c: Colors; light: boolean; toggle: () => void }>({ c: ink, light: false, toggle: () => {} });
export const useTheme = () => useContext(Theme);

/** Dela Gothic One for headings, Zen Kaku for the rest. Android needs one family name per weight. */
const head = (size: number): TextStyle => ({ fontFamily: 'DelaGothicOne_400Regular', fontSize: size, lineHeight: Math.round(size * 1.3), includeFontPadding: false });
const body = (size: number, weight: 500 | 700 | 900): TextStyle => ({
  fontFamily: weight === 500 ? 'ZenKakuGothicNew_500Medium' : weight === 700 ? 'ZenKakuGothicNew_700Bold' : 'ZenKakuGothicNew_900Black',
  fontSize: size, lineHeight: Math.round(size * 1.4), includeFontPadding: false,
});
export const type = {
  d0: head(64), d1: head(32), d2: head(24), d3: head(18), d4: head(15),
  body: body(16, 500), bold: body(16, 700), black: body(16, 900),
  s: body(14, 500), sBold: body(14, 700), sBlack: body(14, 900), xs: body(12, 700), btn: body(17, 900),
};
