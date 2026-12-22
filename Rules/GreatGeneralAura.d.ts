import Rule from '@civ-clone/core-rule/Rule';
import Unit from '@civ-clone/core-unit/Unit';
/**
 * The share of its attack or defence `unit` gains in `general`'s aura, after the set's own multipliers (0.15 is 15%):
 *  the first answer that is a number above 0. With none, it gains nothing.
 */
export declare class GreatGeneralAura extends Rule<
  [unit: Unit, general: Unit],
  number
> {}
export default GreatGeneralAura;
