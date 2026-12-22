import { DataObject } from '@civ-clone/core-data-object/DataObject';
import { EntityRegistry } from '@civ-clone/core-registry/EntityRegistry';
import Player from '@civ-clone/core-player/Player';
/** Points by where they came from (`battle`, `experience`), as a save holds them. */
export type PointsBySource = {
  [source: string]: number;
};
/** Points to a millionth, so sums of fractions don't drift from what they should come to. */
export declare const roundPoints: (value: number) => number;
/**
 * How far a player has got towards their next Great General: the points they have (`points`), and all they have ever
 *  earned, by where it came from (`earned`), for a client or a harness to show.
 */
export declare class GreatGeneralProgress extends DataObject {
  private _earned;
  private _player;
  private _points;
  constructor(player: Player);
  /** Adds `value` points from `source`. */
  add(value: number, source: string): void;
  /** All the player has earned, by source, in the order of their names. */
  earned(): PointsBySource;
  player(): Player;
  points(): number;
  /** Sets the points the player has, as after a General is born: never below none. */
  setPoints(value: number): void;
}
export declare class GreatGeneralProgressRegistry extends EntityRegistry<GreatGeneralProgress> {
  private _byPlayer;
  constructor();
  /** The player's progress, if they have one yet: reading never makes one. */
  getByPlayer(player: Player): GreatGeneralProgress | null;
  /** The points `player` has towards their next Great General. */
  points(player: Player): number;
  /** The player's progress, made the first time it is asked for: only to add to it, as one made is saved. */
  forPlayer(player: Player): GreatGeneralProgress;
}
/** Each player's progress towards their next Great General, saved with the game. */
export declare const greatGeneralProgress: import('@civ-clone/core-game/Extension').Extension<GreatGeneralProgressRegistry>;
export default GreatGeneralProgress;
