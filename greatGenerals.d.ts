import { Attack, Defence } from '@civ-clone/core-unit/Yields';
import Action from '@civ-clone/core-unit/Action';
import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import GreatGeneralAura from './Rules/GreatGeneralAura';
import GreatGeneralAuraRange from './Rules/GreatGeneralAuraRange';
import GreatGeneralBattlePoints from './Rules/GreatGeneralBattlePoints';
import GreatPerson from '@civ-clone/core-great-person/GreatPerson';
import GreatPersonThreshold from '@civ-clone/core-great-person/Rules/GreatPersonThreshold';
import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import Strength from '@civ-clone/core-unit/Rules/Strength';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import { civ4ThresholdAfter } from '@civ-clone/core-great-person/styles';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import UnitCreated from '@civ-clone/core-unit/Rules/Created';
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
export declare const BATTLE = 'battle';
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
export declare const attackStrengths: (
  ruleRegistry: Game['rules'],
  BattleStrength?: BattleStrengthType | null
) => BattleStrengths;
/** The defeat came from a battle: `action` is one side's attack on the other. */
export declare const isBattle: (
  loser: Unit,
  winner: Unit,
  action?: Action
) => boolean;
/**
 * The chance `winner` had of winning, as its share of the two strengths the battle was fought at (`strengths`, asked
 *  attacker first): 1 against 1 is a half, 1 against 2 a third. Even, where both are nothing.
 */
export declare const oddsOf: (
  winner: Unit,
  loser: Unit,
  action: Action,
  strengths: BattleStrengths
) => number;
/**
 * Whether `unit` is one a win over counts towards a Great General: one that can fight, so no `NonCombatant` (a
 *  Caravan, a Diplomat), no great person and nothing with no attack of its own (Settlers, a Transport).
 */
export declare const isCombatUnit: (unit: Unit) => boolean;
/**
 * Whether `winner`'s win over `loser` in `action` counts towards a Great General: a battle, won by a unit that isn't a
 *  great person, over a combat unit (`isCombatUnit`) of a player `winner`'s has met and is at war with (no peace or
 *  ceasefire: base-diplomacy's `atWar`), neither of them the barbarians.
 */
export declare const countsForGreatGeneral: (
  winner: Unit,
  loser: Unit,
  action: Action | undefined,
  game: Pick<Game, 'interactions'>
) => boolean;
/** Whether the last battle `unit` won counted towards a Great General (`countsForGreatGeneral`). */
export declare const battleCounted: (unit: Unit) => boolean;
/**
 * How many points `winner` earns for its win over `loser`, at `odds`: the first `GreatGeneralBattlePoints` answer that
 *  is a number of 0 or more, else none.
 */
export declare const battlePointsOf: (
  winner: Unit,
  loser: Unit,
  odds: number,
  action: Action,
  game: Pick<Game, 'rules'>
) => number;
/**
 * The points a win at `odds` is worth: `even` at even odds, scaled by the loser's strength over the winner's (twice as
 *  much at a third, half as much at two thirds), and never more than `cap` times `even`. A win as the defender is worth
 *  `defending` of that. So throwing weak units at a strong defender earns it little each time.
 */
export declare const pointsForOdds: (
  odds: number,
  attacked: boolean,
  { even, cap, defending }?: BattlePointsOptions
) => number;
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
export declare const battlePointsRules: ({
  prefix,
  ...numbers
}?: BattlePointsOptions & {
  prefix?: string | undefined;
}) => GreatGeneralBattlePoints[];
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
export declare const greatGeneralThresholdRules: (
  game: Pick<Game, 'extension'>,
  { prefix, Kind, numbers }?: GreatGeneralThresholdOptions
) => GreatPersonThreshold[];
/** `player`'s points towards their next Great General. */
export declare const greatGeneralPointsOf: (
  player: Player,
  game: Pick<Game, 'extension'>
) => number;
/**
 * Where `player`'s next Great General is born, near `near`: there, if `here` (a winner that may have it born with it,
 *  `mayBeBornWith`) and it is land with no city or unit of another player on it; otherwise in the city of theirs
 *  nearest it, in moves (`stepsBetween`). With the city it is born in or nearest. `null` for a player with no city:
 *  their points wait.
 */
export declare const birthplaceOf: (
  player: Player,
  near: Tile | null,
  game: Pick<Game, 'cities' | 'units'>,
  {
    here,
  }?: {
    here?: boolean | undefined;
  }
) => [Tile, City] | null;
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
export declare const checkForGreatGeneral: (
  player: Player,
  near: Tile | null,
  game: GreatGeneralGame,
  { Kind, here }?: BirthOptions
) => GreatPerson | null;
/** The most Great Generals one player is given at once, however many their points cover. */
export declare const MOST_AT_ONCE = 10;
/**
 * Adds `points` from `source` to `player`'s progress towards their next Great General, earned at `tile`, processes
 *  `GreatGeneralPointsEarned`, and gives them a General if it is full (`checkForGreatGeneral`), born near `tile`.
 *  Nothing for the barbarians, or for no points. Returns the General born, or `null`.
 */
export declare const earnGreatGeneralPoints: (
  player: Player,
  points: number,
  source: string,
  tile: Tile | null,
  game: GreatGeneralGame,
  options?: BirthOptions
) => GreatPerson | null;
/**
 * The winner's odds at the strengths a battle was fought at, as base-unit-action-attack's `BattleFought` gives them:
 *  `attack` the attacker's, `defence` the defender's. `null` unless both are numbers.
 */
export declare const foughtOddsOf: (
  winner: Unit,
  action: Action,
  attack: unknown,
  defence: unknown
) => number | null;
/**
 * What a battle's winner earns: it notes whether the battle counted (`battleCounted`), and for one that does
 *  (`countsForGreatGeneral`), its `GreatGeneralBattlePoints` at the odds the winner had, for the winner's player, at
 *  the winner's tile. The odds are those at the strengths the battle says it was fought at (`attack` and `defence`, as
 *  `BattleFought` gives them: `foughtOddsOf`) where it gives them and `useFought()` says so, otherwise `oddsOf` at
 *  `strengths` (as the `Defeated` rule, which is given none, always works them out).
 */
export declare const battleWon: (
  game: GreatGeneralGame,
  strengths: BattleStrengths,
  options?: BirthOptions,
  useFought?: () => boolean
) => (
  winner: Unit,
  loser: Unit,
  action: Action,
  attack?: number,
  defence?: number
) => void;
/**
 * Whether a General may be born where `winner` stands: a land unit still standing there (not an aircraft, nor a unit
 *  used up in the attack). Otherwise it is born in the nearest city.
 */
export declare const mayBeBornWith: (winner: Unit) => boolean;
/** Where the `Defeated` rule goes where a game has no `BattleFought`: ahead of every `High` rule, by default. */
export declare const AHEAD_OF_HIGH: number;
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
export declare const battleRules: (
  game: GreatGeneralGame,
  {
    prefix,
    BattleFought,
    before,
    BattleStrength,
    strengths,
    Kind,
    useFought,
  }?: BattleRuleOptions
) => Rule[];
/** How many moves from one tile to the next it takes to get from `from` to `to`: the topology's `steps`. */
export declare const stepsBetween: (from: Tile, to: Tile) => number;
/** Notes `unit`, just created, if it is a General of `Kind`, so the aura finds it (`generalsOf`). */
export declare const noteGeneral: (
  unit: Unit,
  game: Pick<Game, 'units'>,
  Kind?: typeof GreatPerson
) => void;
/** `player`'s Generals of `Kind` that are still in the game, from those noted: no scan of every unit. */
export declare const generalsOf: (
  player: Player,
  game: Pick<Game, 'units'>,
  Kind?: typeof GreatPerson
) => Unit[];
/**
 * Whether `general`'s aura can reach `unit` at all, wherever they are: the General on land (none from one aboard a
 *  ship), and `unit` a land unit on land, as a General is (a land General leads no ships or aircraft).
 */
export declare const inDomain: (unit: Unit, general: Unit) => boolean;
/**
 * The share of its attack or defence `unit` gains from the Great Generals of its player near it: the most any one
 *  gives (`GreatGeneralAura`) of those within range of it (`GreatGeneralAuraRange`, in moves: `stepsBetween`), so a unit has one aura however
 *  many are near. Only the player's living Generals are looked at (`generalsOf`), and only those whose domain it is in
 *  (`inDomain`). None for a great person, and none until a General has been born to its player.
 */
export declare const auraOf: (
  unit: Unit,
  game: Pick<Game, 'extension' | 'rules' | 'units'>,
  { Kind }?: BirthOptions
) => number;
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
export declare const auraRules: (
  game: Pick<Game, 'extension' | 'rules' | 'units'>,
  { prefix, range, share, Kind }?: AuraOptions
) => (GreatGeneralAura | GreatGeneralAuraRange | Strength | UnitCreated)[];
/**
 * A player whose points cover a General but who had no city to have it born in has it at the start of their turn, in
 *  their first city, once they have one (`checkForGreatGeneral`).
 */
export declare const birthRules: (
  game: GreatGeneralGame,
  {
    prefix,
    Kind,
  }?: BirthOptions & {
    prefix?: string | undefined;
  }
) => TurnStart[];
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
export declare const registerGreatGenerals: (
  game: GreatGeneralGame,
  { prefix, points, threshold, aura, Kind, ...battle }?: GreatGeneralOptions
) => void;
export default registerGreatGenerals;
