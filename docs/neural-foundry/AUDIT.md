# Neural Foundry — repository and asset audit

30 October 2026. Scope: Phase 0, specification and direction review. No Neural Foundry application is implemented or deployed by this phase.

Revision 2 note: the user approved the visual direction and XOR topology, then requested a rover, visible developer activity, navigation-driven portfolio pathways, Kaatchi-first delivery and extensible world authoring. These are revised requirements in [SPECIFICATION.md](SPECIFICATION.md), not newly discovered capabilities of the existing application. This audit's inventory remains the baseline; [PHASE_1.md](PHASE_1.md) defines the implementation scope still awaiting approval.

## Recovery boundary

The active D-drive repository was clean at `b24b577` when the new direction arrived. `codex/portfolio-v3` retains that checkpoint, including the earlier reference recovery. New planning work is isolated on `codex/neural-foundry-spec`. V2 remains recoverable at `checkpoint/v2-before-v3-20261020`; the original C-drive copy is retained. Nothing was reset or deleted. The prior V3 release must not be merged as the Neural Foundry release.

The 30 October reset supersedes earlier requirements to preserve Deltha, light green, the central navigation graph and its Home composition. Older screenshots now document what to move away from. The supplied line drawing contributes the idea of a computational demonstration in a working environment; it is not a literal layout or a request to recreate its people/brain ornament.

## Architecture actually present

Vite 8, vanilla JavaScript ES modules, Three.js 0.185.1, PDF.js, fflate and Playwright. `index.html` loads V3; `legacy.html` retains the older application. Vite builds only those two entries. `src/v3/main.js` coordinates public routes and DOM panels; `SceneEngine` handles graph rendering/camera/interactions; `GeometryFactory` pools geometry/materials; the schema and content store supply both public presentation and Studio. There is no general room-navigation system, numerical neural model, project embed protocol or executable developer sandbox.

| System | Evidence in repository | Decision for Neural Foundry |
| --- | --- | --- |
| Content and provenance | `data.js`, `schema.js`, source resume, existing case studies | Preserve records/IDs and factual claims. Migrate presentation references separately. |
| Routing and readable panels | `router.js`, `main.js`, media components | Reuse history, safe text, focus and scrolling techniques; write a new spatial state coordinator and new presentation. |
| Renderer lifecycle | `SceneEngine.js`, `AssetRegistry.js` | Extract resource ownership, asset loading, reduced motion and input arbitration. Do not force the new world through its per-world node map. |
| Geometry | `GeometryFactory.js`, `instrumentGeometry.js`, `neuralGeometry.js` | Reuse pooling/instancing/batching techniques. Replace circular housings, graph floor, fixed section camera presets and materials. |
| Layout/relationships | `layout.js`, `skillsGraph.js`, `computationGraph.js` | Preserve meaningful content relations. Use station placement for the room and a separate numerical graph for the experiment. Current layer animation is not inference. |
| Local Studio | `studio.js`, `store.js`, `localMedia.js` | Reuse validated forms, drafts, history/import/export concepts. Adapt to station/content editing. Local editing is not secure shared administration. |
| Cloud code | `store.js`, SQL migration | Reuse as a starting point, not a security certification. Add revision checks, server-validated publication, MFA and private draft media. |
| Resume extraction | `resumeParser.js`, `docx.worker.js`, `resumeGraph.js` | Preserve local file validation/extraction. Future review/remove controls remain required. Keep resume grouping separate from numerical lab inference. |
| Tests | unit files, public/engine/worlds/Skills/Studio/resume browser suites | Retain behavior contracts; replace graph-specific visual assertions only with new behavior coverage. |

## Verified content inventory

Directly generated and validated the existing seed: **52 records, 65 scene nodes, 84 relationships**. Records: six sections, one About, six projects, five experiences (including an archived duplicate), one education, six skill categories, 23 skills and four contact entries. Existing scene nodes are migration input, not the new spatial layout.

| Project | Current destination evidence | Initial workstation content |
| --- | --- | --- |
| SightMate | GitHub repository URL | Source link and verified case study; no live demo promised. |
| Football Match Video Analysis System | GitHub repository URL | Source link and case study; no uploaded video currently present. |
| Google Maps Lead Intelligence Platform | GitHub repository URL | Source link and case study; no live hosted app currently supplied. |
| Kaatchi Media | `https://kaatchimedia.com/` | Candidate external website. Embeddability and current availability must be checked in the workstation phase. |
| FORCRUX | No project link or media in seed | Readable case study; unavailable preview state. |
| Punch Hero | No project link or media in seed | Clearly marked restoration study/in-progress evidence; no fabricated downloadable APK. |

All six project records currently have zero media entries. An immersive screen must not invent a project screenshot, video or running demo. The new renderer can show authored title/summary surfaces until real approved media exists. Existing resume: 129,159 bytes, SHA-256 `14AFDA724BF1E6AE381E5213CBB8B224C99A179C347FB57BFEF5A060432D9867`.

## Asset disposition

| Asset | Bytes | New-direction decision |
| --- | ---: | --- |
| `public/models/home.glb` | 336,188 | Archive as V3 reference; do not ship by default. |
| `projects.glb` | 29,544 | Same; existing spherical nucleus is not a workstation. |
| `skills.glb` | 59,624 | Same; not the numerical model. |
| `experience.glb` | 412,636 | Same; preserve animation source, no forced reuse. |
| `education.glb` | 333,068 | Same. |
| `contact.glb` | 279,956 | Same. |
| Deltha OTF/TTF | Existing local font assets | Retain in old build; exclude from the proposed visual system. |
| Original recovered references | Five immutable PNGs in `docs/references/recovered/` | Historical evidence only under the new direction. |

The prior direct GLB/generator inspection found smooth icosphere shells/cores, exported zero scales and large parent offsets—not a hidden detailed laboratory. `docs/references/glb-recovery-inventory.json` records the actual nodes, bounds and clips. The Blender generator and six `.blend` sources were found in Downloads. Their scale-repair technique is reusable; their visual form is optional. No new Blender assets are necessary for the initial procedural room.

## Security and deployment gaps

There is no configured Supabase project; the owner already requested setup documentation. The code has real API paths and RLS SQL, but only mocked remote tests have run. No live authentication, authorization, storage or cross-device publication is certified. The existing SQL permits owner writes directly to the public snapshot, has no expected-revision check, and stores uploaded media publicly; those contracts need revision for the new Studio. Its client-side checks are not sufficient server validation for a new schema.

Existing GitHub Pages workflows build/test on main. No host change is made in Phase 0. A new production Studio also needs response-header controls, particularly a restrictive embedding policy; the specification proposes a static host with header configuration. Hosting and backend setup remain explicit external dependencies.

## Evidence boundary

The latest complete pre-reset browser run covered 38 scenarios; later targeted runs covered the Studio layer fix and 17 Home/public/engine scenarios, with the final five engine checks passing after batching. This is V3 evidence only. A fresh unit run is recorded separately in `REVIEW_CHECKS.md`. The new review board is checked as a document, not as proof that the future application works. Current application code, lockfile, deployed website, cloud settings and secrets are unchanged by this phase.
