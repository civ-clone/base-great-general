import Action from '@civ-clone/core-unit/Action';
import Rule from '@civ-clone/core-rule/Rule';
import Unit from '@civ-clone/core-unit/Unit';
/**
 * How many Great General points `winner`'s player earns for defeating `loser` in `action` (`action.unit()` attacked),
 *  which `winner` had `odds` of winning: its share of the two strengths the battle was fought at, from 0 to 1. The
 *  first answer that is a number of 0 or more is used; with none, a battle earns nothing. Asked only for a battle that
 *  counts (`countsForGreatGeneral`).
 *
 * Named for the battle, as core-great-person's `GreatGeneralPoints` is the yield.
 */
export declare class GreatGeneralBattlePoints extends Rule<
  [winner: Unit, loser: Unit, odds: number, action: Action],
  number
> {}
export default GreatGeneralBattlePoints;
