import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import Tile from '@civ-clone/core-world/Tile';
/**
 * `player` earned `points` towards their next Great General from `source` (`battle`, or whatever a glue package
 *  counts, such as `experience`), at `tile`: for notices, and for a harness to count.
 */
export declare class GreatGeneralPointsEarned extends Rule<
  [player: Player, points: number, source: string, tile: Tile | null],
  void
> {}
export default GreatGeneralPointsEarned;
