import Rule from '@civ-clone/core-rule/Rule';
import Unit from '@civ-clone/core-unit/Unit';
/**
 * How many tiles away from `general` its player's units are in its aura: the first answer that is a number of 0 or
 *  more. With none, it has no aura.
 */
export declare class GreatGeneralAuraRange extends Rule<
  [general: Unit],
  number
> {}
export default GreatGeneralAuraRange;
