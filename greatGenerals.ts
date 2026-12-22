import GreatGeneralProgress, {
  greatGeneralProgress,
} from './GreatGeneralProgress';
import { Attack, Defence } from '@civ-clone/core-unit/Yields';
import Action from '@civ-clone/core-unit/Action';
import Before from '@civ-clone/core-rule/Priorities/Before';
import City from '@civ-clone/core-city/City';
import Criterion from '@civ-clone/core-rule/Criterion';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import Dependencies from '@civ-clone/base-diplomacy/lib/Dependencies';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import GreatGeneral from '@civ-clone/core-great-person/GreatGeneral';
import GreatGeneralAura from './Rules/GreatGeneralAura';
import GreatGeneralAuraRange from './Rules/GreatGeneralAuraRange';
import GreatGeneralBattlePoints from './Rules/GreatGeneralBattlePoints';
import GreatGeneralPointsEarned from './Rules/GreatGeneralPointsEarned';
import GreatPerson from '@civ-clone/core-great-person/GreatPerson';
import GreatPersonBorn from '@civ-clone/core-great-person/Rules/GreatPersonBorn';
import GreatPersonThreshold from '@civ-clone/core-great-person/Rules/GreatPersonThreshold';
import High from '@civ-clone/core-rule/Priorities/High';
import Low from '@civ-clone/core-rule/Priorities/Low';
import NonCombatant from '@civ-clone/base-unit-trait-non-combatant/NonCombatant';
import Player from '@civ-clone/core-player/Player';
import Priority from '@civ-clone/core-rule/Priority';
import Rule from '@civ-clone/core-rule/Rule';
import Strength from '@civ-clone/core-unit/Rules/Strength';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import { atWar } from '@civ-clone/base-diplomacy/lib/standing';
import {
  civ4ThresholdAfter,
  isKindOf,
} from '@civ-clone/core-great-person/styles';
import GreatPeopleBorn, {
  greatPeopleBorn,
} from '@civ-clone/core-great-person/GreatPeopleBorn';
import Land from '@civ-clone/base-unit-type-land/Land';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import UnitCreated from '@civ-clone/core-unit/Rules/Created';
import isBarbarian from '@civ-clone/base-civilization-barbarian/isBarbarian';
import strength from '@civ-clone/core-unit/strength';
import { thresholdOf } from '@civ-clone/core-great-person/greatPeople';
import { typeNameOf } from '@civ-clone/core-data-object/DataObject';

/** What Great Generals read of a game. */
export type GreatGeneralGame = Pick<
  Game,
  'cities' | 'classes' | 'extension' | 'interactions' | 'rules' | 'units'
>;

/** The strengths a battle was fought at, as `[attack, defence]`: base-unit-veteran-promotion's `BattleStrengths`. */
export type BattleStrengths = (
  attacker: Unit,
  defender: Unit,
  action: Action
) => [attack: number, defence: number];

/** base-unit-action-attack's `BattleFought` rule type: `[winner, loser, action]`, before the loser is `Defeated`. */
export type BattleFoughtType = new (...args: any[]) => Rule<
  [
    winner: Unit,
    loser: Unit,
    action: Action,
    attack?: number,
    defence?: number
  ],
  void
>;

/** Where points come from in this package: a battle won. Glue packages name their own (`experience`). */
export const BATTLE = 'battle';

/** base-unit-action-attack's `BattleStrength` rule type: the handicaps of the fight itself (Civ1's difficulty levels). */
export type BattleStrengthType = new (...args: any[]) => Rule<
  [attacker: Unit, defender: Unit, attack: Attack, defence: Defence],
  void
>;

/**
 * The strengths of a battle as base-unit-action-attack's single roll fights it: `strength`'s attack and defence (the
 *  set's `Strength` rules: terrain, City Walls, fortifying, the aura), then its `BattleStrength` rules where given
 *  (the fight's own handicaps), and the attack times `min(1, moves)`. Asked before the attacker spends its moves. A
 *  game that fights with base-combat-rounds passes its `roundsStrengths` instead. These are the odds as the battle was
 *  set up, nothing more: the points depend on them alone, never on how the roll went.
 */
export const attackStrengths =
  (
    ruleRegistry: Game['rules'],
    BattleStrength: BattleStrengthType | null = null
  ): BattleStrengths =>
  (attacker: Unit, defender: Unit): [number, number] => {
    const [attack, defence] = strength(attacker, defender, ruleRegistry);

    if (BattleStrength !== null) {
      ruleRegistry.process(BattleStrength, attacker, defender, attack, defence);
    }

    return [
      attack.value() * Math.min(1, attacker.moves().value()),
      defence.value(),
    ];
  };

/** The defeat came from a battle: `action` is one side's attack on the other. */
export const isBattle = (loser: Unit, winner: Unit, action?: Action): boolean =>
  action !== undefined && (action.unit() === winner || action.unit() === loser);

/**
 * The chance `winner` had of winning, as its share of the two strengths the battle was fought at (`strengths`, asked
 *  attacker first): 1 against 1 is a half, 1 against 2 a third. Even, where both are nothing.
 */
export const oddsOf = (
  winner: Unit,
  loser: Unit,
  action: Action,
  strengths: BattleStrengths
): number => {
  const attacked = action.unit() === winner,
    [attack, defence] = attacked
      ? strengths(winner, loser, action)
      : strengths(loser, winner, action),
    won = Math.max(0, attacked ? attack : defence),
    lost = Math.max(0, attacked ? defence : attack);

  return won + lost > 0 ? won / (won + lost) : 0.5;
};

/**
 * Whether `unit` is one a win over counts towards a Great General: one that can fight, so no `NonCombatant` (a
 *  Caravan, a Diplomat), no great person and nothing with no attack of its own (Settlers, a Transport).
 */
export const isCombatUnit = (unit: Unit): boolean =>
  !(unit instanceof GreatPerson) &&
  !unit.hasTrait(NonCombatant) &&
  unit.attack().value() > 0;

/**
 * Whether `winner`'s win over `loser` in `action` counts towards a Great General: a battle, won by a unit that isn't a
 *  great person, over a combat unit (`isCombatUnit`) of a player `winner`'s has met and is at war with (no peace or
 *  ceasefire: base-diplomacy's `atWar`), neither of them the barbarians.
 */
export const countsForGreatGeneral = (
  winner: Unit,
  loser: Unit,
  action: Action | undefined,
  game: Pick<Game, 'interactions'>
): boolean =>
  isBattle(loser, winner, action) &&
  !(winner instanceof GreatPerson) &&
  isCombatUnit(loser) &&
  !isBarbarian(winner.player()) &&
  !isBarbarian(loser.player()) &&
  atWar(
    { interactionRegistry: game.interactions } as Dependencies,
    winner.player(),
    loser.player()
  );

// Each unit's last battle won, and whether it counted: `battleCounted` lets a glue package that counts something else
//  of the same battle (the experience it gave) ask, as what it hears may not say who lost.
const lastCounted = new WeakMap<Unit, boolean>();

/** Whether the last battle `unit` won counted towards a Great General (`countsForGreatGeneral`). */
export const battleCounted = (unit: Unit): boolean =>
  lastCounted.get(unit) === true;

/**
 * How many points `winner` earns for its win over `loser`, at `odds`: the first `GreatGeneralBattlePoints` answer that
 *  is a number of 0 or more, else none.
 */
export const battlePointsOf = (
  winner: Unit,
  loser: Unit,
  odds: number,
  action: Action,
  game: Pick<Game, 'rules'>
): number =>
  game.rules
    .process(GreatGeneralBattlePoints, winner, loser, odds, action)
    .find(
      (points: unknown): points is number =>
        typeof points === 'number' && Number.isFinite(points) && points >= 0
    ) ?? 0;

/**
 * The points a win at `odds` is worth: `even` at even odds, scaled by the loser's strength over the winner's (twice as
 *  much at a third, half as much at two thirds), and never more than `cap` times `even`. A win as the defender is worth
 *  `defending` of that. So throwing weak units at a strong defender earns it little each time.
 */
export const pointsForOdds = (
  odds: number,
  attacked: boolean,
  { even = 1, cap = 3, defending = 1 }: BattlePointsOptions = {}
): number =>
  (odds > 0 ? Math.min(cap, (1 - odds) / odds) : cap) *
  even *
  (attacked ? 1 : defending);

/** The numbers for `pointsForOdds`. */
export interface BattlePointsOptions {
  /** What a win at even odds is worth: 1 without. */
  even?: number;
  /** How many times `even` a win against the odds is worth at most: 3 without. */
  cap?: number;
  /** The share of it a defender's win is worth: all of it without. */
  defending?: number;
}

/** The `GreatGeneralBattlePoints` rule giving `pointsForOdds`. */
export const battlePointsRules = ({
  prefix = 'base-great-general',
  ...numbers
}: BattlePointsOptions & {
  prefix?: string;
} = {}): GreatGeneralBattlePoints[] => [
  new GreatGeneralBattlePoints(
    `${prefix}:great-general/battle-points/odds`,
    new Effect(
      (winner: Unit, loser: Unit, odds: number, action: Action): number =>
        pointsForOdds(odds, action.unit() === winner, numbers)
    )
  ),
];

/** Options for the threshold of the Great General kind. */
export interface GreatGeneralThresholdOptions {
  /** The rules' ids start `<prefix>:`. `base-great-general` without. */
  prefix?: string;
  /** The Great General's kind: core-great-person's without. */
  Kind?: typeof GreatPerson;
  /** The numbers for core-great-person's `civ4ThresholdAfter`, counting only Generals born. */
  numbers?: Parameters<typeof civ4ThresholdAfter>[1];
}

/**
 * The points a player's next Great General takes: core-great-person's `civ4ThresholdAfter` of the Generals born to
 *  them alone (`first`, `step`, `until`, `after`), so a General born makes the next cost more and no other kind does,
 *  whichever style the other kinds use. Civilization V's 100 more each time is `{ step: 100, until: Infinity }`.
 */
export const greatGeneralThresholdRules = (
  game: Pick<Game, 'extension'>,
  {
    prefix = 'base-great-general',
    Kind = GreatGeneral,
    numbers = {},
  }: GreatGeneralThresholdOptions = {}
): GreatPersonThreshold[] => [
  new GreatPersonThreshold(
    `${prefix}:great-person/threshold/great-general`,
    new Criterion((player: Player, Asked: typeof GreatPerson): boolean =>
      isKindOf(Asked, Kind)
    ),
    new Effect((player: Player): number =>
      civ4ThresholdAfter(
        game.extension(greatPeopleBorn).count(player, typeNameOf(Kind)),
        numbers
      )
    )
  ),
];

/** `player`'s points towards their next Great General. */
export const greatGeneralPointsOf = (
  player: Player,
  game: Pick<Game, 'extension'>
): number => game.extension(greatGeneralProgress).points(player);

/**
 * Where `player`'s next Great General is born, near `near`: there, if `here` (a winner that may have it born with it,
 *  `mayBeBornWith`) and it is land with no city or unit of another player on it; otherwise in the city of theirs
 *  nearest it, in moves (`stepsBetween`). With the city it is born in or nearest. `null` for a player with no city:
 *  their points wait.
 */
export const birthplaceOf = (
  player: Player,
  near: Tile | null,
  game: Pick<Game, 'cities' | 'units'>,
  { here = true }: { here?: boolean } = {}
): [Tile, City] | null => {
  const cities = game.cities.getByPlayer(player);

  if (cities.length === 0) {
    return null;
  }

  if (near === null) {
    return [cities[0].tile(), cities[0]];
  }

  const [nearest] = [...cities].sort(
      (a: City, b: City): number =>
        stepsBetween(a.tile(), near) - stepsBetween(b.tile(), near)
    ),
    there = game.cities.getByTile(near),
    free =
      here &&
      near.isLand() &&
      (there === null || there.player() === player) &&
      game.units
        .getByTile(near)
        .every(
          (unit: Unit): boolean => unit.destroyed() || unit.player() === player
        );

  return free ? [near, there ?? nearest] : [nearest.tile(), nearest];
};

/** Options for births. */
export interface BirthOptions {
  /** The Great General's kind: core-great-person's without. */
  Kind?: typeof GreatPerson;
  /** Whether a General may be born on the tile it is born near (`birthplaceOf`): yes without. */
  here?: boolean;
}

/**
 * Gives `player` a Great General, if their points reach the threshold (core-great-person's `thresholdOf`, so a
 *  `GreatPersonThreshold` rule for the kind is needed: `greatGeneralThresholdRules`), born near `near`
 *  (`birthplaceOf`) with no home city, and counted as born to them. Points over the threshold stay. Then the
 *  `GreatPersonBorn` rules are processed, with the city it was born in or nearest. As many as the points cover, each
 *  raising the threshold of the next (at most `MOST_AT_ONCE`); none for the barbarians or for a player with no city,
 *  whose points wait (`birthRules` looks again each turn). Returns the first General born, or `null`.
 */
export const checkForGreatGeneral = (
  player: Player,
  near: Tile | null,
  game: GreatGeneralGame,
  { Kind = GreatGeneral, here = true }: BirthOptions = {}
): GreatPerson | null => {
  if (isBarbarian(player)) {
    return null;
  }

  const progress = game.extension(greatGeneralProgress).getByPlayer(player);
  let first: GreatPerson | null = null;

  // As many as the points cover, each raising the next one's threshold; never more than `MOST_AT_ONCE`.
  for (let born = 0; progress !== null && born < MOST_AT_ONCE; born++) {
    const threshold = thresholdOf(player, Kind, game);

    if (
      !Number.isFinite(threshold) ||
      threshold <= 0 ||
      progress.points() < threshold
    ) {
      break;
    }

    const birthplace = birthplaceOf(player, near, game, { here });

    if (birthplace === null) {
      break;
    }

    const [tile, city] = birthplace;

    progress.setPoints(progress.points() - threshold);
    game.extension(greatPeopleBorn).forPlayer(player).add(typeNameOf(Kind));

    const general = new Kind(null, player, tile, game.rules);

    game.rules.process(GreatPersonBorn, general, city);
    first ??= general;
  }

  return first;
};

/** The most Great Generals one player is given at once, however many their points cover. */
export const MOST_AT_ONCE = 10;

/**
 * Adds `points` from `source` to `player`'s progress towards their next Great General, earned at `tile`, processes
 *  `GreatGeneralPointsEarned`, and gives them a General if it is full (`checkForGreatGeneral`), born near `tile`.
 *  Nothing for the barbarians, or for no points. Returns the General born, or `null`.
 */
export const earnGreatGeneralPoints = (
  player: Player,
  points: number,
  source: string,
  tile: Tile | null,
  game: GreatGeneralGame,
  options: BirthOptions = {}
): GreatPerson | null => {
  if (isBarbarian(player) || !(points > 0)) {
    return null;
  }

  game.extension(greatGeneralProgress).forPlayer(player).add(points, source);
  game.rules.process(GreatGeneralPointsEarned, player, points, source, tile);

  return checkForGreatGeneral(player, tile, game, options);
};

/**
 * The winner's odds at the strengths a battle was fought at, as base-unit-action-attack's `BattleFought` gives them:
 *  `attack` the attacker's, `defence` the defender's. `null` unless both are numbers.
 */
export const foughtOddsOf = (
  winner: Unit,
  action: Action,
  attack: unknown,
  defence: unknown
): number | null => {
  if (
    typeof attack !== 'number' ||
    typeof defence !== 'number' ||
    !Number.isFinite(attack) ||
    !Number.isFinite(defence)
  ) {
    return null;
  }

  const attacked = action.unit() === winner,
    won = Math.max(0, attacked ? attack : defence),
    lost = Math.max(0, attacked ? defence : attack);

  return won + lost > 0 ? won / (won + lost) : 0.5;
};

/**
 * What a battle's winner earns: it notes whether the battle counted (`battleCounted`), and for one that does
 *  (`countsForGreatGeneral`), its `GreatGeneralBattlePoints` at the odds the winner had, for the winner's player, at
 *  the winner's tile. The odds are those at the strengths the battle says it was fought at (`attack` and `defence`, as
 *  `BattleFought` gives them: `foughtOddsOf`) where it gives them and `useFought()` says so, otherwise `oddsOf` at
 *  `strengths` (as the `Defeated` rule, which is given none, always works them out).
 */
export const battleWon =
  (
    game: GreatGeneralGame,
    strengths: BattleStrengths,
    options: BirthOptions = {},
    useFought: () => boolean = (): boolean => true
  ) =>
  (
    winner: Unit,
    loser: Unit,
    action: Action,
    attack?: number,
    defence?: number
  ): void => {
    // Each battle once, where a game has both rules (`battleRules`).
    if (counted.has(action)) {
      return;
    }

    counted.add(action);

    const counts = countsForGreatGeneral(winner, loser, action, game);

    lastCounted.set(winner, counts);

    if (!counts) {
      return;
    }

    const fought = useFought()
        ? foughtOddsOf(winner, action, attack, defence)
        : null,
      odds = fought ?? oddsOf(winner, loser, action, strengths),
      points = battlePointsOf(winner, loser, odds, action, game);

    earnGreatGeneralPoints(
      winner.player(),
      points,
      BATTLE,
      winner.tile(),
      game,
      { ...options, here: mayBeBornWith(winner) }
    );
  };

/**
 * Whether a General may be born where `winner` stands: a land unit still standing there (not an aircraft, nor a unit
 *  used up in the attack). Otherwise it is born in the nearest city.
 */
export const mayBeBornWith = (winner: Unit): boolean =>
  winner instanceof Land && !winner.destroyed() && winner.tile().isLand();

// The battles counted, by their action: each once, whether `BattleFought` or the `Defeated` rule hears it first.
const counted = new WeakSet<object>();

/** Where the `Defeated` rule goes where a game has no `BattleFought`: ahead of every `High` rule, by default. */
export const AHEAD_OF_HIGH = new High().value() - 1;

/** Options for the battle rules. */
export interface BattleRuleOptions extends BirthOptions {
  /** The rules' ids start `<prefix>:`. `base-great-general` without. */
  prefix?: string;
  /**
   * base-unit-action-attack's `BattleFought`, from the copy the game's sets use, where it has it: then points are
   *  counted when it is processed. Without it, they are counted by a `Defeated` rule placed ahead of the set's own.
   */
  BattleFought?: BattleFoughtType | null;
  /**
   * The id of the `Defeated` rule to go straight before without `BattleFought`: the first that changes either unit (it
   *  destroys the loser, or promotes the winner). With none, the rule's priority is just ahead of `High`
   *  (`AHEAD_OF_HIGH`), where the sets' own come no earlier; that is also where it goes while no rule has the id.
   */
  before?: string;
  /** base-unit-action-attack's `BattleStrength`, for the default `strengths`: the fight's own handicaps. */
  BattleStrength?: BattleStrengthType | null;
  /** The strengths battles are fought at: `attackStrengths` without, base-combat-rounds' `roundsStrengths` for one. */
  strengths?: BattleStrengths;
  /**
   * Whether to take a battle's odds from the strengths `BattleFought` says it was fought at, where it says: yes
   *  without. A game whose `strengths` are truer than those (base-combat-rounds', whose modifiers its resolver doesn't
   *  report) says no.
   */
  useFought?: () => boolean;
}

/**
 * The rules counting each battle's points towards a Great General (`battleWon`): a `BattleFought` rule where the
 *  game's sets have one, which comes before any `Defeated` rule, and a `Defeated` rule for a battle that runs ahead of
 *  the set's own (`before`), so the odds are read while both units are as they fought. Both, so a `BattleFought` from
 *  a copy the sets don't use, which is never processed, loses nothing: each battle is counted once, by whichever hears
 *  it first.
 */
export const battleRules = (
  game: GreatGeneralGame,
  {
    prefix = 'base-great-general',
    BattleFought = null,
    before,
    BattleStrength = null,
    strengths = attackStrengths(game.rules, BattleStrength),
    Kind,
    useFought,
  }: BattleRuleOptions = {}
): Rule[] => {
  const won = battleWon(game, strengths, { Kind }, useFought);

  return [
    ...(BattleFought === null
      ? []
      : [
          new BattleFought(
            `${prefix}:unit/battle-fought/great-general-points`,
            new Effect(
              (
                winner: Unit,
                loser: Unit,
                action: Action,
                attack?: number,
                defence?: number
              ): void => won(winner, loser, action, attack, defence)
            )
          ),
        ]),
    new Defeated(
      `${prefix}:unit/defeated/great-general-points`,
      before === undefined
        ? new Priority(AHEAD_OF_HIGH)
        : new Before(before, AHEAD_OF_HIGH),
      new Criterion(isBattle),
      new Effect((loser: Unit, winner: Unit, action: Action): void =>
        won(winner, loser, action)
      )
    ),
  ];
};

/** How many moves from one tile to the next it takes to get from `from` to `to`: the topology's `steps`. */
export const stepsBetween = (from: Tile, to: Tile): number =>
  from.map().topology().steps(from.x(), from.y(), to.x(), to.y());

// Every General of each kind in each units registry, kept as they are created: made from the registry the first
//  time it is asked (a loaded game's, whose units are made with no `Created`), so the aura never looks at every unit.
//  Those destroyed are dropped as they are found; whose each is is read as it is asked, so one captured goes with it.
const generalsIn = new WeakMap<object, Map<typeof GreatPerson, Set<Unit>>>();

const knownGenerals = (
  game: Pick<Game, 'units'>,
  Kind: typeof GreatPerson
): Set<Unit> => {
  let byKind = generalsIn.get(game.units);

  if (byKind === undefined) {
    byKind = new Map();
    generalsIn.set(game.units, byKind);
  }

  let generals = byKind.get(Kind);

  if (generals === undefined) {
    generals = new Set(
      game.units.entries().filter((unit: Unit): boolean => unit instanceof Kind)
    );
    byKind.set(Kind, generals);
  }

  return generals;
};

/** Notes `unit`, just created, if it is a General of `Kind`, so the aura finds it (`generalsOf`). */
export const noteGeneral = (
  unit: Unit,
  game: Pick<Game, 'units'>,
  Kind: typeof GreatPerson = GreatGeneral
): void => {
  if (unit instanceof Kind) {
    knownGenerals(game, Kind).add(unit);
  }
};

/** `player`'s Generals of `Kind` that are still in the game, from those noted: no scan of every unit. */
export const generalsOf = (
  player: Player,
  game: Pick<Game, 'units'>,
  Kind: typeof GreatPerson = GreatGeneral
): Unit[] => {
  const generals = knownGenerals(game, Kind),
    found: Unit[] = [];

  generals.forEach((general: Unit): void => {
    if (general.destroyed()) {
      generals.delete(general);

      return;
    }

    if (general.player() === player) {
      found.push(general);
    }
  });

  return found;
};

/**
 * Whether `general`'s aura can reach `unit` at all, wherever they are: the General on land (none from one aboard a
 *  ship), and `unit` a land unit on land, as a General is (a land General leads no ships or aircraft).
 */
export const inDomain = (unit: Unit, general: Unit): boolean =>
  general.tile().isLand() &&
  (!(general instanceof Land) ||
    (unit instanceof Land && unit.tile().isLand()));

/** Whether a Great General has been born to `player`: until one has, none of their units has an aura to look for. */
const bornTo = (
  player: Player,
  game: Pick<Game, 'extension'>,
  Kind: typeof GreatPerson
): boolean =>
  game.extension(greatPeopleBorn).count(player, typeNameOf(Kind)) > 0;

/**
 * The share of its attack or defence `unit` gains from the Great Generals of its player near it: the most any one
 *  gives (`GreatGeneralAura`) of those within range of it (`GreatGeneralAuraRange`, in moves: `stepsBetween`), so a unit has one aura however
 *  many are near. Only the player's living Generals are looked at (`generalsOf`), and only those whose domain it is in
 *  (`inDomain`). None for a great person, and none until a General has been born to its player.
 */
export const auraOf = (
  unit: Unit,
  game: Pick<Game, 'extension' | 'rules' | 'units'>,
  { Kind = GreatGeneral }: BirthOptions = {}
): number => {
  if (unit instanceof GreatPerson || !bornTo(unit.player(), game, Kind)) {
    return 0;
  }

  return generalsOf(unit.player(), game, Kind)
    .filter((general: Unit): boolean => inDomain(unit, general))
    .reduce((most: number, general: Unit): number => {
      const range = game.rules
        .process(GreatGeneralAuraRange, general)
        .find(
          (answer: unknown): answer is number =>
            typeof answer === 'number' && answer >= 0
        );

      if (
        range === undefined ||
        stepsBetween(general.tile(), unit.tile()) > range
      ) {
        return most;
      }

      const share = game.rules
        .process(GreatGeneralAura, unit, general)
        .find(
          (answer: unknown): answer is number =>
            typeof answer === 'number' && Number.isFinite(answer) && answer > 0
        );

      return Math.max(most, share ?? 0);
    }, 0);
};

/** Options for the aura. */
export interface AuraOptions extends BirthOptions {
  /** The rules' ids start `<prefix>:`. `base-great-general` without. */
  prefix?: string;
  /** How many tiles away a General's aura reaches: 2 without. */
  range?: number;
  /** The share of attack or defence it gives: 0.15 without. */
  share?: number;
}

/**
 * The Great General's aura: a `Strength` rule at `Low` priority, after the set's own multipliers (terrain, City Walls,
 *  a Fortress, fortifying), adding `auraOf` the attacker to its attack and of the defender to its defence; and the
 *  range and share as rules a glue can replace (`range` tiles, `share` of it).
 */
export const auraRules = (
  game: Pick<Game, 'extension' | 'rules' | 'units'>,
  {
    prefix = 'base-great-general',
    range = 2,
    share = 0.15,
    Kind = GreatGeneral,
  }: AuraOptions = {}
): (GreatGeneralAura | GreatGeneralAuraRange | Strength | UnitCreated)[] => [
  new UnitCreated(
    `${prefix}:unit/created/note-great-general`,
    new Effect((unit: Unit): void => noteGeneral(unit, game, Kind))
  ),
  new GreatGeneralAuraRange(
    `${prefix}:great-general/aura-range/default`,
    new Effect((): number => range)
  ),
  new GreatGeneralAura(
    `${prefix}:great-general/aura/default`,
    new Effect((): number => share)
  ),
  new Strength(
    `${prefix}:unit/strength/great-general-aura`,
    new Low(),
    new Effect(
      (
        attacker: Unit,
        defender: Unit,
        attack: Attack,
        defence: Defence
      ): void => {
        const attackerShare = auraOf(attacker, game, { Kind }),
          defenderShare = auraOf(defender, game, { Kind });

        if (attackerShare > 0) {
          attack.add(attack.value() * attackerShare, typeNameOf(Kind));
        }

        if (defenderShare > 0) {
          defence.add(defence.value() * defenderShare, typeNameOf(Kind));
        }
      }
    )
  ),
];

/**
 * A player whose points cover a General but who had no city to have it born in has it at the start of their turn, in
 *  their first city, once they have one (`checkForGreatGeneral`).
 */
export const birthRules = (
  game: GreatGeneralGame,
  {
    prefix = 'base-great-general',
    Kind = GreatGeneral,
  }: BirthOptions & {
    prefix?: string;
  } = {}
): TurnStart[] => [
  new TurnStart(
    `${prefix}:player/turn-start/great-general-birth`,
    new Effect((player: Player): void => {
      checkForGreatGeneral(player, null, game, { Kind });
    })
  ),
];

/** Options for `registerGreatGenerals`. */
export interface GreatGeneralOptions extends BattleRuleOptions {
  /** The numbers a battle's points come from (`pointsForOdds`). */
  points?: BattlePointsOptions;
  /** The numbers of the threshold (`greatGeneralThresholdRules`). */
  threshold?: GreatGeneralThresholdOptions['numbers'];
  /** The aura's range and share (`auraRules`). */
  aura?: Pick<AuraOptions, 'range' | 'share'>;
}

/**
 * Great Generals in `game`: each player's progress towards their next one, saved (`greatGeneralProgress`), with the
 *  count of those born (core-great-person's `greatPeopleBorn`) and the General's class, for a save to name; the points
 *  each battle that counts gives (`battleRules`, `battlePointsRules`); their own threshold, rising with each one born
 *  (`greatGeneralThresholdRules`); and their aura (`auraRules`). The General as a unit (what it can't do, how far it
 *  moves) is base-unit-action-great-person's `greatPersonUnitRules`, and the Citadel it builds base-great-improvement's.
 *  Importing this package registers nothing.
 */
export const registerGreatGenerals = (
  game: GreatGeneralGame,
  {
    prefix = 'base-great-general',
    points = {},
    threshold = {},
    aura = {},
    Kind = GreatGeneral,
    ...battle
  }: GreatGeneralOptions = {}
): void => {
  game.classes.register(GreatGeneralProgress, GreatPeopleBorn, Kind);

  game.rules.register(
    ...battleRules(game, { prefix, Kind, ...battle }),
    ...battlePointsRules({ prefix, ...points }),
    ...greatGeneralThresholdRules(game, { prefix, Kind, numbers: threshold }),
    ...birthRules(game, { prefix, Kind }),
    ...auraRules(game, { prefix, Kind, ...aura })
  );
};

export default registerGreatGenerals;
