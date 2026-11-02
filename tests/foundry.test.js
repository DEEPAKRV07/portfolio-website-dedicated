import test from "node:test";
import assert from "node:assert/strict";
import { createFoundryData } from "../src/foundry/data.js";
import {
  validateWorld,
  planRoute,
  RoverNavigation,
  WorldEvents,
  segmentHits,
} from "../src/foundry/navigation.js";
import { withFixture } from "./foundry-fixtures/data.js";
const step = (nav, seconds = 30) => {
  for (let i = 0; i < seconds * 60 && nav.status === "travelling"; i++)
    nav.update(1 / 60);
};
test("Foundry routes stay clear for every swept rover position and dock at exact poses", () => {
  const data = createFoundryData(),
    bus = new WorldEvents(),
    nav = new RoverNavigation(data, bus);
  for (const dest of ["kaatchi", "lab", "overview"]) {
    nav.go(dest);
    let previous = { ...nav.pose };
    for (let i = 0; i < 2400 && nav.status === "travelling"; i++) {
      nav.update(1 / 60);
      assert.ok(
        ![...data.places, ...data.exclusions].some((o) =>
          segmentHits(previous, nav.pose, o.bounds),
        ),
      );
      previous = { ...nav.pose };
    }
    assert.equal(nav.status, "docked");
    const dock = data.docks.find((d) => d.placeId === dest),
      p = data.waypoints.find((p) => p.id === dock.waypointId);
    assert.equal(nav.pose.x, p.x);
    assert.equal(nav.pose.z, p.z);
    assert.equal(nav.pose.yaw, dock.yaw);
  }
  assert.equal(bus.log.filter((e) => e.type === "station-arrived").length, 3);
});
test("Foundry interruption replans from the actual corridor, ignores old arrivals and skips once", () => {
  const bus = new WorldEvents(),
    nav = new RoverNavigation(createFoundryData(), bus);
  nav.go("kaatchi");
  for (let i = 0; i < 110; i++) nav.update(1 / 60);
  const at = { ...nav.pose };
  nav.go("lab");
  assert.deepEqual(nav.route[0].x, at.x);
  assert.deepEqual(nav.route[0].z, at.z);
  const id = nav.journeyId;
  nav.skip();
  nav.skip();
  nav.go("lab");
  step(nav);
  assert.equal(nav.journeyId, id);
  assert.deepEqual(
    bus.log.filter((e) => e.type === "station-arrived").map((e) => e.placeId),
    ["lab"],
  );
});
test("Foundry visibility freezes motion; long elapsed time is bounded; motion-off finishes", () => {
  const nav = new RoverNavigation(createFoundryData(), new WorldEvents());
  nav.go("kaatchi");
  nav.visible = false;
  const before = { ...nav.pose };
  nav.update(50);
  assert.deepEqual(nav.pose, before);
  nav.visible = true;
  nav.update(50);
  assert.ok(Math.hypot(nav.pose.x - before.x, nav.pose.z - before.z) < 0.2);
  nav.motion = false;
  nav.go("lab");
  assert.equal(nav.status, "docked");
});
test("Foundry data-only station extension and semantic edge validate and navigate", () => {
  const data = validateWorld(withFixture(createFoundryData())),
    nav = new RoverNavigation(data, new WorldEvents());
  nav.go("extension-fixture");
  step(nav);
  assert.equal(nav.status, "docked");
  assert.equal(nav.pose.x, 5.5);
  assert.equal(nav.pose.z, 1.7);
  assert.ok(data.relationships.some((e) => e.id === "fixture-js"));
  assert.ok(
    !createFoundryData().places.some((p) => p.id === "extension-fixture"),
  );
});
test("Foundry rejects bad references, collisions, widths, unreachable docks and unsupported actions", () => {
  for (const change of [
    (d) => (d.places[1].recordId = "missing"),
    (d) => (d.relationships[0].target = "missing"),
    (d) => (d.walkways[0].width = 0.2),
    (d) => d.exclusions.push({ id: "wall", bounds: [-5, 1, 4, 6] }),
    (d) =>
      (d.walkways = d.walkways.filter((e) => !["a-sw", "a-se"].includes(e.id))),
    (d) => (d.places[1].action = "executeScript"),
  ]) {
    const data = createFoundryData();
    change(data);
    assert.throws(() => validateWorld(data));
  }
});
test("Foundry runtime path failure reports direct-content state without teleporting through furniture", () => {
  const data = createFoundryData(),
    bus = new WorldEvents(),
    nav = new RoverNavigation(data, bus);
  data.walkways.forEach((e) => (e.enabled = false));
  const pose = { ...nav.pose };
  nav.go("kaatchi");
  assert.equal(nav.status, "error");
  assert.deepEqual(nav.pose, pose);
  assert.ok(bus.log.some((e) => e.type === "route-failed"));
  assert.throws(() => planRoute(data, { x: 11, z: 0 }, "lab"));
});
