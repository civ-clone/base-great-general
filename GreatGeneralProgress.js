"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.greatGeneralProgress = exports.GreatGeneralProgressRegistry = exports.GreatGeneralProgress = exports.roundPoints = void 0;
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
const EntityRegistry_1 = require("@civ-clone/core-registry/EntityRegistry");
const Extension_1 = require("@civ-clone/core-game/Extension");
/** Points to a millionth, so sums of fractions don't drift from what they should come to. */
const roundPoints = (value) => Math.round(value * 1e6) / 1e6;
exports.roundPoints = roundPoints;
/**
 * How far a player has got towards their next Great General: the points they have (`points`), and all they have ever
 *  earned, by where it came from (`earned`), for a client or a harness to show.
 */
class GreatGeneralProgress extends DataObject_1.DataObject {
    constructor(player) {
        super();
        this._earned = {};
        this._points = 0;
        this._player = player;
        this.addKey('earned', 'player', 'points');
    }
    /** Adds `value` points from `source`. */
    add(value, source) {
        var _a;
        this._points = (0, exports.roundPoints)(this._points + value);
        this._earned[source] = (0, exports.roundPoints)(((_a = this._earned[source]) !== null && _a !== void 0 ? _a : 0) + value);
    }
    /** All the player has earned, by source, in the order of their names. */
    earned() {
        return Object.fromEntries(Object.keys(this._earned)
            .sort()
            .map((source) => [source, this._earned[source]]));
    }
    player() {
        return this._player;
    }
    points() {
        return this._points;
    }
    /** Sets the points the player has, as after a General is born: never below none. */
    setPoints(value) {
        this._points = Math.max(0, (0, exports.roundPoints)(value));
    }
}
exports.GreatGeneralProgress = GreatGeneralProgress;
class GreatGeneralProgressRegistry extends EntityRegistry_1.EntityRegistry {
    constructor() {
        super(GreatGeneralProgress);
        // A progress's player never changes, so nothing needs re-filing.
        this._byPlayer = this.index((progress) => progress.player());
    }
    /** The player's progress, if they have one yet: reading never makes one. */
    getByPlayer(player) {
        var _a;
        return (_a = this._byPlayer.get(player)[0]) !== null && _a !== void 0 ? _a : null;
    }
    /** The points `player` has towards their next Great General. */
    points(player) {
        var _a, _b;
        return (_b = (_a = this.getByPlayer(player)) === null || _a === void 0 ? void 0 : _a.points()) !== null && _b !== void 0 ? _b : 0;
    }
    /** The player's progress, made the first time it is asked for: only to add to it, as one made is saved. */
    forPlayer(player) {
        const existing = this.getByPlayer(player);
        if (existing !== null) {
            return existing;
        }
        const progress = new GreatGeneralProgress(player);
        this.register(progress);
        return progress;
    }
}
exports.GreatGeneralProgressRegistry = GreatGeneralProgressRegistry;
/** Each player's progress towards their next Great General, saved with the game. */
exports.greatGeneralProgress = (0, Extension_1.defineExtension)('base-great-general:progress', {
    create: () => new GreatGeneralProgressRegistry(),
    disposition: 'state',
});
exports.default = GreatGeneralProgress;
//# sourceMappingURL=GreatGeneralProgress.js.map