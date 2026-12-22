import { DataObject } from '@civ-clone/core-data-object/DataObject';
import { EntityRegistry } from '@civ-clone/core-registry/EntityRegistry';
import Player from '@civ-clone/core-player/Player';
import { defineExtension } from '@civ-clone/core-game/Extension';

/** Points by where they came from (`battle`, `experience`), as a save holds them. */
export type PointsBySource = { [source: string]: number };

/** Points to a millionth, so sums of fractions don't drift from what they should come to. */
export const roundPoints = (value: number): number =>
  Math.round(value * 1e6) / 1e6;

/**
 * How far a player has got towards their next Great General: the points they have (`points`), and all they have ever
 *  earned, by where it came from (`earned`), for a client or a harness to show.
 */
export class GreatGeneralProgress extends DataObject {
  private _earned: PointsBySource = {};
  private _player: Player;
  private _points: number = 0;

  constructor(player: Player) {
    super();

    this._player = player;

    this.addKey('earned', 'player', 'points');
  }

  /** Adds `value` points from `source`. */
  add(value: number, source: string): void {
    this._points = roundPoints(this._points + value);
    this._earned[source] = roundPoints((this._earned[source] ?? 0) + value);
  }

  /** All the player has earned, by source, in the order of their names. */
  earned(): PointsBySource {
    return Object.fromEntries(
      Object.keys(this._earned)
        .sort()
        .map((source): [string, number] => [source, this._earned[source]])
    );
  }

  player(): Player {
    return this._player;
  }

  points(): number {
    return this._points;
  }

  /** Sets the points the player has, as after a General is born: never below none. */
  setPoints(value: number): void {
    this._points = Math.max(0, roundPoints(value));
  }
}

export class GreatGeneralProgressRegistry extends EntityRegistry<GreatGeneralProgress> {
  // A progress's player never changes, so nothing needs re-filing.
  private _byPlayer = this.index(
    (progress: GreatGeneralProgress): Player => progress.player()
  );

  constructor() {
    super(GreatGeneralProgress);
  }

  /** The player's progress, if they have one yet: reading never makes one. */
  getByPlayer(player: Player): GreatGeneralProgress | null {
    return this._byPlayer.get(player)[0] ?? null;
  }

  /** The points `player` has towards their next Great General. */
  points(player: Player): number {
    return this.getByPlayer(player)?.points() ?? 0;
  }

  /** The player's progress, made the first time it is asked for: only to add to it, as one made is saved. */
  forPlayer(player: Player): GreatGeneralProgress {
    const existing = this.getByPlayer(player);

    if (existing !== null) {
      return existing;
    }

    const progress = new GreatGeneralProgress(player);

    this.register(progress);

    return progress;
  }
}

/** Each player's progress towards their next Great General, saved with the game. */
export const greatGeneralProgress = defineExtension(
  'base-great-general:progress',
  {
    create: () => new GreatGeneralProgressRegistry(),
    disposition: 'state',
  }
);

export default GreatGeneralProgress;
