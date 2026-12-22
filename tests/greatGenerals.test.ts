import {
  AHEAD_OF_HIGH,
  attackStrengths,
  auraOf,
  battleCounted,
  battleRules,
  birthplaceOf,
  checkForGreatGeneral,
  generalsOf,
  mayBeBornWith,
  countsForGreatGeneral,
  earnGreatGeneralPoints,
  greatGeneralPointsOf,
  isCombatUnit,
  oddsOf,
  pointsForOdds,
} from '../greatGenerals';
import Attack, {
  BattleFought as GivenBattleFought,
} from '@civ-clone/base-unit-action-attack/Attack';
import GreatGeneralProgress, {
  greatGeneralProgress,
} from '../GreatGeneralProgress';
import setUp, { Ocean, Plains, Soldier, Testers } from './lib/setUp';
import Barbarian from '@civ-clone/base-civilization-barbarian/Barbarian';
import BattleFought from '@civ-clone/base-unit-action-attack/Rules/BattleFought';
import BattleStrength from '@civ-clone/base-unit-action-attack/Rules/BattleStrength';
import Ceasefire from '@civ-clone/base-diplomacy-declaration-ceasefire/Ceasefire';
import City from '@civ-clone/core-city/City';
import Contact from '@civ-clone/base-diplomacy-interaction-contact/Contact';
import Criterion from '@civ-clone/core-rule/Criterion';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import { Attack as AttackYield, Defence } from '@civ-clone/core-unit/Yields';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import GreatArtist from '@civ-clone/core-great-person/GreatArtist';
import GreatGeneral from '@civ-clone/core-great-person/GreatGeneral';
import GreatGeneralAura from '../Rules/GreatGeneralAura';
import GreatGeneralPointsEarned from '../Rules/GreatGeneralPointsEarned';
import GreatPerson from '@civ-clone/core-great-person/GreatPerson';
import GreatPersonBorn from '@civ-clone/core-great-person/Rules/GreatPersonBorn';
import High from '@civ-clone/core-rule/Priorities/High';
import NonCombatant from '@civ-clone/base-unit-trait-non-combatant/NonCombatant';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import Strength from '@civ-clone/core-unit/Rules/Strength';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import Air from '@civ-clone/base-unit-type-air/Air';
import Naval from '@civ-clone/base-unit-type-naval/Naval';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import { expect } from 'chai';
import { gameForLoad } from '@civ-clone/core-save-game/gameForLoad';
import { greatPeopleBorn } from '@civ-clone/core-great-person/GreatPeopleBorn';
import { hydrate } from '@civ-clone/core-save-game/hydrate';
import { registerClasses } from '@civ-clone/core-save-game/registerClasses';
import { save } from '@civ-clone/core-save-game/save';
import { unitTraits } from '@civ-clone/core-unit/Rules/UnitTraits';

class Bomber extends Air {}
class Galley extends Naval {}

// Whether `actual` is `expected`, without chai describing either: a unit, a tile or a city reaches the whole game.
const same = (actual: unknown, expected: unknown): void => {
  expect(actual === expected, 'not the same object').to.true;
};

// A scripted random number generator, as base-unit-action-attack's tests have.
const scripted =
  (...values: number[]) =>
  (): number => {
    if (values.length === 0) {
      throw new Error('Drew more numbers than were scripted.');
    }

    return values.shift()!;
  };

// A set's `Defeated` rule that destroys the loser, `High` as the sets' are.
const destroying = (game: Game): Defeated =>
  new Defeated(
    'test:unit/defeated/destroy',
    new High(),
    new Effect((loser: Unit, winner: Unit): void =>
      loser.destroy(winner.player())
    )
  );

// Fights `attacker` against the units on `to`, the attacker winning (`wins`) or not, with the single roll.
const fight = (
  game: Game,
  attacker: Unit,
  to: Tile,
  wins: boolean = true
): void =>
  new Attack(
    attacker.tile(),
    to,
    attacker,
    game.rules,
    game.units,
    wins ? scripted(0.99, 0.01) : scripted(0.01, 0.99)
  ).perform();

describe('pointsForOdds', (): void => {
  it('should give the even points at even odds, more against them, capped, and less for a favourite', (): void => {
    expect(pointsForOdds(1 / 2, true)).to.equal(1);
    expect(pointsForOdds(1 / 3, true)).to.be.closeTo(2, 1e-9);
    expect(pointsForOdds(1 / 4, true)).to.equal(3);
    expect(pointsForOdds(1 / 6, true)).to.equal(3);
    expect(pointsForOdds(0, true)).to.equal(3);
    expect(pointsForOdds(3 / 4, true)).to.be.closeTo(1 / 3, 1e-9);
  });

  it('should scale by its numbers, a defender’s win by `defending`', (): void => {
    expect(pointsForOdds(1 / 2, true, { even: 2 })).to.equal(2);
    expect(pointsForOdds(1 / 6, true, { even: 2, cap: 2 })).to.equal(4);
    expect(pointsForOdds(1 / 2, false, { defending: 0.5 })).to.equal(0.5);
    expect(pointsForOdds(1 / 2, true, { defending: 0.5 })).to.equal(1);
  });

  it('should give a strong defender little for each weak unit thrown at it', (): void => {
    // A defence of 4 against an attack of 1: odds of four fifths.
    expect(pointsForOdds(4 / 5, false)).to.be.closeTo(0.25, 1e-9);
  });
});

describe('countsForGreatGeneral', (): void => {
  it('should count a win over a combat unit of a player met and at war, attacking or defending', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3)),
      theirs = soldier(rival, world.get(6, 3)),
      attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules);

    expect(countsForGreatGeneral(mine, theirs, attack, game)).to.true;
    expect(countsForGreatGeneral(theirs, mine, attack, game)).to.true;
  });

  it('should not count what is no battle between the two', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3)),
      theirs = soldier(rival, world.get(6, 3)),
      other = soldier(player, world.get(4, 3));

    expect(countsForGreatGeneral(mine, theirs, undefined, game)).to.false;
    expect(
      countsForGreatGeneral(
        mine,
        theirs,
        new Attack(other.tile(), theirs.tile(), other, game.rules),
        game
      )
    ).to.false;
  });

  it('should not count a player not met, or one at peace or under a ceasefire', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      stranger = new Player(game.rules),
      mine = soldier(player, world.get(5, 3)),
      theirs = soldier(rival, world.get(6, 3)),
      strange = soldier(stranger, world.get(6, 4));

    stranger.setCivilization(new Testers());

    expect(
      countsForGreatGeneral(
        mine,
        strange,
        new Attack(mine.tile(), strange.tile(), mine, game.rules),
        game
      )
    ).to.false;

    game.interactions.register(
      new Ceasefire(player, rival, game.rules, game.turn)
    );

    expect(
      countsForGreatGeneral(
        mine,
        theirs,
        new Attack(mine.tile(), theirs.tile(), mine, game.rules),
        game
      )
    ).to.false;

    game.interactions.register(new Peace(player, rival, game.rules, game.turn));

    expect(
      countsForGreatGeneral(
        mine,
        theirs,
        new Attack(mine.tile(), theirs.tile(), mine, game.rules),
        game
      )
    ).to.false;
  });

  it('should not count the barbarians, winning or losing', async (): Promise<void> => {
    const { game, player, soldier, world } = await setUp(),
      barbarians = new Player(game.rules);

    barbarians.setCivilization(new Barbarian());

    const mine = soldier(player, world.get(5, 3)),
      raider = soldier(barbarians, world.get(6, 3)),
      attack = new Attack(mine.tile(), raider.tile(), mine, game.rules);

    expect(countsForGreatGeneral(mine, raider, attack, game)).to.false;
    expect(countsForGreatGeneral(raider, mine, attack, game)).to.false;
  });

  it('should not count a win over a non-combatant, a unit with no attack or a great person, nor one by a great person', async (): Promise<void> => {
    class Caravan extends Soldier {}

    const { game, player, rival, soldier, world } = await setUp(
        {},
        (game: Game): void =>
          game.rules.register(
            ...unitTraits('test:unit/trait', Caravan, NonCombatant)
          )
      ),
      mine = soldier(player, world.get(5, 3)),
      caravan = new Caravan(null, rival, world.get(6, 3), game.rules),
      settlers = soldier(rival, world.get(6, 3), 0, 1),
      artist = new GreatArtist(null, rival, world.get(6, 3), game.rules),
      general = new GreatGeneral(null, player, world.get(5, 3), game.rules),
      theirs = soldier(rival, world.get(6, 3)),
      attack = (target: Unit) =>
        new Attack(mine.tile(), target.tile(), mine, game.rules);

    expect(isCombatUnit(caravan)).to.false;
    expect(isCombatUnit(settlers)).to.false;
    expect(isCombatUnit(artist)).to.false;
    expect(isCombatUnit(theirs)).to.true;
    expect(countsForGreatGeneral(mine, caravan, attack(caravan), game)).to
      .false;
    expect(countsForGreatGeneral(mine, settlers, attack(settlers), game)).to
      .false;
    expect(countsForGreatGeneral(mine, artist, attack(artist), game)).to.false;
    expect(
      countsForGreatGeneral(
        general,
        theirs,
        new Attack(theirs.tile(), general.tile(), theirs, game.rules),
        game
      )
    ).to.false;
  });
});

describe('oddsOf', (): void => {
  it('should take in the fight’s own handicaps where `BattleStrength` is given', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3), 2, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 2),
      attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules);

    // Like Civ1's easiest levels: the attack halved.
    game.rules.register(
      new BattleStrength(
        new Effect((attacker: Unit, defender: Unit, attackYield): void =>
          attackYield.set(attackYield.value() / 2)
        )
      )
    );

    expect(oddsOf(mine, theirs, attack, attackStrengths(game.rules))).to.equal(
      1 / 2
    );
    expect(
      oddsOf(mine, theirs, attack, attackStrengths(game.rules, BattleStrength))
    ).to.be.closeTo(1 / 3, 1e-9);
  });

  it('should be the winner’s share of the strengths, attacking or defending', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 3),
      attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules),
      strengths = attackStrengths(game.rules);

    expect(oddsOf(mine, theirs, attack, strengths)).to.equal(1 / 4);
    expect(oddsOf(theirs, mine, attack, strengths)).to.equal(3 / 4);
  });

  it('should scale the attack by the moves the attacker had left', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3), 2, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 1),
      attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules);

    mine.moves().set(0.5);

    expect(oddsOf(mine, theirs, attack, attackStrengths(game.rules))).to.equal(
      1 / 2
    );
  });

  it('should be even where neither side has any strength', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3), 0, 0),
      theirs = soldier(rival, world.get(6, 3), 0, 0),
      attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules);

    expect(oddsOf(mine, theirs, attack, attackStrengths(game.rules))).to.equal(
      1 / 2
    );
  });
});

describe('battles', (): void => {
  const sources = (game: Game, player: Player) =>
    game.extension(greatGeneralProgress).getByPlayer(player)?.earned() ?? {};

  it('should count a winning attacker’s points with `BattleFought`, before the set’s own rules destroy the loser', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(
        { BattleFought },
        (game: Game): void => game.rules.register(destroying(game))
      ),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 2);

    fight(game, mine, theirs.tile());

    expect(theirs.destroyed()).to.true;
    expect(greatGeneralPointsOf(player, game)).to.equal(2);
    // Counted once, at `BattleFought`, though the `Defeated` rule is there too.
    expect(sources(game, player)).to.eql({ battle: 2 });
    expect(game.rules.get(Defeated)).to.have.length(2);
    expect(battleCounted(mine)).to.true;
  });

  it('should count a battle at `Defeated` where `BattleFought` is from a copy the sets don’t use, and only once with both', async (): Promise<void> => {
    // A `BattleFought` no `Attack` processes, as from a second copy of base-unit-action-attack.
    class Unheard extends Rule<[Unit, Unit, Attack], void> {}

    const { game, player, rival, soldier, world } = await setUp(
        { BattleFought: Unheard },
        (game: Game): void => game.rules.register(destroying(game))
      ),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 1);

    fight(game, mine, theirs.tile());

    expect(sources(game, player)).to.eql({ battle: 1 });

    // Both heard: the same battle given to both rules counts once.
    mine.moves().set(1);

    const again = soldier(rival, world.get(6, 3), 1, 1),
      attack = new Attack(
        mine.tile(),
        again.tile(),
        mine,
        game.rules,
        game.units
      );

    game.rules.process(BattleFought, mine, again, attack);
    game.rules.process(Unheard, mine, again, attack);
    game.rules.process(Defeated, again, mine, attack);

    // The first battle's point, and the second's once, at even odds.
    expect(sources(game, player)).to.eql({ battle: 2 });
  });

  it('should take the odds from the strengths `BattleFought` says the battle was fought at, unless told not to', async (): Promise<void> => {
    const ask = async (useFought?: () => boolean): Promise<number> => {
      const { game, player, rival, soldier, world } = await setUp({
          BattleFought,
          useFought,
        }),
        mine = soldier(player, world.get(5, 3), 1, 1),
        theirs = soldier(rival, world.get(6, 3), 1, 1),
        attack = new Attack(mine.tile(), theirs.tile(), mine, game.rules);

      // As the battle reports it: fought at 1 against 3, though `strength` says 1 against 1.
      game.rules.process(BattleFought, mine, theirs, attack, 1, 3);

      return greatGeneralPointsOf(player, game);
    };

    expect(await ask()).to.equal(3);
    expect(await ask((): boolean => false)).to.equal(1);
  });

  it('should count a winning defender’s points too', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(
        { BattleFought },
        (game: Game): void => game.rules.register(destroying(game))
      ),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 3, 1);

    fight(game, theirs, mine.tile(), false);

    expect(theirs.destroyed()).to.true;
    expect(greatGeneralPointsOf(player, game)).to.equal(3);
    expect(greatGeneralPointsOf(rival, game)).to.equal(0);
  });

  it('should count nothing for a battle with the barbarians or at peace', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp({
        BattleFought,
      }),
      barbarians = new Player(game.rules);

    barbarians.setCivilization(new Barbarian());

    const mine = soldier(player, world.get(5, 3)),
      raider = soldier(barbarians, world.get(6, 3));

    fight(game, mine, raider.tile());

    expect(battleCounted(mine)).to.false;

    game.interactions.register(new Peace(player, rival, game.rules, game.turn));

    const other = soldier(player, world.get(5, 4)),
      theirs = soldier(rival, world.get(6, 4));

    fight(game, other, theirs.tile());

    expect(greatGeneralPointsOf(player, game)).to.equal(0);
    expect(game.extension(greatGeneralProgress).entries()).to.have.length(0);
  });

  it('should give a strong defender little for the weak units thrown at it', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp({
        BattleFought,
      }),
      fort = soldier(player, world.get(5, 3), 1, 4);

    for (let attempt = 0; attempt < 4; attempt++) {
      fight(game, soldier(rival, world.get(6, 3), 1, 1), fort.tile(), false);
    }

    expect(greatGeneralPointsOf(player, game)).to.equal(1);
  });

  it('should read the odds ahead of a set’s `High` rules without `BattleFought`, ahead of one that promotes the winner', async (): Promise<void> => {
    const promoted = new Set<Unit>(),
      { game, player, rival, soldier, world } = await setUp(
        { before: 'test:unit/defeated/promote' },
        (game: Game): void =>
          game.rules.register(
            // As Civilization II's veteran promotion: `High`, first, and making the winner stronger.
            new Defeated(
              'test:unit/defeated/promote',
              new High(),
              new Effect((loser: Unit, winner: Unit): void => {
                promoted.add(winner);
              })
            ),
            destroying(game),
            new Strength(
              new Criterion((attacker: Unit): boolean =>
                promoted.has(attacker)
              ),
              new Effect(
                (attacker: Unit, defender: Unit, attack: AttackYield): void =>
                  attack.add(attack.value() * 2, 'Veteran')
              )
            )
          )
      ),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 2);

    fight(game, mine, theirs.tile());

    expect(promoted.has(mine)).to.true;
    expect(greatGeneralPointsOf(player, game)).to.equal(2);
    expect(
      game.rules.get(Defeated).map((rule: Rule): string => rule.id())
    ).to.eql([
      'base-great-general:unit/defeated/great-general-points',
      'test:unit/defeated/promote',
      'test:unit/defeated/destroy',
    ]);
  });

  it('should go ahead of every `High` rule without `BattleFought` or an id to go before', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(
        {},
        (game: Game): void => game.rules.register(destroying(game))
      ),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 1);

    fight(game, mine, theirs.tile());

    expect(AHEAD_OF_HIGH).to.be.below(new High().value());
    expect(theirs.destroyed()).to.true;
    expect(greatGeneralPointsOf(player, game)).to.equal(1);
    expect(game.rules.get(Defeated)[0].id()).to.equal(
      'base-great-general:unit/defeated/great-general-points'
    );
  });

  it('should register a `Defeated` rule, and a `BattleFought` one with it where it is given', async (): Promise<void> => {
    const { game } = await setUp();

    expect(
      battleRules(game, { BattleFought }).map(
        (rule: Rule): string => rule.constructor.name
      )
    ).to.eql(['BattleFought', 'Defeated']);
    expect(
      battleRules(game).map((rule: Rule): string => rule.constructor.name)
    ).to.eql(['Defeated']);
    // The module `Attack` is in gives it, so a package can find it where the sets have it.
    same(GivenBattleFought, BattleFought);
  });

  it('should take the odds from `strengths`, as base-combat-rounds’ `roundsStrengths` would give them', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp({
        BattleFought,
        // Truer than what `BattleFought` reports, as a game fighting in rounds says.
        useFought: (): boolean => false,
        // The battle is fought at twice the defence.
        strengths: (attacker: Unit, defender: Unit): [number, number] => [
          attacker.attack().value(),
          defender.defence().value() * 2,
        ],
      }),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 1);

    fight(game, mine, theirs.tile());

    expect(greatGeneralPointsOf(player, game)).to.equal(2);
  });

  it('should process `GreatGeneralPointsEarned` with the points, their source and where', async (): Promise<void> => {
    const earned: [Player, number, string, Tile | null][] = [],
      { game, player, rival, soldier, world } = await setUp(
        { BattleFought },
        (game: Game): void =>
          game.rules.register(
            new GreatGeneralPointsEarned(
              new Effect(
                (
                  player: Player,
                  points: number,
                  source: string,
                  tile: Tile | null
                ): void => {
                  earned.push([player, points, source, tile]);
                }
              )
            )
          )
      ),
      mine = soldier(player, world.get(5, 3)),
      theirs = soldier(rival, world.get(6, 3));

    fight(game, mine, theirs.tile());

    expect(earned).to.have.length(1);
    same(earned[0][0], player);
    expect(earned[0].slice(1, 3)).to.eql([1, 'battle']);
    same(earned[0][3], world.get(5, 3));
  });
});

describe('births', (): void => {
  const born = (game: Game): [GreatPerson, City][] => {
    const seen: [GreatPerson, City][] = [];

    game.rules.register(
      new GreatPersonBorn(
        new Effect((general: GreatPerson, city: City): void => {
          seen.push([general, city]);
        })
      )
    );

    return seen;
  };

  it('should give a General once the points reach the threshold, on the winner’s tile, and raise the next', async (): Promise<void> => {
    const { city, game, player, world } = await setUp({
        threshold: { first: 3, step: 2 },
      }),
      seen = born(game),
      tile = world.get(5, 3);

    expect(earnGreatGeneralPoints(player, 2, 'battle', tile, game)).to.null;

    const general = earnGreatGeneralPoints(player, 2, 'battle', tile, game)!;

    expect(general).to.be.instanceOf(GreatGeneral);
    same(general.tile(), tile);
    same(general.player(), player);
    expect(general.city()).to.null;
    expect(seen).to.have.length(1);
    same(seen[0][0], general);
    same(seen[0][1], city);
    expect(greatGeneralPointsOf(player, game)).to.equal(1);
    expect(
      game.extension(greatPeopleBorn).count(player, 'GreatGeneral')
    ).to.equal(1);

    // The next takes 5.
    expect(earnGreatGeneralPoints(player, 3, 'battle', tile, game)).to.null;
    expect(
      earnGreatGeneralPoints(player, 1, 'battle', tile, game)
    ).to.be.instanceOf(GreatGeneral);
  });

  it('should give as many as the points cover at once, each raising the next', async (): Promise<void> => {
    const { game, player, world } = await setUp({
        threshold: { first: 2, step: 1 },
      }),
      seen = born(game);

    // 2, then 3: 6 points give two, with 1 left.
    expect(
      earnGreatGeneralPoints(player, 6, 'battle', world.get(5, 3), game)
    ).to.be.instanceOf(GreatGeneral);
    expect(seen).to.have.length(2);
    expect(greatGeneralPointsOf(player, game)).to.equal(1);
  });

  it('should have one born at the start of the turn of a player whose points waited for a city', async (): Promise<void> => {
    const { city, game, player, world } = await setUp({
        threshold: { first: 2 },
      }),
      seen = born(game);

    game.cities.unregister(city);

    expect(earnGreatGeneralPoints(player, 3, 'battle', world.get(5, 3), game))
      .to.null;

    game.rules.process(TurnStart, player);
    expect(seen).to.have.length(0);

    game.cities.register(city);
    game.rules.process(TurnStart, player);

    expect(seen).to.have.length(1);
    same(seen[0][0].tile(), city.tile());
  });

  it('should be born in the nearest city to an aircraft’s win, not where it flies', async (): Promise<void> => {
    const { city, game, player, world } = await setUp({
        threshold: { first: 2 },
      }),
      plane = new Bomber(null, player, world.get(4, 3), game.rules);

    expect(mayBeBornWith(plane)).to.false;
    expect(
      mayBeBornWith(new Soldier(null, player, world.get(4, 3), game.rules))
    ).to.true;

    same(
      earnGreatGeneralPoints(player, 2, 'battle', world.get(4, 3), game, {
        here: mayBeBornWith(plane),
      })!.tile(),
      city.tile()
    );
  });

  it('should not be raised by other kinds born', async (): Promise<void> => {
    const { game, player, world } = await setUp({
      threshold: { first: 3, step: 2 },
    });

    game.extension(greatPeopleBorn).forPlayer(player).add('GreatArtist');

    expect(
      earnGreatGeneralPoints(player, 3, 'battle', world.get(5, 3), game)
    ).to.be.instanceOf(GreatGeneral);
  });

  it('should be born in the nearest city to a win at sea, or on a tile another player holds', async (): Promise<void> => {
    const { city, game, player, rival, soldier, world } = await setUp(),
      second = new City(player, world.get(7, 6), 'Second', game.rules),
      at = (tile: Tile): [Tile, City] | null => {
        const birthplace = birthplaceOf(player, tile, game);

        return birthplace === null ? null : birthplace;
      };

    game.cities.register(second);

    // Nearest in moves, the short way round the world: 3 to City, 4 to Second.
    expect(world.get(11, 6).terrain()).to.be.instanceOf(Ocean);
    same(at(world.get(11, 6))![0], city.tile());
    same(at(world.get(11, 6))![1], city);
    same(at(world.get(8, 6))![1], second);

    soldier(rival, world.get(4, 3));

    same(at(world.get(4, 3))![0], city.tile());
    same(at(world.get(4, 3))![1], city);
    same(at(city.tile())![0], city.tile());
    same(at(world.get(5, 5))![0], world.get(5, 5));
    same(at(world.get(5, 5))![1], second);

    // A unit lost there no longer holds it.
    const lost = soldier(rival, world.get(5, 5));

    same(at(world.get(5, 5))![0], second.tile());
    lost.destroy();
    same(at(world.get(5, 5))![0], world.get(5, 5));
  });

  it('should keep the points of a player with no city until they have one', async (): Promise<void> => {
    const { game, rival, rivalCity, world } = await setUp({
      threshold: { first: 2 },
    });

    game.cities.unregister(rivalCity);

    expect(earnGreatGeneralPoints(rival, 3, 'battle', world.get(6, 3), game)).to
      .null;
    expect(greatGeneralPointsOf(rival, game)).to.equal(3);

    game.cities.register(rivalCity);

    expect(checkForGreatGeneral(rival, null, game)).to.be.instanceOf(
      GreatGeneral
    );
    expect(greatGeneralPointsOf(rival, game)).to.equal(1);
  });

  it('should give the barbarians nothing, and nothing for no points', async (): Promise<void> => {
    const { game, player, world } = await setUp({ threshold: { first: 1 } }),
      barbarians = new Player(game.rules);

    barbarians.setCivilization(new Barbarian());

    expect(
      earnGreatGeneralPoints(barbarians, 5, 'battle', world.get(5, 3), game)
    ).to.null;
    expect(earnGreatGeneralPoints(player, 0, 'battle', world.get(5, 3), game))
      .to.null;
    expect(game.extension(greatGeneralProgress).entries()).to.have.length(0);
  });

  it('should come of battles won', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp({
        BattleFought,
        threshold: { first: 2 },
      }),
      seen = born(game),
      mine = soldier(player, world.get(5, 3), 1, 1);

    fight(game, mine, soldier(rival, world.get(6, 3), 1, 1).tile());
    mine.moves().set(1);
    fight(game, mine, soldier(rival, world.get(6, 3), 1, 1).tile());

    expect(seen).to.have.length(1);
    same(seen[0][0].tile(), mine.tile());
  });
});

describe('the aura', (): void => {
  const general = (game: Game, player: Player, tile: Tile): GreatPerson => {
    game.extension(greatPeopleBorn).forPlayer(player).add('GreatGeneral');

    return new GreatGeneral(null, player, tile, game.rules);
  };

  it('should add 15% to the attack and the defence of the General’s units within 2 tiles', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3), 2, 4),
      theirs = soldier(rival, world.get(6, 3), 2, 4);

    general(game, player, world.get(3, 3));

    expect(auraOf(mine, game)).to.equal(0.15);
    expect(auraOf(theirs, game)).to.equal(0);

    const attack = mine.attack(),
      attacked = mine.attack(),
      defended = theirs.defence();

    game.rules.process(Strength, mine, theirs, attacked, defended);

    expect(attack.value()).to.equal(2);
    expect(attacked.value()).to.be.closeTo(2.3, 1e-9);
    expect(defended.value()).to.equal(4);

    const theirAttack = theirs.attack(),
      myDefence = mine.defence();

    game.rules.process(Strength, theirs, mine, theirAttack, myDefence);

    expect(theirAttack.value()).to.equal(2);
    expect(myDefence.value()).to.be.closeTo(4.6, 1e-9);
  });

  it('should reach no further than its range', async (): Promise<void> => {
    const { game, player, soldier, world } = await setUp({
        aura: { range: 1 },
      }),
      near = soldier(player, world.get(4, 4)),
      far = soldier(player, world.get(5, 3));

    general(game, player, world.get(3, 3));

    expect(auraOf(near, game)).to.equal(0.15);
    expect(auraOf(far, game)).to.equal(0);
  });

  it('should give the most any one General near gives, and not add them up', async (): Promise<void> => {
    let at: Tile | null = null;

    const { game, player, soldier, world } = await setUp({}, (game: Game) =>
        game.rules.register(
          new GreatGeneralAura(
            new Criterion(
              (unit: Unit, general: Unit): boolean => general.tile() === at
            ),
            new Effect((): number => 0.25)
          )
        )
      ),
      mine = soldier(player, world.get(5, 3), 4, 4);

    at = world.get(4, 3);
    general(game, player, world.get(3, 3));
    general(game, player, world.get(4, 3));
    general(game, player, world.get(5, 4));

    expect(auraOf(mine, game)).to.equal(0.25);

    const attack = mine.attack(),
      defence = soldier(player, world.get(6, 3)).defence();

    game.rules.process(Strength, mine, mine, attack, defence);

    expect(attack.value()).to.equal(5);
  });

  it('should be a share of the strength after the set’s own multipliers', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(
        {},
        (game: Game): void =>
          game.rules.register(
            // A set's fortified bonus, at the usual priority, registered after the aura would still come first.
            new Strength(
              new Effect(
                (
                  attacker: Unit,
                  defender: Unit,
                  attack: AttackYield,
                  defence: Defence
                ): void => defence.add(defence.value(), 'Fortified')
              )
            )
          )
      ),
      mine = soldier(player, world.get(5, 3), 1, 2),
      theirs = soldier(rival, world.get(6, 3), 1, 1);

    general(game, player, world.get(5, 3));

    const attack = theirs.attack(),
      defence = mine.defence();

    game.rules.process(Strength, theirs, mine, attack, defence);

    expect(defence.value()).to.be.closeTo(4.6, 1e-9);
  });

  it('should give nothing to a great person, to units of other players, or before a General is born to its player', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3));

    // A General made with none born: no aura is looked for.
    const made = new GreatGeneral(null, player, world.get(4, 3), game.rules);

    expect(auraOf(mine, game)).to.equal(0);

    // One born to another player alone doesn't count.
    game.extension(greatPeopleBorn).forPlayer(rival).add('GreatGeneral');
    expect(auraOf(mine, game)).to.equal(0);

    game.extension(greatPeopleBorn).forPlayer(player).add('GreatGeneral');
    expect(auraOf(mine, game)).to.equal(0.15);
    expect(auraOf(made, game)).to.equal(0);
    expect(auraOf(soldier(rival, world.get(5, 4)), game)).to.equal(0);
  });

  it('should go with its General, used up or lost', async (): Promise<void> => {
    const { game, player, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3)),
      leader = general(game, player, world.get(4, 3));

    expect(auraOf(mine, game)).to.equal(0.15);

    leader.destroy();

    expect(auraOf(mine, game)).to.equal(0);
  });

  it('should reach only land units on land, and none from a General aboard ship', async (): Promise<void> => {
    const { game, player, soldier, world } = await setUp(),
      mine = soldier(player, world.get(10, 3)),
      ship = new Galley(null, player, world.get(11, 3), game.rules),
      leader = general(game, player, world.get(10, 4));

    expect(auraOf(mine, game)).to.equal(0.15);
    expect(auraOf(ship, game)).to.equal(0);

    // Aboard, at sea.
    leader.setTile(world.get(11, 4));
    expect(auraOf(mine, game)).to.equal(0);
  });

  it('should follow a General to whoever holds it, and find one made after it last looked', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp(),
      mine = soldier(player, world.get(5, 3)),
      theirs = soldier(rival, world.get(5, 4)),
      leader = general(game, player, world.get(4, 3));

    game.extension(greatPeopleBorn).forPlayer(rival).add('GreatGeneral');

    expect(auraOf(mine, game)).to.equal(0.15);
    expect(auraOf(theirs, game)).to.equal(0);

    leader.transfer(rival);

    expect(auraOf(mine, game)).to.equal(0);
    expect(auraOf(theirs, game)).to.equal(0.15);
    expect(generalsOf(rival, game)).to.have.length(1);

    general(game, player, world.get(6, 3));
    expect(auraOf(mine, game)).to.equal(0.15);
  });

  it('should change the odds the battle is fought at, and so the points', async (): Promise<void> => {
    const { game, player, rival, soldier, world } = await setUp({
        BattleFought,
      }),
      mine = soldier(player, world.get(5, 3), 1, 1),
      theirs = soldier(rival, world.get(6, 3), 1, 1);

    general(game, player, world.get(4, 3));
    fight(game, mine, theirs.tile());

    // 1.15 against 1: odds of 1.15 / 2.15.
    expect(greatGeneralPointsOf(player, game)).to.be.closeTo(1 / 1.15, 1e-6);
  });
});

describe('saving', (): void => {
  it('should save each player’s points and what they came from, and load them', async (): Promise<void> => {
    const { game, player, world } = await setUp({ threshold: { first: 3 } });

    game.engine.registerPlugins({ '@civ-clone/base-great-general': 'test' });
    registerClasses(game);
    game.classes.register(
      Contact,
      GreatGeneral,
      Ocean,
      Plains,
      Soldier,
      Testers
    );
    earnGreatGeneralPoints(player, 2, 'battle', world.get(5, 3), game);
    earnGreatGeneralPoints(player, 2, 'experience', world.get(5, 3), game);

    const file = save(game, { name: 'test', createdAt: 0 }),
      loaded = gameForLoad(game);

    expect(file.registries['base-great-general:progress']).to.have.length(1);

    hydrate(file, loaded);

    const [progress] = loaded.extension(greatGeneralProgress).entries();

    expect(progress).to.be.instanceOf(GreatGeneralProgress);
    expect(progress.points()).to.equal(1);
    expect(progress.earned()).to.eql({ battle: 2, experience: 2 });
    expect(loaded.players.entries()).to.include(progress.player());
    expect(
      loaded.units
        .entries()
        .filter((unit: Unit): boolean => unit instanceof GreatGeneral)
    ).to.have.length(1);

    // Found by its player, as the rules ask: the index is built for a loaded registry too.
    const loadedPlayer = progress.player();

    same(
      loaded.extension(greatGeneralProgress).getByPlayer(loadedPlayer),
      progress
    );
    expect(greatGeneralPointsOf(loadedPlayer, loaded)).to.equal(1);
    // The loaded General, made with no `Created`, is found for its aura.
    expect(generalsOf(loadedPlayer, loaded)).to.have.length(1);
  });

  it('should make nothing to save just by reading', async (): Promise<void> => {
    const { game, player } = await setUp();

    expect(greatGeneralPointsOf(player, game)).to.equal(0);
    expect(game.extension(greatGeneralProgress).entries()).to.have.length(0);
  });
});
