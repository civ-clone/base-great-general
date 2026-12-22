# base-great-general

Great Generals for [civ-clone](https://civ.one), for any set's glue to build on: points from battles, a General when a
player has enough, and the General's aura. Importing it registers nothing.

## Points from battles

- **Which battles count** (`countsForGreatGeneral`): a battle won by a unit that isn't a great person, over a combat
  unit (`isCombatUnit`: not `NonCombatant`, not a great person, with an attack of its own, so no Settlers, Caravans or
  Diplomats) of a player the winner's has met and is at war with (no peace or ceasefire: base-diplomacy's `atWar`).
  Neither side may be the barbarians. Attacking and defending wins both count.
- **The odds** (`oddsOf`): the winner's share of the two strengths the battle was fought at, worked out as
  base-unit-veteran-promotion does: `attackStrengths` (core-unit's `strength`, with the set's `Strength` rules, then
  base-unit-action-attack's `BattleStrength` rules where given, the attack times `min(1, moves)`) for the single roll,
  or base-combat-rounds' `roundsStrengths`, which a set fighting in rounds passes as `strengths` (it has the set's
  `CombatModifiers`, not `BattleStrength`). Where base-unit-action-attack's `BattleFought` gives the strengths the
  battle was fought at (`attack`, `defence`), those are used instead (`foughtOddsOf`), unless `useFought()` says no, as
  a set fighting in rounds does, its resolver not reporting its modifiers; the `Defeated` rule always works them out.
  **The points depend on these odds alone**: how the roll went, the hit
  points left and the firepower don't count, so they are nominal odds, not the chance the resolver really gave.
- **How many points** (`GreatGeneralBattlePoints [winner, loser, odds, action] → number`, the first answer of 0 or
  more): by default `pointsForOdds`, `even` (1) at even odds, times the loser's strength over the winner's, never more
  than `cap` (3) times `even`, and `defending` (all of it) for a defender's win. A win at a third of the loser's
  strength is worth 2, at a quarter or less 3, and a defender of 4 beating an attacker of 1 earns a quarter, so throwing
  weak units at a strong defender earns it little. (Named for the battle, as core-great-person's `GreatGeneralPoints` is
  the yield.)
- **When they are counted** (`battleRules`): base-unit-action-attack's `BattleFought` is processed once a battle is
  decided and before the loser is `Defeated`, so a game whose sets have it passes it (`BattleFought`), and the points
  are counted then. A `Defeated` rule counts them too, placed straight before the `Defeated` rule named `before` (the
  first that changes either unit, as a set's veteran promotion does), or else just ahead of `High` (`AHEAD_OF_HIGH`),
  where the sets' own come no earlier. Both are registered, so a `BattleFought` from a copy of
  base-unit-action-attack the sets don't use loses nothing; each battle (its action) is counted once, by whichever
  hears it first.
- Each player's points, and all they have earned by source, are saved (`base-great-general:progress`,
  `greatGeneralProgress`). `earnGreatGeneralPoints(player, points, source, tile, game)` adds points from elsewhere, such
  as a glue package's `experience`, and `battleCounted(unit)` says whether the last battle a unit won counted, for one
  that hears of the same battle without its loser. `GreatGeneralPointsEarned [player, points, source, tile]` is
  processed for each.

## The General

- **Threshold** (`greatGeneralThresholdRules`): a `GreatPersonThreshold` rule for the General's kind alone, from
  core-great-person's `civ4ThresholdAfter` of the Generals born to the player, so each one born makes the next cost
  more, whatever style the other kinds use, and no other kind does.
- **Birth** (`checkForGreatGeneral`): when a player's points reach it, a General is born with no home city where the
  winner stood, if the winner is a land unit still standing there (`mayBeBornWith`: not an aircraft) and that is land
  with no other player's city or units on it, or else in the player's city nearest it in moves (`birthplaceOf`), and counted with
  core-great-person's `greatPeopleBorn`. As many are born as the points cover, each raising the next threshold (at most
  `MOST_AT_ONCE`); points over stay. `GreatPersonBorn` is processed with the city it was born in or nearest. A player
  with no city keeps their points, and has the General at the start of the first turn they have one (`birthRules`); the
  barbarians have none.
- What it is as a unit (`NonCombatant`, so it is lost with its stack, `IgnoresZoneOfControl`, two moves) is
  base-unit-action-great-person's `greatPersonUnitRules`, and the Citadel it builds base-great-improvement's.

## The aura

`auraRules`: a core-unit `Strength` rule at `Low` priority, after the set's own multipliers (terrain, City Walls, a
Fortress, fortifying), adding a share of the attacker's attack and of the defender's defence for each of their player's
Generals within range. The range (`GreatGeneralAuraRange [general] → moves`, 2 by default, counted in moves, so it is the
same on any grid) and the share (`GreatGeneralAura [unit, general] → share`, 0.15) are rules. A unit gets the most any one
General near it gives, never their sum, and a great person gets none (`auraOf`). Only the General's domain counts
(`inDomain`): a land General on land reaches land units on land, so none reach ships or aircraft, and none comes from a
General aboard ship. Each Strength call looks only at the player's living Generals (`generalsOf`), noted as they are
created (`noteGeneral`, a `Created` rule) or found once in a loaded game's units, never at every unit; until a General
has been born to the unit's player, nothing is looked at.

## Registering

`registerGreatGenerals(game, { prefix, BattleFought, BattleStrength, before, strengths, points, threshold, aura })` registers all of
it, and the classes a save names. The General's kind is core-great-person's `GreatGeneral` unless `Kind` says.

## Building and testing

```bash
pnpm install --ignore-scripts
npm run build
npm test
```
