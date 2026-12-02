import test from "node:test";
import assert from "node:assert/strict";
import { createFoundryData } from "../src/foundry/data.js";
import { createSeed } from "../src/content/data.js";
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
  for (const dest of [
    "kaatchi",
    "skills",
    "developer",
    "experience",
    "education",
    "overview",
  ]) {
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
  assert.equal(bus.log.filter((e) => e.type === "station-arrived").length, 6);
});
test("Foundry project stations expose each of the six published projects and provenance-backed relationships", () => {
  const data = validateWorld(createFoundryData());
  const projectIds = data.records.filter((r) => r.type === "project").map((r) => r.id).sort();
  assert.deepEqual(projectIds, ["football", "forcrux", "google-maps", "kaatchi", "punch-hero", "sightmate"]);
  const assigned = data.projectStations.flatMap((station) => station.recordIds);
  assert.equal(data.projectStations.length, 1, "all six projects share one project workstation");
  assert.equal(new Set(assigned).size, 6);
  assert.deepEqual([...assigned].sort(), projectIds);
  for (const id of projectIds) {
    const place = data.places.find((p) => p.recordIds?.includes(id));
    assert.ok(place, `${id} has a destination`);
    assert.equal(place.id, "kaatchi", `${id} is selected inside the shared project monitor`);
    assert.ok(data.docks.some((dock) => dock.placeId === place.id));
  }
  for (const station of data.projectStations) {
    const place = data.places.find((p) => p.id === station.id);
    const primary = data.records.find((r) => r.id === station.recordIds[0]);
    assert.equal(place.route, `#/projects/${primary.slug}`);
  }
  assert.ok(data.relationships.length > 0);
  assert.ok(data.relationships.every((edge) => edge.provenance === "Preserved published content relatedIds"));
  assert.equal(data.developerScenarios.length, 3);
});
test("Foundry interruption replans from the actual corridor, ignores old arrivals and skips once", () => {
  const bus = new WorldEvents(),
    nav = new RoverNavigation(createFoundryData(), bus);
  nav.go("kaatchi");
  for (let i = 0; i < 110; i++) nav.update(1 / 60);
  const at = { ...nav.pose };
  nav.go("skills");
  assert.deepEqual(nav.route[0].x, at.x);
  assert.deepEqual(nav.route[0].z, at.z);
  const id = nav.journeyId;
  nav.skip();
  nav.skip();
  nav.go("skills");
  step(nav);
  assert.equal(nav.journeyId, id);
  assert.deepEqual(
    bus.log.filter((e) => e.type === "station-arrived").map((e) => e.placeId),
    ["skills"],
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
  nav.go("skills");
  assert.equal(nav.status, "docked");
});
test("Foundry data-only station extension and semantic edge validate and navigate", () => {
  const data = validateWorld(withFixture(createFoundryData())),
    nav = new RoverNavigation(data, new WorldEvents());
  nav.go("extension-fixture");
  step(nav);
  assert.equal(nav.status, "docked");
  assert.equal(nav.pose.x, 11.9);
  assert.equal(nav.pose.z, 5.7);
  assert.ok(data.relationships.some((e) => e.id === "fixture-js"));
  assert.ok(
    !createFoundryData().places.some((p) => p.id === "extension-fixture"),
  );
});
test("Foundry content follows the editor snapshot and routes new projects through the reusable project station", () => {
  const source = createSeed();
  source.records.find((record) => record.id === "profile").summary = "Edited in the content workspace.";
  source.records.push({
    id: "additional-study", slug: "additional-study", type: "project",
    title: "Additional study", subtitle: "Data-only project fixture",
    summary: "A project record added without renderer changes.",
    sections: [], tags: ["Fixture"], links: [], media: [], relatedIds: [],
    status: "published", order: 99,
  });
  const data = validateWorld(createFoundryData(source));
  assert.equal(data.profile.summary, "Edited in the content workspace.");
  assert.equal(data.places.find((place) => place.id === "kaatchi").route, "#/projects/kaatchi");
  assert.ok(data.places.find((place) => place.id === "kaatchi").recordIds.includes("additional-study"));
  assert.ok(data.projectStations.find((station) => station.id === "kaatchi").recordIds.includes("additional-study"));
});
test("Foundry rejects bad references, collisions, widths, unreachable docks and unsupported actions", () => {
  for (const change of [
    (d) => (d.places[1].recordId = "missing"),
    (d) => (d.relationships[0].target = "missing"),
    (d) => (d.walkways[0].width = 0.2),
    (d) => d.exclusions.push({ id: "wall", bounds: [-5, 1, 4, 6] }),
    (d) =>
      (d.walkways = d.walkways.filter((e) => e.from !== d.docks[0].waypointId && e.to !== d.docks[0].waypointId)),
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
  assert.throws(() => planRoute(data, { x: 11, z: 0 }, "skills"));
});
