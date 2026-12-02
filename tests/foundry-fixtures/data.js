/** Test-only content. Never imported by the public Foundry entry. */
export function withFixture(data) {
  const d = structuredClone(data);
  d.floorBounds = [-14,14,-9.7,11.7];
  d.records.push({
    id: "extension-fixture",
    title: "Extension fixture",
    summary: "Test-only station. Not portfolio content.",
    sections: [],
    tags: ["Fixture"],
    links: [],
    media: [],
    relatedIds: ["sqlite"],
    status: "published",
    type: "project",
  });
  d.places.push({
    id: "extension-fixture",
    title: "Extension fixture",
    eyebrow: "TEST / DATA EXTENSION",
    kind: "workstation",
    position: [11.9, 0, 3.6],
    coreModule: "secret",
    color: "#a4eed7",
    yaw: 0,
    dockId: "fixture-dock",
    route: "#/projects/extension-fixture",
    action: "openProject",
    recordId: "extension-fixture",
    bounds: [10, 13.8, 2, 5.2],
    style: "copper",
  });
  d.waypoints.push(
    { id: "fixture-approach", x: 9.5, z: 5.7 },
    { id: "fixture-waypoint", x: 11.9, z: 5.7 },
  );
  d.walkways.push(
    { id: "ds-fixture-approach", from: "junction-3-6", to: "fixture-approach", width: 1.4, enabled: true },
    { id: "fixture-approach-dock", from: "fixture-approach", to: "fixture-waypoint", width: 1.4, enabled: true },
  );
  d.docks.push({
    id: "fixture-dock",
    placeId: "extension-fixture",
    waypointId: "fixture-waypoint",
    yaw: Math.PI / 2,
  });
  d.relationships.push({
    id: "fixture-js",
    source: "extension-fixture",
    target: "sqlite",
    type: "test relationship",
    provenance: "Test fixture only",
  });
  return d;
}
