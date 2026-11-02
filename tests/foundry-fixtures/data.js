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
    position: [8, 0, 1.7],
    yaw: -Math.PI / 2,
    dockId: "fixture-dock",
    route: "#/projects/extension-fixture",
    action: "openProject",
    recordId: "extension-fixture",
    bounds: [7.1, 8.9, -0.3, 3.7],
    style: "copper",
  });
  d.waypoints.push({ id: "fixture-waypoint", x: 5.5, z: 1.7 });
  d.walkways = d.walkways.filter((e) => e.id !== "ne-se");
  d.walkways.push(
    {
      id: "ne-fixture",
      from: "ne",
      to: "fixture-waypoint",
      width: 1.4,
      enabled: true,
    },
    {
      id: "fixture-se",
      from: "fixture-waypoint",
      to: "se",
      width: 1.4,
      enabled: true,
    },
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
