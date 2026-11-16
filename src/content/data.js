import content from "./portfolio.json" with { type: "json" };

// Retain the versioned content envelope so existing Studio backups can be opened.
export function createSeed() {
  const { profile, records } = structuredClone(content);
  const resume = (import.meta.env?.BASE_URL ?? "/") + "my_resume.pdf";
  profile.resumeUrl = resume;
  for (const record of records) {
    for (const link of record.links) if (link.url === "my_resume.pdf") link.url = resume;
  }
  return { schemaVersion:3, profile, records, nodes:[], edges:[], settings:{ layouts:{} } };
}
