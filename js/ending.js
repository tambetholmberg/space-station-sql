// The ending of the game, which depends on how many crew members were saved.

/**
 * The best possible result: the battery energy opens only 2 crew modules, so
 * the 2 modules with the most locked-in people, plus the injured crew member,
 * who can be carried to the medbay.
 */
const BEST_SQL = `
  SELECT (SELECT COALESCE(SUM(people), 0) FROM (
            SELECT COUNT(*) AS people FROM crew
            INNER JOIN rooms ON rooms.id = crew.room_id
            WHERE rooms.type = 'crew_module' AND crew.status <> 'injured'
            GROUP BY rooms.id ORDER BY people DESC LIMIT 2))
       + (SELECT COUNT(*) FROM crew WHERE status = 'injured')`;

const LARGEST_MODULE_SQL = `
  SELECT rooms.name, COUNT(*) AS people FROM crew
  INNER JOIN rooms ON rooms.id = crew.room_id
  WHERE rooms.type = 'crew_module' AND crew.status <> 'injured'
  GROUP BY rooms.id ORDER BY people DESC, rooms.id LIMIT 1`;

/**
 * Reads what the endings need from the starting data.
 * @param {object} db The database at the start of the game.
 */
export function planEndings(db) {
  return {
    best: db.selectValue(BEST_SQL),
    total: db.selectValue("SELECT COUNT(*) FROM crew"),
    largestModule: db.selectObject(LARGEST_MODULE_SQL),
  };
}

/**
 * @param {ReturnType<typeof planEndings>} plan
 * @param {number} saved How many crew members are saved at the end.
 * @returns {{kind: "best" | "partial" | "poor", text: string}}
 */
export function describeEnding(plan, saved) {
  const { best, total, largestModule } = plan;
  const result = `${saved} of ${total} crew members saved.`;

  if (saved >= best) {
    return {
      kind: "best",
      text:
        `VEGA's lockdown is over: ${result} That is the best possible result. ` +
        "The batteries could open only 2 crew modules, so no one else could have been saved.",
    };
  }

  const missed = best - saved;
  const hint =
    `${missed} more ${missed === 1 ? "crew member" : "crew members"} could have been saved: ` +
    `${largestModule.name} held ${largestModule.people} people. Reset the game to try again.`;

  if (saved * 2 >= total) {
    return { kind: "partial", text: `VEGA's lockdown is over: ${result} ${hint}` };
  }
  return {
    kind: "poor",
    text: `VEGA is shut down, but only ${result} Most of the crew is still locked in. ${hint}`,
  };
}
