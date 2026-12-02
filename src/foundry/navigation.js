// Encloses the complete chassis and wheels while turning, not just its width.
export const ROVER_RADIUS = 0.45;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const finite = (...xs) => xs.every(Number.isFinite);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function segmentHits(a, b, box, padding = ROVER_RADIUS) {
  const bounds = [
    box[0] - padding,
    box[1] + padding,
    box[2] - padding,
    box[3] + padding,
  ];
  let lo = 0,
    hi = 1;
  for (const [start, delta, min, max] of [
    [a.x, b.x - a.x, bounds[0], bounds[1]],
    [a.z, b.z - a.z, bounds[2], bounds[3]],
  ]) {
    if (Math.abs(delta) < 1e-9) {
      if (start < min || start > max) return false;
    } else {
      const p = (min - start) / delta,
        q = (max - start) / delta;
      lo = Math.max(lo, Math.min(p, q));
      hi = Math.min(hi, Math.max(p, q));
      if (lo > hi) return false;
    }
  }
  return true;
}
function onSegment(p, a, b) {
  return Math.abs(distance(a, p) + distance(p, b) - distance(a, b)) < 1e-5;
}
export function validateWorld(data) {
  const unique = (rows, name) => {
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      throw Error(`Duplicate ${name} ID`);
  };
  for (const key of [
    "places",
    "waypoints",
    "walkways",
    "docks",
    "records",
    "relationships",
  ])
    unique(data[key], key);
  const pts = new Map(data.waypoints.map((p) => [p.id, p])),
    recs = new Set(data.records.map((r) => r.id));
  const obs = [...data.places, ...data.exclusions];
  const [left, right, rear, front] = data.floorBounds ?? [-11, 11, -8, 8];
  for (const p of data.waypoints)
    if (!finite(p.x, p.z) || p.x < left || p.x > right || p.z < rear || p.z > front)
      throw Error("Invalid waypoint");
  for (const p of data.places) {
    if (
      !["arrival", "workstation", "developer", "archive"].includes(p.kind) ||
      !["overview", "openProject", "openDeveloper", "openSection"].includes(p.action)
    )
      throw Error("Unsupported station preset or interaction");
    if (
      p.position.length !== 3 ||
      !finite(...p.position, p.yaw, ...p.bounds) ||
      p.bounds[0] >= p.bounds[1] ||
      p.bounds[2] >= p.bounds[3]
    )
      throw Error("Invalid transform/bounds");
    if (p.recordId && !recs.has(p.recordId))
      throw Error("Dangling record reference");
    if (p.recordIds?.some((id) => !recs.has(id)))
      throw Error("Dangling station record reference");
    if (!data.docks.some((d) => d.id === p.dockId && d.placeId === p.id))
      throw Error("Missing station dock");
  }
  for (const e of data.walkways) {
    const a = pts.get(e.from),
      b = pts.get(e.to);
    if (
      !a ||
      !b ||
      e.from === e.to ||
      !finite(e.width) ||
      e.width < ROVER_RADIUS * 2 + 0.2
    )
      throw Error("Invalid walkway reference/width");
    if (e.enabled && obs.some((o) => segmentHits(a, b, o.bounds)))
      throw Error(`Blocked walkway ${e.id}`);
  }
  for (const d of data.docks)
    if (
      !pts.has(d.waypointId) ||
      !finite(d.yaw) ||
      !data.places.some((p) => p.id === d.placeId)
    )
      throw Error("Invalid dock reference");
  for (const e of data.relationships)
    if (!recs.has(e.source) || !recs.has(e.target) || e.source === e.target)
      throw Error("Dangling semantic relationship");
  const seen = new Set([data.docks[0].waypointId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of data.walkways.filter((e) => e.enabled)) {
      if (seen.has(e.from) && !seen.has(e.to)) {
        seen.add(e.to);
        changed = true;
      }
      if (seen.has(e.to) && !seen.has(e.from)) {
        seen.add(e.from);
        changed = true;
      }
    }
  }
  if (data.docks.some((d) => !seen.has(d.waypointId)))
    throw Error("Unreachable dock");
  return data;
}
/** Replanning connects the current point only to the corridor it actually occupies. */
export function planRoute(data, pose, destination, { freeStart = false } = {}) {
  const points = new Map(data.waypoints.map((p) => [p.id, p])),
    dock = data.docks.find((d) => d.placeId === destination);
  if (!dock) throw Error("Unknown destination");
  const adj = new Map([...points.keys(), "@start"].map((k) => [k, []]));
  const link = (a, b, cost) => {
    adj.get(a).push([b, cost]);
    adj.get(b).push([a, cost]);
  };
  for (const e of data.walkways.filter((e) => e.enabled)) {
    const a = points.get(e.from),
      b = points.get(e.to);
    link(e.from, e.to, distance(a, b));
    if (onSegment(pose, a, b)) {
      link("@start", a.id, distance(pose, a));
      link("@start", b.id, distance(pose, b));
    }
  }
  if (freeStart) {
    const obstacles = [...data.places, ...data.exclusions];
    for (const point of points.values())
      if (!obstacles.some(obstacle => segmentHits(pose, point, obstacle.bounds)))
        link("@start", point.id, distance(pose, point));
  }
  points.set("@start", { ...pose, id: "@start" });
  const costs = new Map([["@start", 0]]),
    prev = new Map(),
    remaining = new Set(adj.keys());
  while (remaining.size) {
    const current = [...remaining].sort(
      (a, b) =>
        (costs.get(a) ?? Infinity) - (costs.get(b) ?? Infinity) ||
        a.localeCompare(b),
    )[0];
    remaining.delete(current);
    if (!costs.has(current)) break;
    if (current === dock.waypointId) break;
    for (const [next, cost] of adj.get(current)) {
      const total = costs.get(current) + cost;
      if (total < (costs.get(next) ?? Infinity)) {
        costs.set(next, total);
        prev.set(next, current);
      }
    }
  }
  if (!costs.has(dock.waypointId)) throw Error("No safe route available");
  const ids = [dock.waypointId];
  while (ids[0] !== "@start") ids.unshift(prev.get(ids[0]));
  return ids
    .map((id) => points.get(id))
    .filter((p, i, all) => !i || distance(p, all[i - 1]) > 1e-6);
}
export class WorldEvents {
  constructor() {
    this.sequence = 0;
    this.listeners = new Set();
    this.log = [];
  }
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(type, payload = {}) {
    const e = { eventId: ++this.sequence, type, ...payload };
    this.log.push(e);
    if (this.log.length > 180) this.log.shift();
    for (const fn of this.listeners) fn(e);
    return e;
  }
}
export class RoverNavigation {
  constructor(data, events) {
    this.data = validateWorld(data);
    this.events = events;
    const d = data.docks[0],
      p = data.waypoints.find((w) => w.id === d.waypointId);
    this.pose = { x: p.x, z: p.z, yaw: d.yaw };
    this.destination = d.placeId;
    this.status = "docked";
    this.journeyId = 0;
    this.route = [];
    this.index = 1;
    this.speed = 0;
    this.motion = true;
    this.visible = true;
    this.error = "";
  }
  go(id, { instant = false } = {}) {
    if (id === this.destination && !["error", "exploring"].includes(this.status)) return false;
    this.journeyId++;
    this.destination = id;
    this.speed = 0;
    this.error = "";
    this.events.emit("destination-selected", {
      journeyId: this.journeyId,
      placeId: id,
    });
    try {
      this.route = planRoute(this.data, this.pose, id, { freeStart: this.freeStart });
      this.freeStart = false;
      this.index = 1;
      this.status = "travelling";
      this.events.emit("travel-started", {
        journeyId: this.journeyId,
        placeId: id,
      });
      if (instant || !this.motion) this.skip();
    } catch (error) {
      this.status = "error";
      this.error = error.message;
      this.events.emit("route-failed", {
        journeyId: this.journeyId,
        placeId: id,
        message: error.message,
      });
    }
    return true;
  }
  skip() {
    if (this.status !== "travelling") return;
    const d = this.data.docks.find((d) => d.placeId === this.destination),
      p = this.data.waypoints.find((p) => p.id === d.waypointId);
    this.pose = { x: p.x, z: p.z, yaw: d.yaw };
    this.finish("skipped");
  }
  finish(reason = "travelled") {
    if (this.status !== "travelling") return;
    this.status = "docked";
    this.speed = 0;
    this.events.emit("station-arrived", {
      journeyId: this.journeyId,
      placeId: this.destination,
      reason,
    });
  }
  update(dt) {
    if (!this.visible || this.status !== "travelling") return;
    dt = Math.min(0.05, Math.max(0, dt));
    const next = this.route[this.index],
      d = this.data.docks.find((d) => d.placeId === this.destination);
    const gap = next ? distance(this.pose, next) : 0,
      target =
        gap > 0.01
          ? Math.atan2(next.x - this.pose.x, next.z - this.pose.z)
          : d.yaw;
    const turn = wrap(target - this.pose.yaw);
    this.pose.yaw += Math.max(-3.8 * dt, Math.min(3.8 * dt, turn));
    if (!next) {
      if (Math.abs(turn) < 0.02) {
        this.pose.yaw = d.yaw;
        this.finish();
      }
      return;
    }
    if (gap < 0.015) {
      this.pose.x = next.x;
      this.pose.z = next.z;
      this.index++;
      this.speed = 0;
      return;
    }
    if (Math.abs(turn) > 0.12) {
      this.speed = 0;
      return;
    }
    this.speed = Math.min(3.8, this.speed + 5 * dt, Math.sqrt(2 * 5 * gap));
    const step = Math.min(gap, this.speed * dt);
    this.pose.x += ((next.x - this.pose.x) / gap) * step;
    this.pose.z += ((next.z - this.pose.z) / gap) * step;
  }
  snapshot() {
    return {
      journeyId: this.journeyId,
      destination: this.destination,
      status: this.status,
      visible: this.visible,
      pose: { ...this.pose },
      route: this.route.map((p) => ({ x: p.x, z: p.z })),
      index: this.index,
      error: this.error,
      nearby: this.nearby ?? null,
    };
  }
}
