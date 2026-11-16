import { applyWorkshopLayout } from "./layout.js";
import { createSeed } from "../content/data.js";

const PROJECT_STATIONS = [
  {
    id: "kaatchi",
    title: "Project workstation",
    recordIds: ["kaatchi", "forcrux", "sightmate", "football", "google-maps", "punch-hero"],
    position: [-7.2, 0, -0.5],
    dock: "kw",
    yaw: Math.PI / 2,
    bounds: [-8.1, -6.3, -2.5, 1.5],
    category: "PORTFOLIO PROJECTS",
  },
];

const DEVELOPER_SCENARIOS = [
  {
    id: "responsive-review",
    projectId: "kaatchi",
    title: "Responsive interface review",
    task: "Review a project interface at desktop, tablet and phone widths.",
    diagnosis: "Compare the same information hierarchy at each viewport and check for clipped actions or horizontal overflow.",
    fix: "Use the shared responsive layout rules, keep the project actions reachable, and verify the content at each breakpoint.",
    simulatedCheck: "Three viewport layouts render and the action controls remain reachable.",
    provenance: "Representative portfolio workflow; not a claim about a historical defect.",
  },
  {
    id: "vision-validation",
    projectId: "sightmate",
    title: "Vision pipeline validation",
    task: "Trace a perception result from camera input through detection and spatial feedback.",
    diagnosis: "Check calibration, confidence, object geometry and the measured reference before attributing an error to tracking.",
    fix: "Validate each stage independently and record the hardware conditions and remaining limitations.",
    simulatedCheck: "The demonstration checklist keeps input, geometry and feedback checks separate.",
    provenance: "Representative validation sequence based on documented computer-vision work; not a reproduced experiment.",
  },
  {
    id: "data-pipeline-review",
    projectId: "google-maps",
    title: "Data pipeline review",
    task: "Inspect a collected record before it enters the lead-enrichment workflow.",
    diagnosis: "Check required fields, source traceability, duplicate identity and contactability before downstream scoring.",
    fix: "Keep extraction, validation and prioritization as separate inspectable stages.",
    simulatedCheck: "The example record passes the visible schema and duplicate checks.",
    provenance: "Illustrative local simulation based on documented platform features; no live lead data or external service is used.",
  },
];

/**
 * One content source feeds the rover destinations, project panels, pathways,
 * developer simulations and the accessible reader. No renderer owns content.
 */
export function createFoundryData(source = createSeed(), { draft = false } = {}) {
  const seed = source;
  const records = seed.records.filter((r) => r.status === "published" || (draft && r.status === "draft"));
  const byId = new Map(records.map((r) => [r.id, r]));
  const profile = byId.get("profile") ?? { title: "Deepak R V", subtitle: "", summary: "", sections: [], links: [] };
  const projectIds = new Set(records.filter((r) => r.type === "project").map((r) => r.id));
  const projectStations = PROJECT_STATIONS.map((station) => ({
    ...station,
    recordIds: station.recordIds.filter((id) => projectIds.has(id)),
  }));
  const assignedProjects = new Set(projectStations.flatMap((station) => station.recordIds));
  const unassignedProjects = [...projectIds].filter((id) => !assignedProjects.has(id));
  if (unassignedProjects.length) {
    const library = projectStations.find((station) => station.id === "kaatchi");
    if (library) library.recordIds.push(...unassignedProjects);
  }
  const activeProjectStations = projectStations;
  const places = [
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
    ...activeProjectStations.map((station, index) => ({
      id: station.id,
      title: station.title,
      eyebrow: `04 / PROJECT GALLERY`,
      kind: "workstation",
      position: station.position,
      yaw: station.yaw,
      dockId: station.id,
      route: station.recordIds.length ? `#/projects/${byId.get(station.recordIds[0]).slug}` : "#/projects",
      action: "openProject",
      recordId: station.recordIds[0],
      recordIds: station.recordIds,
      bounds: station.bounds,
      category: station.category,
      style: "ceramic",
    })),
    {
      id: "lab",
      title: "Neural bench",
      eyebrow: "06 / OPTIONAL NUMERICAL LAB",
      kind: "lab",
      // The numerical experiment is an optional east-wing destination, not
      // the visual centre of the portfolio or the first thing behind Arrival.
      position: [6, 0, -5.3],
      yaw: 0,
      dockId: "lab",
      route: "#/lab",
      action: "openLab",
      bounds: [2.45, 9.55, -6.85, -3.65],
      style: "ceramic",
    },
    {
      id: "developer",
      title: "Developer bench",
      eyebrow: "05 / SIMULATED WORKSPACE",
      kind: "developer",
      position: [7.6, 0, 0],
      yaw: 0,
      dockId: "developer",
      route: "#/developer",
      action: "openDeveloper",
      bounds: [5.2, 10, -1, 1.55],
      style: "ceramic",
    },
    {
      id: "experience",
      title: "Experience archive",
      eyebrow: "02 / PROFESSIONAL EXPERIENCE",
      kind: "archive",
      // Career stations flank the arrival console in the visitor-facing aisle.
      position: [-5.8, 0, 3.2],
      yaw: 0,
      dockId: "experience",
      route: "#/archive/experience",
      action: "openSection",
      recordIds: records.filter((r) => r.type === "experience").map((r) => r.id),
      recordId: records.find((r) => r.type === "experience")?.id,
      bounds: [-8, -3.6, 2.35, 4.15],
      style: "ceramic",
    },
    {
      id: "education",
      title: "Education archive",
      eyebrow: "03 / EDUCATION",
      kind: "archive",
      position: [5.8, 0, 3.2],
      yaw: 0,
      dockId: "education",
      route: "#/archive/education",
      action: "openSection",
      recordIds: records.filter((r) => r.type === "education").map((r) => r.id),
      recordId: records.find((r) => r.type === "education")?.id,
      bounds: [3.6, 8, 2.35, 4.15],
      style: "ceramic",
    },
  ];
  const destinationOrder = new Map(
    ["overview", "experience", "education", "kaatchi", "developer", "lab"]
      .map((id, index) => [id, index]),
  );
  places.sort((a, b) => destinationOrder.get(a.id) - destinationOrder.get(b.id));
  const waypoints = [
    // Park beside the arrival display, visible from both overview cameras.
    ["a", 2.25, 5.5],
    ["sw", -4.5, 5.5],
    ["se", 5.5, 5.5],
    ["sm", -2.7, 5.5],
    ["ex", -5.8, 5.5],
    ["ed", 5.8, 5.5],
    ["kw", -4.5, -0.5],
    ["nw", -4.5, -5.7],
    ["nwp", -4.5, -7.9],
    ["nep", 10.5, -7.9],
    ["dn", 11, -6],
    ["lc", 11, -3],
    ["dd", 11, 0],
    ["ds", 11, 5.5],
    ["ld", 6, -3],
    ["lm", -2.7, 1],
  ].map(([id, x, z]) => ({ id, x, z }));
  const walkways = [
    ["a", "sw"],
    ["sw", "ex"],
    ["sw", "sm"],
    ["sm", "lm"],
    ["lm", "kw"],
    ["kw", "nw"],
    ["nw", "nwp"],
    ["nwp", "nep"],
    ["nep", "dn"],
    ["dn", "dd"],
    ["dd", "ds"],
    ["a", "se"],
    ["se", "ed"],
    ["se", "ds"],
    ["dn", "lc"],
    ["lc", "ld"],
  ].map(([from, to]) => ({
    id: `${from}-${to}`,
    from,
    to,
    width: 1.4,
    enabled: true,
  }));
  const docks = [
    { id: "arrival", placeId: "overview", waypointId: "a", yaw: Math.PI },
    ...activeProjectStations.map((station) => ({
      id: station.id,
      placeId: station.id,
      waypointId: station.dock,
      yaw: -Math.PI / 2,
    })),
    { id: "lab", placeId: "lab", waypointId: "ld", yaw: Math.PI },
    { id: "developer", placeId: "developer", waypointId: "dd", yaw: Math.PI / 2 },
    { id: "experience", placeId: "experience", waypointId: "ex", yaw: 0 },
    { id: "education", placeId: "education", waypointId: "ed", yaw: 0 },
  ];
  const relationKeys = new Set();
  const relationships = [];
  for (const record of records) {
    for (const targetId of record.relatedIds ?? []) {
      const target = byId.get(targetId);
      if (!target || target.id === record.id) continue;
      const pair = [record.id, target.id].sort();
      const key = pair.join("::");
      if (relationKeys.has(key)) continue;
      relationKeys.add(key);
      relationships.push({
        id: `relation-${pair[0]}-${pair[1]}`,
        source: record.id,
        target: target.id,
        type:
          record.type === "project" || target.type === "project"
            ? record.type === "skill" || target.type === "skill"
              ? "documented technology"
              : "documented project relationship"
            : "documented portfolio relationship",
        provenance: "Preserved published content relatedIds",
      });
    }
  }
  const world = {
    schemaVersion: 5,
    profile,
    records,
    places,
    projectStations: activeProjectStations.map((station) => ({ ...station, recordIds: [...station.recordIds] })),
    developerScenarios: DEVELOPER_SCENARIOS,
    waypoints,
    walkways,
    docks,
    exclusions: [],
    relationships,
    previews: [
      {
        projectId: "kaatchi",
        url: byId.get("kaatchi")?.links.find((link) => link.url === "https://kaatchimedia.com/")?.url,
        allowedOrigin: "https://kaatchimedia.com",
        verification: "unconfirmed",
        checked: "2026-10-30",
        note: "The site responds and its inspected headers permit framing. No cooperative ready protocol is supplied; an iframe load is not confirmation.",
      },
    ].filter((preview) => preview.url),
    lab: { phase: 2, implemented: true, topology: [2, 4, 4, 1] },
  };
  return seed.settings?.workshop ? applyWorkshopLayout(world, seed.settings.workshop) : world;
}
