import { createSpatialLayout } from "./spatial-layout.js";
import { applyWorkshopLayout } from "./layout.js";
import { createSeed } from "../content/data.js";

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
  const spatial = createSpatialLayout(records);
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
    ...spatial,
    developerScenarios: DEVELOPER_SCENARIOS,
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
  };
  return seed.settings?.workshop ? applyWorkshopLayout(world, seed.settings.workshop) : world;
}
