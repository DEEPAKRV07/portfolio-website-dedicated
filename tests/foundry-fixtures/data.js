/** Test-only content. Never imported by the public Foundry entry. */
export function withFixture(data) {
  const d = structuredClone(data);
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
    position: [8.5, 0, 7],
    yaw: 0,
    dockId: "fixture-dock",
    route: "#/projects/extension-fixture",
    action: "openProject",
    recordId: "extension-fixture",
    bounds: [6.6, 10.4, 6.2, 8],
    style: "copper",
  });
  d.waypoints.push(
    { id: "fixture-approach", x: 11, z: 5.2 },
    { id: "fixture-waypoint", x: 11, z: 7 },
  );
  d.walkways.push(
    { id: "ds-fixture-approach", from: "ds", to: "fixture-approach", width: 1.4, enabled: true },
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
