import { createSeed } from "../v3/data.js";

/** Facts are adapted from the preserved source, never copied into the renderer. */
export function createFoundryData() {
  const seed = createSeed();
  const records = seed.records.filter((r) => r.status === "published");
  const project = records.find((r) => r.id === "kaatchi");
  const related = records.filter(
    (r) =>
      r.id !== project.id &&
      (project.relatedIds.includes(r.id) || r.relatedIds.includes(project.id)),
  );
  return {
    schemaVersion: 4,
    profile: records.find((r) => r.id === "profile"),
    records: [project, ...related],
    places: [
      {
        id: "overview",
        title: "Arrival",
        eyebrow: "01 / START HERE",
        kind: "arrival",
        position: [0, 0, 7.5],
        yaw: 0,
        dockId: "arrival",
        route: "#/overview",
        action: "overview",
        bounds: [-2, 2, 6.8, 8.4],
        style: "ceramic",
      },
      {
        id: "kaatchi",
        title: "Kaatchi Media",
        eyebrow: "02 / PROJECT STATION",
        kind: "workstation",
        position: [-7.2, 0, -0.5],
        yaw: Math.PI / 2,
        dockId: "kaatchi",
        route: "#/projects/kaatchi",
        action: "openProject",
        recordId: "kaatchi",
        bounds: [-8.1, -6.3, -2.5, 1.5],
        style: "ceramic",
      },
      {
        id: "lab",
        title: "Neural bench",
        eyebrow: "03 / LAB BLOCKOUT",
        kind: "lab",
        position: [1, 0, -3.7],
        yaw: 0,
        dockId: "lab",
        route: "#/lab",
        action: "openLab",
        // Includes the foreground sockets and signed graph while keeping the
        // north walkway outside the workstation exclusion.
        bounds: [-2.4, 4.4, -5.2, -1.9],
        style: "ceramic",
      },
    ],
    waypoints: [
      ["a", 0, 5.5],
      ["sw", -4.5, 5.5],
      ["kw", -4.5, -0.5],
      ["nw", -4.5, -6],
      ["ne", 5.5, -6],
      ["se", 5.5, 5.5],
      ["lm", -4.5, 1],
      ["ld", 1, 1],
    ].map(([id, x, z]) => ({ id, x, z })),
    walkways: [
      ["a", "sw"],
      ["a", "se"],
      ["sw", "lm"],
      ["lm", "kw"],
      ["kw", "nw"],
      ["nw", "ne"],
      ["ne", "se"],
      ["lm", "ld"],
    ].map(([from, to]) => ({
      id: `${from}-${to}`,
      from,
      to,
      width: 1.4,
      enabled: true,
    })),
    docks: [
      { id: "arrival", placeId: "overview", waypointId: "a", yaw: Math.PI },
      {
        id: "kaatchi",
        placeId: "kaatchi",
        waypointId: "kw",
        yaw: -Math.PI / 2,
      },
      { id: "lab", placeId: "lab", waypointId: "ld", yaw: Math.PI },
    ],
    exclusions: [
      { id: "developer-reserve", bounds: [7, 10, -5.5, -3] },
      { id: "archive-reserve", bounds: [-9, 9, -8.6, -7.4] },
    ],
    relationships: related.map((r) => ({
      id: `kaatchi-${r.id}`,
      source: "kaatchi",
      target: r.id,
      type:
        r.type === "experience"
          ? "documented engagement"
          : "documented technology",
      provenance: "Preserved content relatedIds",
    })),
    previews: [
      {
        projectId: "kaatchi",
        url: project.links[0].url,
        allowedOrigin: "https://kaatchimedia.com",
        verification: "unconfirmed",
        checked: "2026-10-30",
        note: "The site responds and its inspected headers permit framing. No cooperative ready protocol is supplied; an iframe load is not confirmation.",
      },
    ],
    // Geometry only. No numerical graph, activations, weights or training state exists in Phase 1.
    lab: { phase: 2, implemented: false },
  };
}
