import { validateWorld } from "./navigation.js";

function numberIn(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

// Extension bays have measured archive-display and rover clearances. Both reuse the
// ordinary archive, dock and walkway renderer, including its accessible reader.
export const archiveBays = [{ name:"West terrace", x:-11.9, approach:"junction-3-0" }, { name:"East terrace", x:11.9, approach:"junction-3-6" }];
export const archiveCollections = ["experience", "education", "skill", "about", "contact", "category", "project"];

function extendArchives(world, entries = []) {
  if (!Array.isArray(entries) || entries.length > archiveBays.length) throw Error("The two terrace bays are occupied.");
  const ids = new Set(), occupied = new Set();
  const approaches = new Set(world.waypoints.map(point => point.id));
  for (const entry of entries) {
    const bay = archiveBays[entry.bay];
    if (!bay || !Number.isInteger(entry.bay) || occupied.has(entry.bay) || !/^archive-[\da-f-]{36}$/.test(entry.id)
      || ids.has(entry.id) || !archiveCollections.includes(entry.collection)
      || typeof entry.title !== "string" || !entry.title.trim() || entry.title.length > 55
      || typeof entry.visible !== "boolean" || !approaches.has(entry.approach))
      throw Error("Choose a free bay, a valid archive title, content collection and aisle junction.");
    ids.add(entry.id); occupied.add(entry.bay);
    if (!entry.visible) continue;
    const recordIds = world.records.filter(r => r.type === entry.collection).map(r => r.id);
    const id = entry.id, x = bay.x, z = 3.6;
    world.floorBounds = [-14,14,-9.7,11.7];
    world.places.push({ id, title:entry.title, customLabel:true, kind:"archive", eyebrow:"PORTFOLIO ARCHIVE",
      coreModule:"skills", color:"#a4eed7", position:[x,0,z], bounds:[x-1.9,x+1.9,z-1.6,z+1.6], yaw:0, route:"#/archive/"+id,
      dockId:id, action:"openSection", recordIds, recordId:recordIds[0], style:"ceramic" });
    world.waypoints.push({ id, x, z:5.7 });
    world.walkways.push({ id:"aisle-"+id, from:entry.approach, to:id, width:1.4, enabled:true });
    world.docks.push({ id, placeId:id, waypointId:id, yaw:0 });
  }
}

export function applyWorkshopLayout(world, layout = {}) {
  extendArchives(world, layout.archives);
  for (const place of world.places) {
    const exhibit = layout.exhibits?.[place.id];
    if (exhibit) {
      const safeRef = typeof exhibit.url === "string" && (/^local-media:[a-zA-Z0-9-]{1,100}$/.test(exhibit.url)
        || /^https?:\/\/[^/]+\/storage\/v1\/object\/authenticated\/foundry-assets\/[a-zA-Z0-9-]+\/[a-zA-Z0-9.-]+\.glb$/.test(exhibit.url));
      if (!["workstation","archive"].includes(place.kind) || !safeRef || !numberIn(exhibit.size,.12,.8)
        || !numberIn(exhibit.yaw,-Math.PI,Math.PI) || typeof exhibit.phone !== "boolean")
        throw Error("Invalid station exhibit.");
      place.exhibit = exhibit;
    }
    const settings = layout.stations?.[place.id];
    if (!settings) continue;
    if (typeof settings.title !== "string" || !settings.title.trim() || settings.title.length > 55)
      throw Error("Station names must contain 1–55 characters.");
    const floor = world.floorBounds ?? [-12,12,-9,9];
    if (!numberIn(settings.x, floor[0], floor[1]) || !numberIn(settings.z, floor[2], floor[3]))
      throw Error("The station must be on the workshop floor.");
    const dx = settings.x - place.position[0], dz = settings.z - place.position[2];
    place.position = [settings.x, 0, settings.z];
    place.bounds = place.bounds.map((n, i) => n + (i < 2 ? dx : dz));
    const [left, right, rear, front] = place.bounds;
    if (left < floor[0] || right > floor[1] || rear < floor[2] || front > floor[3])
      throw Error(place.title + " extends beyond the usable floor.");
    place.customLabel = true;
    place.title = settings.title.trim();
  }
  for (const point of world.waypoints) {
    const settings = layout.waypoints?.[point.id];
    if (settings) Object.assign(point, { x: settings.x, z: settings.z });
  }
  for (const path of world.walkways) {
    if (!Object.hasOwn(layout.paths ?? {}, path.id)) continue;
    if (typeof layout.paths[path.id] !== "boolean") throw Error("Walkway availability must be true or false.");
    path.enabled = layout.paths[path.id];
  }
  for (const [i, place] of world.places.entries()) {
    const [left, right, rear, front] = place.bounds;
    for (const other of world.places.slice(i + 1)) {
      const [l, r, b, f] = other.bounds;
      if (left < r && right > l && rear < f && front > b)
        throw Error(place.title + " overlaps " + other.title + ".");
    }
    const dock = world.docks.find(item => item.placeId === place.id);
    const point = world.waypoints.find(item => item.id === dock?.waypointId);
    if (!point) throw Error("Every station needs a docking point.");
    const gap = Math.hypot(point.x - Math.max(left, Math.min(right, point.x)), point.z - Math.max(rear, Math.min(front, point.z)));
    if (gap > 3.8) throw Error("The dock is too far from " + place.title + ".");
  }
  return validateWorld(world);
}
