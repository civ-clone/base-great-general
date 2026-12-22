import {
  Attack,
  Defence,
  HitPoints,
  Movement,
} from '@civ-clone/core-unit/Yields';
import registerGreatGenerals, {
  GreatGeneralOptions,
} from '../../greatGenerals';
import City from '@civ-clone/core-city/City';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Contact from '@civ-clone/base-diplomacy-interaction-contact/Contact';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import { Land, Water } from '@civ-clone/core-terrain/Types';
import LandUnit from '@civ-clone/base-unit-type-land/Land';
import Player from '@civ-clone/core-player/Player';
import Terrain from '@civ-clone/core-terrain/Terrain';
import Tile from '@civ-clone/core-world/Tile';
import UnitCreated from '@civ-clone/core-unit/Rules/Created';
import UnitDestroyed from '@civ-clone/core-unit/Rules/Destroyed';
import UnitYield from '@civ-clone/core-unit/Rules/Yield';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
import Yield from '@civ-clone/core-yield/Yield';

export class Plains extends Land {}

export class Ocean extends Water {}

export class Soldier extends LandUnit {}

export class Testers extends Civilization {}

// Plains, but the column at x = 11, which is ocean.
class TestGenerator extends Generator {
  async generate(): Promise<Terrain[]> {
    return new Array(this.height() * this.width())
      .fill(0)
      .map(
        (value: number, index: number): Terrain =>
          index % this.width() === 11 ? new Ocean() : new Plains()
      );
  }
}

/**
 * A game with Great Generals (`registerGreatGenerals`, with `options`) and two players who have met and are at war,
 *  each with a city (`City` at 2, 3 and `Rival` at 9, 3). `soldier(player, tile, attack, defence)` makes a unit with
 *  those strengths, 10 hit points and a move. `setRules` registers rules ahead of the package's own, as a set does.
 */
export const setUp = async (
  options: GreatGeneralOptions = {},
  setRules: (game: Game) => void = (): void => {}
) => {
  const game = new Game(),
    strengths = new Map<Unit, [number, number]>();

  game.rules.register(
    new UnitCreated(
      new Effect((unit: Unit): void => game.units.register(unit))
    ),
    new UnitDestroyed(new Effect((unit: Unit): void => unit.setDestroyed())),
    new UnitYield(
      new Criterion((unit: Unit): boolean => strengths.has(unit)),
      new Effect((unit: Unit, unitYield: Yield): void => {
        const [attack, defence] = strengths.get(unit)!;

        if (unitYield instanceof Attack) {
          unitYield.set(attack);
        }

        if (unitYield instanceof Defence) {
          unitYield.set(defence);
        }
      })
    ),
    new UnitYield(
      new Effect((unit: Unit, unitYield: Yield): void => {
        if (unitYield instanceof HitPoints) {
          unitYield.set(10);
        }

        if (unitYield instanceof Movement) {
          unitYield.set(1);
        }
      })
    )
  );
  setRules(game);
  registerGreatGenerals(game, options);

  const world = await new World(
      new TestGenerator(8, 12),
      game.rules,
      game.landMasses
    ).build(),
    player = new Player(game.rules),
    rival = new Player(game.rules),
    city = new City(player, world.get(2, 3), 'City', game.rules),
    rivalCity = new City(rival, world.get(9, 3), 'Rival', game.rules),
    soldier = (
      owner: Player,
      tile: Tile,
      attack: number = 1,
      defence: number = 1
    ): Unit => {
      const unit = new Soldier(null, owner, tile, game.rules);

      strengths.set(unit, [attack, defence]);
      unit.moves().set(1);

      return unit;
    };

  player.setCivilization(new Testers());
  rival.setCivilization(new Testers());
  game.players.register(player, rival);
  game.cities.register(city, rivalCity);
  // Met, and with no treaty: at war.
  game.interactions.register(new Contact(player, rival, game.rules, game.turn));

  return { city, game, player, rival, rivalCity, soldier, strengths, world };
};

export default setUp;
