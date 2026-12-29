/**
 * Game parts (docs/v3/contracts/kit.md): ranks, sets, people, medals, charts and
 * the formatters.
 *
 * Why names are listed one by one: several files carry a `__selfcheck`, and two
 * `export *` with the same name break the kit's barrel.
 */
import './game.css';

export { TIER_HEX, toneColor } from './tiers';
export { Progress } from './progress';
export { Avatar, Portrait, lifterOf } from './avatar';
export { formats, num, day, ago, left, mins, clock, type Formats } from './format';
export { useFormat } from './use-format';
export { RankPlate, LiftRow, RankToBeat } from './rank';
export { SetHead, SetRow, type SetRowProps } from './set-row';
export { PersonRow, BoardRow } from './people';
export { Medal } from './medal';
export { StatTile, TileRow } from './stat';
export { Gauge, Bars, Line, Donut } from './charts';
export { Week } from './week';
