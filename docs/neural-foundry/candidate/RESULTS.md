# Neural Foundry launch candidate

The site root opens Deepak’s 3D workshop. The six projects share one workstation. Experience and Education occupy separate desks in the front aisle. About and Contact open at Arrival, and Skills opens at the developer desk. The numerical lab occupies a side wing. The static production artifact lives in `dist/`.

The bundled résumé matches the supplied PDF byte for byte (SHA-256 `14afda724bf1e6ae381e5213cbb8b224c99a179c347fb57bfef5a060432d9867`). Content Studio retains the profile, six case studies, career and education records, 23 skills and four contact destinations.

## Visual review

These images come from the production build in Edge. Each row follows ordinary navigation from Home to Experience, then to Projects and Activate screen. The reader, project picker and links operate inside the monitor. Long records scroll within its screen.

| Viewport | Home | Experience | Projects |
| --- | --- | --- | --- |
| Desktop 1440 × 960 | [Workshop](desktop-home.png) | [Experience desk](desktop-experience.png) | [Kaatchi monitor](desktop-projects.png) |
| Tablet 820 × 1180 | [Workshop](tablet-home.png) | [Experience desk](tablet-experience.png) | [Kaatchi monitor](tablet-projects.png) |
| Phone 390 × 844 | [Workshop](phone-home.png) | [Experience desk](phone-experience.png) | [Kaatchi monitor](phone-projects.png) |

The scene uses procedural desks and rover geometry, timber and stone materials, an outdoor panorama and a textured landscape. The phone uses lighter foliage and contact shading. The same HTML text and controls serve the 3D monitor and the WebGL fallback. The capture script also checks horizontal overflow, resource failures and errors. [Render observations](render-checks.json) · [Environment asset credits](../../../src/foundry/assets/ENVIRONMENT.md)

## Functional acceptance

The original Phase 1 isolation requirement was superseded by the owner’s instruction to retire the green application locally. Git retains the pre-removal checkpoint at `80292ff`. The old renderer, models, font, duplicate site entries and checkpoint site copies have been removed from the active project. The public deployment was untouched. The following checks reflect the current workshop. Earlier interaction recordings document the original slice. [Phase 1 evidence](../phase1/RESULTS.md)

| Check | Result | Evidence and scope |
| --- | --- | --- |
| 01 · Site entry | PASS | The default build serves one workshop. Saved section URLs and the old editor bookmark reach the corresponding Foundry destination. The browser checks for requests to retired assets. |
| 02 · Rover and docking | PASS | The navigation tests drive the route graph, check swept clearance, reach exact docks and exercise an unreachable route. [Journeys](navigation.json) |
| 03 · Interruption and history | PASS | Desktop browser journeys exercise a new destination mid-trip, Skip, Back and returning to Overview. [Interruptions](navigation.json) |
| 04 · Camera | PASS | Orbit, zoom, reset, drag rejection, picking the Projects monitor, focus on docking and releasing camera input to the active monitor have browser coverage. |
| 05 · Input | PASS | Keyboard and touch-emulated journeys, arrow navigation, section shortcuts, reduced motion and accessibility checks exercised in Edge. |
| 06 · Project workstation | PASS | Six case studies use the same PC. Activation opens the selected record and switching projects keeps the reader on the monitor. |
| 07 · Remote preview | PARTIAL | Desktop, tablet and phone frame modes, timeout, retry and teardown are tested. Kaatchi does not supply the cooperative readiness message. Its link and independently readable case study remain available. [Preview evidence](../phase1/live-preview.json) |
| 08 · Supplied media | PARTIAL | The record presents the supplied link and information. No owner-provided Kaatchi walkthrough or screenshot collection was available to verify. |
| 09 · Pathways | PASS | Travel events, documented project relationships and the optional XOR worker use separate state and data. Selecting or leaving a project updates its pathways. |
| 10 · Data extension | PASS | A fixture adds a record, route, dock and relationship without renderer changes. The owner can also add, duplicate, reorder, hide, publish or remove a connected terrace archive through Studio. [Fixture](navigation.json) |
| 11 · Reading and motion | PASS | Reduced-motion travel docks directly. The reading mode presents the same sections without WebGL. |
| 12 · Responsive layout | PASS | Desktop, tablet and phone views were captured. The suite adds small-phone, landscape and reflow checks. |
| 13 · Performance | PARTIAL | The measured desktop and emulated phone runs fit the transfer, resource and frame budgets. A physical Android phone was unavailable. See conditions below. |
| 14 · Runtime and regressions | PASS | The production build, unit/database tests and browser journeys run locally. Chromium, Firefox and WebKit opened the 3D workshop, Experience, Projects, the screen and Home. [Engine versions and results](browsers.json) |
| 15 · Review evidence | PASS | Reproducible release build, screenshot script, measured runtime data, integration evidence and recovery checkpoint accompany the candidate. |

## Performance

Headless Edge on Windows used the AMD Radeon GPU via ANGLE/D3D11. Three cache-disabled contexts per profile sampled the trip to Projects. Timing starts at navigation. Each frame result covers 600 runtime samples. The GPU, OS and browser-process caches could remain warm between contexts. The Home screenshots provide a separate overview resource measurement. [All six runs](performance.json) · [Home scene counters](render-checks.json)

| Measurement | Desktop, 10 Mbps / 100 ms | Phone emulation, 4 Mbps / 150 ms, 4× CPU |
| --- | --- | --- |
| First contentful paint | 0.42–0.63 s | 1.08–1.12 s |
| WebGL ready | 1.22–2.52 s | 4.36–5.51 s |
| Encoded transfer through docking | 0.70 MB | 0.55 MB |
| Travel frame interval, p95 | 12.2–12.3 ms | 18.3–18.4 ms |
| Home draw calls / triangles | 133 / 153,128 | 74 / 83,358 |
| Estimated resident texture allocation | 47 MiB | 18.91 MiB |

The navigation and readable content appear before the 3D scene finishes loading. Vite reports a size warning for the shared Three.js module. The résumé parser and Studio are loaded on demand.

## Owner editing and launch dependencies

A real local owner signed in with a password, enrolled and verified a TOTP authenticator, saved a draft and published through Supabase Auth, PostgREST and PostgreSQL. A separate signed-out browser read that publication. The API rejected an anonymous draft request and a password-only owner write. Independent SQL tests exercise non-owner writes, stale revisions and private asset policies. [Owner integration results](local-owner.json)

Local browser editing, media, project relationships, publication history and connected archive editing are available in the development Studio. A public build with no backend reads the bundled portfolio. The owner has not provisioned a hosted Supabase project. Hosted authentication redirects, Storage uploads, signed media retrieval and revocation through a real Storage HTTP service still need verification against the selected project. The built release includes response headers for a compatible static host. DNS and deployment await owner review. [Owner setup](../../DATA_AND_PUBLISHING.md)
