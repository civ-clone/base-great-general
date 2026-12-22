"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GreatGeneralBattlePoints = void 0;
const Rule_1 = require("@civ-clone/core-rule/Rule");
/**
 * How many Great General points `winner`'s player earns for defeating `loser` in `action` (`action.unit()` attacked),
 *  which `winner` had `odds` of winning: its share of the two strengths the battle was fought at, from 0 to 1. The
 *  first answer that is a number of 0 or more is used; with none, a battle earns nothing. Asked only for a battle that
 *  counts (`countsForGreatGeneral`).
 *
 * Named for the battle, as core-great-person's `GreatGeneralPoints` is the yield.
 */
class GreatGeneralBattlePoints extends Rule_1.default {
}
exports.GreatGeneralBattlePoints = GreatGeneralBattlePoints;
exports.default = GreatGeneralBattlePoints;
//# sourceMappingURL=GreatGeneralBattlePoints.js.map