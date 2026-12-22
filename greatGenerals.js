"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerGreatGenerals = exports.birthRules = exports.auraRules = exports.auraOf = exports.inDomain = exports.generalsOf = exports.noteGeneral = exports.stepsBetween = exports.battleRules = exports.AHEAD_OF_HIGH = exports.mayBeBornWith = exports.battleWon = exports.foughtOddsOf = exports.earnGreatGeneralPoints = exports.MOST_AT_ONCE = exports.checkForGreatGeneral = exports.birthplaceOf = exports.greatGeneralPointsOf = exports.greatGeneralThresholdRules = exports.battlePointsRules = exports.pointsForOdds = exports.battlePointsOf = exports.battleCounted = exports.countsForGreatGeneral = exports.isCombatUnit = exports.oddsOf = exports.isBattle = exports.attackStrengths = exports.BATTLE = void 0;
const GreatGeneralProgress_1 = require("./GreatGeneralProgress");
const Before_1 = require("@civ-clone/core-rule/Priorities/Before");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Defeated_1 = require("@civ-clone/core-unit/Rules/Defeated");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const GreatGeneral_1 = require("@civ-clone/core-great-person/GreatGeneral");
const GreatGeneralAura_1 = require("./Rules/GreatGeneralAura");
const GreatGeneralAuraRange_1 = require("./Rules/GreatGeneralAuraRange");
const GreatGeneralBattlePoints_1 = require("./Rules/GreatGeneralBattlePoints");
const GreatGeneralPointsEarned_1 = require("./Rules/GreatGeneralPointsEarned");
const GreatPerson_1 = require("@civ-clone/core-great-person/GreatPerson");
const GreatPersonBorn_1 = require("@civ-clone/core-great-person/Rules/GreatPersonBorn");
const GreatPersonThreshold_1 = require("@civ-clone/core-great-person/Rules/GreatPersonThreshold");
const High_1 = require("@civ-clone/core-rule/Priorities/High");
const Low_1 = require("@civ-clone/core-rule/Priorities/Low");
const NonCombatant_1 = require("@civ-clone/base-unit-trait-non-combatant/NonCombatant");
const Priority_1 = require("@civ-clone/core-rule/Priority");
const Strength_1 = require("@civ-clone/core-unit/Rules/Strength");
const standing_1 = require("@civ-clone/base-diplomacy/lib/standing");
const styles_1 = require("@civ-clone/core-great-person/styles");
const GreatPeopleBorn_1 = require("@civ-clone/core-great-person/GreatPeopleBorn");
const Land_1 = require("@civ-clone/base-unit-type-land/Land");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
const Created_1 = require("@civ-clone/core-unit/Rules/Created");
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
const strength_1 = require("@civ-clone/core-unit/strength");
const greatPeople_1 = require("@civ-clone/core-great-person/greatPeople");
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
/** Where points come from in this package: a battle won. Glue packages name their own (`experience`). */
exports.BATTLE = 'battle';
/**
 * The strengths of a battle as base-unit-action-attack's single roll fights it: `strength`'s attack and defence (the
 *  set's `Strength` rules: terrain, City Walls, fortifying, the aura), then its `BattleStrength` rules where given
 *  (the fight's own handicaps), and the attack times `min(1, moves)`. Asked before the attacker spends its moves. A
 *  game that fights with base-combat-rounds passes its `roundsStrengths` instead. These are the odds as the battle was
 *  set up, nothing more: the points depend on them alone, never on how the roll went.
 */
const attackStrengths = (ruleRegistry, BattleStrength = null) => (attacker, defender) => {
    const [attack, defence] = (0, strength_1.default)(attacker, defender, ruleRegistry);
    if (BattleStrength !== null) {
        ruleRegistry.process(BattleStrength, attacker, defender, attack, defence);
    }
    return [
        attack.value() * Math.min(1, attacker.moves().value()),
        defence.value(),
    ];
};
exports.attackStrengths = attackStrengths;
/** The defeat came from a battle: `action` is one side's attack on the other. */
const isBattle = (loser, winner, action) => action !== undefined && (action.unit() === winner || action.unit() === loser);
exports.isBattle = isBattle;
/**
 * The chance `winner` had of winning, as its share of the two strengths the battle was fought at (`strengths`, asked
 *  attacker first): 1 against 1 is a half, 1 against 2 a third. Even, where both are nothing.
 */
const oddsOf = (winner, loser, action, strengths) => {
    const attacked = action.unit() === winner, [attack, defence] = attacked
        ? strengths(winner, loser, action)
        : strengths(loser, winner, action), won = Math.max(0, attacked ? attack : defence), lost = Math.max(0, attacked ? defence : attack);
    return won + lost > 0 ? won / (won + lost) : 0.5;
};
exports.oddsOf = oddsOf;
/**
 * Whether `unit` is one a win over counts towards a Great General: one that can fight, so no `NonCombatant` (a
 *  Caravan, a Diplomat), no great person and nothing with no attack of its own (Settlers, a Transport).
 */
const isCombatUnit = (unit) => !(unit instanceof GreatPerson_1.default) &&
    !unit.hasTrait(NonCombatant_1.default) &&
    unit.attack().value() > 0;
exports.isCombatUnit = isCombatUnit;
/**
 * Whether `winner`'s win over `loser` in `action` counts towards a Great General: a battle, won by a unit that isn't a
 *  great person, over a combat unit (`isCombatUnit`) of a player `winner`'s has met and is at war with (no peace or
 *  ceasefire: base-diplomacy's `atWar`), neither of them the barbarians.
 */
const countsForGreatGeneral = (winner, loser, action, game) => (0, exports.isBattle)(loser, winner, action) &&
    !(winner instanceof GreatPerson_1.default) &&
    (0, exports.isCombatUnit)(loser) &&
    !(0, isBarbarian_1.default)(winner.player()) &&
    !(0, isBarbarian_1.default)(loser.player()) &&
    (0, standing_1.atWar)({ interactionRegistry: game.interactions }, winner.player(), loser.player());
exports.countsForGreatGeneral = countsForGreatGeneral;
// Each unit's last battle won, and whether it counted: `battleCounted` lets a glue package that counts something else
//  of the same battle (the experience it gave) ask, as what it hears may not say who lost.
const lastCounted = new WeakMap();
/** Whether the last battle `unit` won counted towards a Great General (`countsForGreatGeneral`). */
const battleCounted = (unit) => lastCounted.get(unit) === true;
exports.battleCounted = battleCounted;
/**
 * How many points `winner` earns for its win over `loser`, at `odds`: the first `GreatGeneralBattlePoints` answer that
 *  is a number of 0 or more, else none.
 */
const battlePointsOf = (winner, loser, odds, action, game) => {
    var _a;
    return (_a = game.rules
        .process(GreatGeneralBattlePoints_1.default, winner, loser, odds, action)
        .find((points) => typeof points === 'number' && Number.isFinite(points) && points >= 0)) !== null && _a !== void 0 ? _a : 0;
};
exports.battlePointsOf = battlePointsOf;
/**
 * The points a win at `odds` is worth: `even` at even odds, scaled by the loser's strength over the winner's (twice as
 *  much at a third, half as much at two thirds), and never more than `cap` times `even`. A win as the defender is worth
 *  `defending` of that. So throwing weak units at a strong defender earns it little each time.
 */
const pointsForOdds = (odds, attacked, { even = 1, cap = 3, defending = 1 } = {}) => (odds > 0 ? Math.min(cap, (1 - odds) / odds) : cap) *
    even *
    (attacked ? 1 : defending);
exports.pointsForOdds = pointsForOdds;
/** The `GreatGeneralBattlePoints` rule giving `pointsForOdds`. */
const battlePointsRules = ({ prefix = 'base-great-general', ...numbers } = {}) => [
    new GreatGeneralBattlePoints_1.default(`${prefix}:great-general/battle-points/odds`, new Effect_1.default((winner, loser, odds, action) => (0, exports.pointsForOdds)(odds, action.unit() === winner, numbers))),
];
exports.battlePointsRules = battlePointsRules;
/**
 * The points a player's next Great General takes: core-great-person's `civ4ThresholdAfter` of the Generals born to
 *  them alone (`first`, `step`, `until`, `after`), so a General born makes the next cost more and no other kind does,
 *  whichever style the other kinds use. Civilization V's 100 more each time is `{ step: 100, until: Infinity }`.
 */
const greatGeneralThresholdRules = (game, { prefix = 'base-great-general', Kind = GreatGeneral_1.default, numbers = {}, } = {}) => [
    new GreatPersonThreshold_1.default(`${prefix}:great-person/threshold/great-general`, new Criterion_1.default((player, Asked) => (0, styles_1.isKindOf)(Asked, Kind)), new Effect_1.default((player) => (0, styles_1.civ4ThresholdAfter)(game.extension(GreatPeopleBorn_1.greatPeopleBorn).count(player, (0, DataObject_1.typeNameOf)(Kind)), numbers))),
];
exports.greatGeneralThresholdRules = greatGeneralThresholdRules;
/** `player`'s points towards their next Great General. */
const greatGeneralPointsOf = (player, game) => game.extension(GreatGeneralProgress_1.greatGeneralProgress).points(player);
exports.greatGeneralPointsOf = greatGeneralPointsOf;
/**
 * Where `player`'s next Great General is born, near `near`: there, if `here` (a winner that may have it born with it,
 *  `mayBeBornWith`) and it is land with no city or unit of another player on it; otherwise in the city of theirs
 *  nearest it, in moves (`stepsBetween`). With the city it is born in or nearest. `null` for a player with no city:
 *  their points wait.
 */
const birthplaceOf = (player, near, game, { here = true } = {}) => {
    const cities = game.cities.getByPlayer(player);
    if (cities.length === 0) {
        return null;
    }
    if (near === null) {
        return [cities[0].tile(), cities[0]];
    }
    const [nearest] = [...cities].sort((a, b) => (0, exports.stepsBetween)(a.tile(), near) - (0, exports.stepsBetween)(b.tile(), near)), there = game.cities.getByTile(near), free = here &&
        near.isLand() &&
        (there === null || there.player() === player) &&
        game.units
            .getByTile(near)
            .every((unit) => unit.destroyed() || unit.player() === player);
    return free ? [near, there !== null && there !== void 0 ? there : nearest] : [nearest.tile(), nearest];
};
exports.birthplaceOf = birthplaceOf;
/**
 * Gives `player` a Great General, if their points reach the threshold (core-great-person's `thresholdOf`, so a
 *  `GreatPersonThreshold` rule for the kind is needed: `greatGeneralThresholdRules`), born near `near`
 *  (`birthplaceOf`) with no home city, and counted as born to them. Points over the threshold stay. Then the
 *  `GreatPersonBorn` rules are processed, with the city it was born in or nearest. As many as the points cover, each
 *  raising the threshold of the next (at most `MOST_AT_ONCE`); none for the barbarians or for a player with no city,
 *  whose points wait (`birthRules` looks again each turn). Returns the first General born, or `null`.
 */
const checkForGreatGeneral = (player, near, game, { Kind = GreatGeneral_1.default, here = true } = {}) => {
    if ((0, isBarbarian_1.default)(player)) {
        return null;
    }
    const progress = game.extension(GreatGeneralProgress_1.greatGeneralProgress).getByPlayer(player);
    let first = null;
    // As many as the points cover, each raising the next one's threshold; never more than `MOST_AT_ONCE`.
    for (let born = 0; progress !== null && born < exports.MOST_AT_ONCE; born++) {
        const threshold = (0, greatPeople_1.thresholdOf)(player, Kind, game);
        if (!Number.isFinite(threshold) ||
            threshold <= 0 ||
            progress.points() < threshold) {
            break;
        }
        const birthplace = (0, exports.birthplaceOf)(player, near, game, { here });
        if (birthplace === null) {
            break;
        }
        const [tile, city] = birthplace;
        progress.setPoints(progress.points() - threshold);
        game.extension(GreatPeopleBorn_1.greatPeopleBorn).forPlayer(player).add((0, DataObject_1.typeNameOf)(Kind));
        const general = new Kind(null, player, tile, game.rules);
        game.rules.process(GreatPersonBorn_1.default, general, city);
        first !== null && first !== void 0 ? first : (first = general);
    }
    return first;
};
exports.checkForGreatGeneral = checkForGreatGeneral;
/** The most Great Generals one player is given at once, however many their points cover. */
exports.MOST_AT_ONCE = 10;
/**
 * Adds `points` from `source` to `player`'s progress towards their next Great General, earned at `tile`, processes
 *  `GreatGeneralPointsEarned`, and gives them a General if it is full (`checkForGreatGeneral`), born near `tile`.
 *  Nothing for the barbarians, or for no points. Returns the General born, or `null`.
 */
const earnGreatGeneralPoints = (player, points, source, tile, game, options = {}) => {
    if ((0, isBarbarian_1.default)(player) || !(points > 0)) {
        return null;
    }
    game.extension(GreatGeneralProgress_1.greatGeneralProgress).forPlayer(player).add(points, source);
    game.rules.process(GreatGeneralPointsEarned_1.default, player, points, source, tile);
    return (0, exports.checkForGreatGeneral)(player, tile, game, options);
};
exports.earnGreatGeneralPoints = earnGreatGeneralPoints;
/**
 * The winner's odds at the strengths a battle was fought at, as base-unit-action-attack's `BattleFought` gives them:
 *  `attack` the attacker's, `defence` the defender's. `null` unless both are numbers.
 */
const foughtOddsOf = (winner, action, attack, defence) => {
    if (typeof attack !== 'number' ||
        typeof defence !== 'number' ||
        !Number.isFinite(attack) ||
        !Number.isFinite(defence)) {
        return null;
    }
    const attacked = action.unit() === winner, won = Math.max(0, attacked ? attack : defence), lost = Math.max(0, attacked ? defence : attack);
    return won + lost > 0 ? won / (won + lost) : 0.5;
};
exports.foughtOddsOf = foughtOddsOf;
/**
 * What a battle's winner earns: it notes whether the battle counted (`battleCounted`), and for one that does
 *  (`countsForGreatGeneral`), its `GreatGeneralBattlePoints` at the odds the winner had, for the winner's player, at
 *  the winner's tile. The odds are those at the strengths the battle says it was fought at (`attack` and `defence`, as
 *  `BattleFought` gives them: `foughtOddsOf`) where it gives them and `useFought()` says so, otherwise `oddsOf` at
 *  `strengths` (as the `Defeated` rule, which is given none, always works them out).
 */
const battleWon = (game, strengths, options = {}, useFought = () => true) => (winner, loser, action, attack, defence) => {
    // Each battle once, where a game has both rules (`battleRules`).
    if (counted.has(action)) {
        return;
    }
    counted.add(action);
    const counts = (0, exports.countsForGreatGeneral)(winner, loser, action, game);
    lastCounted.set(winner, counts);
    if (!counts) {
        return;
    }
    const fought = useFought()
        ? (0, exports.foughtOddsOf)(winner, action, attack, defence)
        : null, odds = fought !== null && fought !== void 0 ? fought : (0, exports.oddsOf)(winner, loser, action, strengths), points = (0, exports.battlePointsOf)(winner, loser, odds, action, game);
    (0, exports.earnGreatGeneralPoints)(winner.player(), points, exports.BATTLE, winner.tile(), game, { ...options, here: (0, exports.mayBeBornWith)(winner) });
};
exports.battleWon = battleWon;
/**
 * Whether a General may be born where `winner` stands: a land unit still standing there (not an aircraft, nor a unit
 *  used up in the attack). Otherwise it is born in the nearest city.
 */
const mayBeBornWith = (winner) => winner instanceof Land_1.default && !winner.destroyed() && winner.tile().isLand();
exports.mayBeBornWith = mayBeBornWith;
// The battles counted, by their action: each once, whether `BattleFought` or the `Defeated` rule hears it first.
const counted = new WeakSet();
/** Where the `Defeated` rule goes where a game has no `BattleFought`: ahead of every `High` rule, by default. */
exports.AHEAD_OF_HIGH = new High_1.default().value() - 1;
/**
 * The rules counting each battle's points towards a Great General (`battleWon`): a `BattleFought` rule where the
 *  game's sets have one, which comes before any `Defeated` rule, and a `Defeated` rule for a battle that runs ahead of
 *  the set's own (`before`), so the odds are read while both units are as they fought. Both, so a `BattleFought` from
 *  a copy the sets don't use, which is never processed, loses nothing: each battle is counted once, by whichever hears
 *  it first.
 */
const battleRules = (game, { prefix = 'base-great-general', BattleFought = null, before, BattleStrength = null, strengths = (0, exports.attackStrengths)(game.rules, BattleStrength), Kind, useFought, } = {}) => {
    const won = (0, exports.battleWon)(game, strengths, { Kind }, useFought);
    return [
        ...(BattleFought === null
            ? []
            : [
                new BattleFought(`${prefix}:unit/battle-fought/great-general-points`, new Effect_1.default((winner, loser, action, attack, defence) => won(winner, loser, action, attack, defence))),
            ]),
        new Defeated_1.default(`${prefix}:unit/defeated/great-general-points`, before === undefined
            ? new Priority_1.default(exports.AHEAD_OF_HIGH)
            : new Before_1.default(before, exports.AHEAD_OF_HIGH), new Criterion_1.default(exports.isBattle), new Effect_1.default((loser, winner, action) => won(winner, loser, action))),
    ];
};
exports.battleRules = battleRules;
/** How many moves from one tile to the next it takes to get from `from` to `to`: the topology's `steps`. */
const stepsBetween = (from, to) => from.map().topology().steps(from.x(), from.y(), to.x(), to.y());
exports.stepsBetween = stepsBetween;
// Every General of each kind in each units registry, kept as they are created: made from the registry the first
//  time it is asked (a loaded game's, whose units are made with no `Created`), so the aura never looks at every unit.
//  Those destroyed are dropped as they are found; whose each is is read as it is asked, so one captured goes with it.
const generalsIn = new WeakMap();
const knownGenerals = (game, Kind) => {
    let byKind = generalsIn.get(game.units);
    if (byKind === undefined) {
        byKind = new Map();
        generalsIn.set(game.units, byKind);
    }
    let generals = byKind.get(Kind);
    if (generals === undefined) {
        generals = new Set(game.units.entries().filter((unit) => unit instanceof Kind));
        byKind.set(Kind, generals);
    }
    return generals;
};
/** Notes `unit`, just created, if it is a General of `Kind`, so the aura finds it (`generalsOf`). */
const noteGeneral = (unit, game, Kind = GreatGeneral_1.default) => {
    if (unit instanceof Kind) {
        knownGenerals(game, Kind).add(unit);
    }
};
exports.noteGeneral = noteGeneral;
/** `player`'s Generals of `Kind` that are still in the game, from those noted: no scan of every unit. */
const generalsOf = (player, game, Kind = GreatGeneral_1.default) => {
    const generals = knownGenerals(game, Kind), found = [];
    generals.forEach((general) => {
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
exports.generalsOf = generalsOf;
/**
 * Whether `general`'s aura can reach `unit` at all, wherever they are: the General on land (none from one aboard a
 *  ship), and `unit` a land unit on land, as a General is (a land General leads no ships or aircraft).
 */
const inDomain = (unit, general) => general.tile().isLand() &&
    (!(general instanceof Land_1.default) ||
        (unit instanceof Land_1.default && unit.tile().isLand()));
exports.inDomain = inDomain;
/** Whether a Great General has been born to `player`: until one has, none of their units has an aura to look for. */
const bornTo = (player, game, Kind) => game.extension(GreatPeopleBorn_1.greatPeopleBorn).count(player, (0, DataObject_1.typeNameOf)(Kind)) > 0;
/**
 * The share of its attack or defence `unit` gains from the Great Generals of its player near it: the most any one
 *  gives (`GreatGeneralAura`) of those within range of it (`GreatGeneralAuraRange`, in moves: `stepsBetween`), so a unit has one aura however
 *  many are near. Only the player's living Generals are looked at (`generalsOf`), and only those whose domain it is in
 *  (`inDomain`). None for a great person, and none until a General has been born to its player.
 */
const auraOf = (unit, game, { Kind = GreatGeneral_1.default } = {}) => {
    if (unit instanceof GreatPerson_1.default || !bornTo(unit.player(), game, Kind)) {
        return 0;
    }
    return (0, exports.generalsOf)(unit.player(), game, Kind)
        .filter((general) => (0, exports.inDomain)(unit, general))
        .reduce((most, general) => {
        const range = game.rules
            .process(GreatGeneralAuraRange_1.default, general)
            .find((answer) => typeof answer === 'number' && answer >= 0);
        if (range === undefined ||
            (0, exports.stepsBetween)(general.tile(), unit.tile()) > range) {
            return most;
        }
        const share = game.rules
            .process(GreatGeneralAura_1.default, unit, general)
            .find((answer) => typeof answer === 'number' && Number.isFinite(answer) && answer > 0);
        return Math.max(most, share !== null && share !== void 0 ? share : 0);
    }, 0);
};
exports.auraOf = auraOf;
/**
 * The Great General's aura: a `Strength` rule at `Low` priority, after the set's own multipliers (terrain, City Walls,
 *  a Fortress, fortifying), adding `auraOf` the attacker to its attack and of the defender to its defence; and the
 *  range and share as rules a glue can replace (`range` tiles, `share` of it).
 */
const auraRules = (game, { prefix = 'base-great-general', range = 2, share = 0.15, Kind = GreatGeneral_1.default, } = {}) => [
    new Created_1.default(`${prefix}:unit/created/note-great-general`, new Effect_1.default((unit) => (0, exports.noteGeneral)(unit, game, Kind))),
    new GreatGeneralAuraRange_1.default(`${prefix}:great-general/aura-range/default`, new Effect_1.default(() => range)),
    new GreatGeneralAura_1.default(`${prefix}:great-general/aura/default`, new Effect_1.default(() => share)),
    new Strength_1.default(`${prefix}:unit/strength/great-general-aura`, new Low_1.default(), new Effect_1.default((attacker, defender, attack, defence) => {
        const attackerShare = (0, exports.auraOf)(attacker, game, { Kind }), defenderShare = (0, exports.auraOf)(defender, game, { Kind });
        if (attackerShare > 0) {
            attack.add(attack.value() * attackerShare, (0, DataObject_1.typeNameOf)(Kind));
        }
        if (defenderShare > 0) {
            defence.add(defence.value() * defenderShare, (0, DataObject_1.typeNameOf)(Kind));
        }
    })),
];
exports.auraRules = auraRules;
/**
 * A player whose points cover a General but who had no city to have it born in has it at the start of their turn, in
 *  their first city, once they have one (`checkForGreatGeneral`).
 */
const birthRules = (game, { prefix = 'base-great-general', Kind = GreatGeneral_1.default, } = {}) => [
    new TurnStart_1.default(`${prefix}:player/turn-start/great-general-birth`, new Effect_1.default((player) => {
        (0, exports.checkForGreatGeneral)(player, null, game, { Kind });
    })),
];
exports.birthRules = birthRules;
/**
 * Great Generals in `game`: each player's progress towards their next one, saved (`greatGeneralProgress`), with the
 *  count of those born (core-great-person's `greatPeopleBorn`) and the General's class, for a save to name; the points
 *  each battle that counts gives (`battleRules`, `battlePointsRules`); their own threshold, rising with each one born
 *  (`greatGeneralThresholdRules`); and their aura (`auraRules`). The General as a unit (what it can't do, how far it
 *  moves) is base-unit-action-great-person's `greatPersonUnitRules`, and the Citadel it builds base-great-improvement's.
 *  Importing this package registers nothing.
 */
const registerGreatGenerals = (game, { prefix = 'base-great-general', points = {}, threshold = {}, aura = {}, Kind = GreatGeneral_1.default, ...battle } = {}) => {
    game.classes.register(GreatGeneralProgress_1.default, GreatPeopleBorn_1.default, Kind);
    game.rules.register(...(0, exports.battleRules)(game, { prefix, Kind, ...battle }), ...(0, exports.battlePointsRules)({ prefix, ...points }), ...(0, exports.greatGeneralThresholdRules)(game, { prefix, Kind, numbers: threshold }), ...(0, exports.birthRules)(game, { prefix, Kind }), ...(0, exports.auraRules)(game, { prefix, Kind, ...aura }));
};
exports.registerGreatGenerals = registerGreatGenerals;
exports.default = exports.registerGreatGenerals;
//# sourceMappingURL=greatGenerals.js.map