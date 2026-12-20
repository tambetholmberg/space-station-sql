// The station map: every deck with its rooms, their oxygen, doors and crew.
// It is drawn from the database, so it shows what the player's SQL changed.
// Room names come from the data and stay in English.

import { t } from "./i18n.js";

/** Oxygen below this level is dangerous (mission 4). */
const LOW_OXYGEN = 18;

const ROOMS_SQL = `
  SELECT rooms.id, rooms.name, rooms.deck, rooms.oxygen_level,
         (SELECT MAX(locked) FROM doors WHERE doors.room_id = rooms.id) AS locked,
         (SELECT COUNT(*) FROM crew WHERE crew.room_id = rooms.id) AS crew,
         (SELECT COUNT(*) FROM crew WHERE crew.room_id = rooms.id AND crew.status = 'injured') AS injured
  FROM rooms
  ORDER BY rooms.deck, rooms.id`;

/**
 * Draws the map. Names are set as text, never as HTML.
 * @param {HTMLElement} container
 * @param {object} db
 * @param {string|null} playerRoom The name of the room the player is in.
 */
export function renderMap(container, db, playerRoom) {
  const decks = new Map();
  for (const room of db.selectObjects(ROOMS_SQL)) {
    if (!decks.has(room.deck)) decks.set(room.deck, []);
    decks.get(room.deck).push(room);
  }

  container.replaceChildren(
    ...[...decks].map(([deck, rooms]) => {
      const section = element("section", "deck");
      section.dataset.deck = String(deck);
      const grid = element("div", "deck-rooms");
      grid.append(...rooms.map((room) => roomTile(room, room.name === playerRoom)));
      section.append(element("h3", "deck-name", t("map.deck", { deck })), grid);
      return section;
    })
  );
}

function roomTile(room, here) {
  const tile = element("div", "room");
  tile.dataset.room = room.name;
  const low = room.oxygen_level < LOW_OXYGEN;
  if (low) tile.dataset.lowOxygen = "";
  if (here) tile.dataset.here = "";

  if (here) tile.append(element("p", "room-here", t("map.here")));
  tile.append(element("p", "room-name", room.name));

  const oxygen = element("p", "room-oxygen", `O₂ ${room.oxygen_level}%`);
  if (low) oxygen.append(" ", element("span", "room-alert", t("map.lowOxygen")));
  tile.append(oxygen);

  if (room.locked !== null) {
    const door = element("p", "room-door", t(room.locked ? "map.doorLocked" : "map.doorOpen"));
    door.dataset.door = room.locked ? "locked" : "open";
    tile.append(door);
  }

  const crewLine = element("p", "room-crew", t("map.crew", { crew: room.crew, injured: room.injured }));
  crewLine.dataset.crew = String(room.crew);
  tile.append(crewLine);

  return tile;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
