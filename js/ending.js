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
 * @returns {{kind: "best" | "partial" | "poor", saved: number, text: {en: string, et: string}}}
 *   The text in English and Estonian. Room names come from the data and stay in English.
 */
export function describeEnding(plan, saved) {
  const { best, total, largestModule } = plan;
  const kind = saved >= best ? "best" : saved * 2 >= total ? "partial" : "poor";
  return { kind, saved, text: { en: englishText(kind, plan, saved), et: estonianText(kind, plan, saved) } };
}

function englishText(kind, { best, total, largestModule }, saved) {
  const result = `${saved} of ${total} crew members saved.`;
  if (kind === "best") {
    return (
      `VEGA's lockdown is over: ${result} That is the best possible result. ` +
      "The batteries could open only 2 crew modules, so no one else could have been saved."
    );
  }
  const missed = best - saved;
  const hint =
    `${missed} more ${missed === 1 ? "crew member" : "crew members"} could have been saved: ` +
    `${largestModule.name} held ${largestModule.people} people. Reset the game to try again.`;
  if (kind === "partial") return `VEGA's lockdown is over: ${result} ${hint}`;
  return `VEGA is shut down, but only ${result} Most of the crew is still locked in. ${hint}`;
}

function estonianText(kind, { best, total, largestModule }, saved) {
  const members = (count) => `${count} ${count === 1 ? "meeskonnaliige" : "meeskonnaliiget"}`;
  if (kind === "best") {
    return (
      `VEGA lukustus on läbi: päästetud on ${members(saved)} ${total}-st. See on parim võimalik tulemus. ` +
      "Akud said avada ainult 2 meeskonnamoodulit, nii et kedagi teist poleks saanud päästa."
    );
  }
  const missed = best - saved;
  const hint =
    `Päästa oleks saanud veel ${missed === 1 ? "1 inimese" : `${missed} inimest`}: ` +
    `moodulis ${largestModule.name} oli ${largestModule.people} inimest. Proovi uuesti: alusta mängu otsast.`;
  if (kind === "partial") return `VEGA lukustus on läbi: päästetud on ${members(saved)} ${total}-st. ${hint}`;
  return (
    `VEGA on välja lülitatud, kuid päästetud on ainult ${members(saved)} ${total}-st. ` +
    `Suurem osa meeskonnast on endiselt lukus. ${hint}`
  );
}
