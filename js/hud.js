// The indicators in the top bar: the current mission, the saved crew and the
// suit oxygen.

import { TOTAL_MISSIONS } from "./missions.js";

/**
 * A crew member is saved when the door of their crew module is unlocked. The
 * injured crew member cannot leave on their own, so they count only once they
 * are in the medbay.
 */
const SAVED_CREW_SQL = `
  SELECT COUNT(*) FROM crew
  INNER JOIN rooms ON rooms.id = crew.room_id
  WHERE (crew.status = 'injured' AND rooms.type = 'medbay')
     OR (crew.status <> 'injured' AND rooms.type = 'crew_module'
         AND EXISTS (SELECT 1 FROM doors WHERE doors.room_id = rooms.id AND doors.locked = 0))`;

/** @param {object} db */
export function countSavedCrew(db) {
  return db.selectValue(SAVED_CREW_SQL);
}

/**
 * Creates the top bar indicators.
 * @param {{mission: HTMLElement, crew: HTMLElement, oxygen: HTMLElement}} elements The value elements.
 * @param {object} db
 */
export function createHud(elements, db) {
  // The crew size at the start, so deleting a crew member does not change the goal.
  const totalCrew = db.selectValue("SELECT COUNT(*) FROM crew");

  return {
    /**
     * @param {{current: {number: number} | null}} missions
     * @param {ReturnType<typeof import("./oxygen.js").createOxygen>} oxygen
     */
    update(missions, oxygen) {
      elements.mission.textContent = missions.current
        ? `${missions.current.number} / ${TOTAL_MISSIONS}`
        : `${TOTAL_MISSIONS} / ${TOTAL_MISSIONS} complete`;
      elements.crew.textContent = `${countSavedCrew(db)} / ${totalCrew}`;
      elements.oxygen.textContent = `${oxygen.level}%${oxygen.low ? " low" : ""}`;
      elements.oxygen.toggleAttribute("data-low", oxygen.low);
    },
  };
}
