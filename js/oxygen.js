// The player's suit oxygen. Exploring with SELECT is free; every statement that
// changes the station costs oxygen. A new section refills the suit.

export const OXYGEN_FULL = 100;
/** Oxygen used by every successful INSERT, UPDATE or DELETE, in percent. */
export const OXYGEN_COST = 5;
/** At or below this level the top bar warns the player. */
export const OXYGEN_LOW = 25;

export function createOxygen() {
  let level = OXYGEN_FULL;

  return {
    get level() {
      return level;
    },
    get low() {
      return level <= OXYGEN_LOW;
    },
    get empty() {
      return level <= 0;
    },
    /** Uses the oxygen of one changing statement. */
    spend() {
      level = Math.max(0, level - OXYGEN_COST);
    },
    refill() {
      level = OXYGEN_FULL;
    },
    /** Continues a saved game with its oxygen level. */
    restore(savedLevel) {
      if (Number.isFinite(savedLevel)) level = Math.min(OXYGEN_FULL, Math.max(0, savedLevel));
    },
  };
}
