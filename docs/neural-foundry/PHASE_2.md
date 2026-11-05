# Neural Foundry — Phase 2 numerical lab

5 November 2026 · User-authorized local implementation · Phase 3 not started

Phase 2 adds a genuine, inspectable XOR experiment to the isolated Foundry entry. The existing production application, content records, deployment and Phase 1 spatial flow remain in place. No numerical training begins on page load. This handoff does not authorize Phase 3.

## What is implemented

- A seeded **2 → 4 → 4 → 1** multilayer perceptron: 11 units, 28 weights, 9 biases and 37 parameters.
- Real forward values using `tanh` hidden layers and a sigmoid output; stable binary cross-entropy for labelled samples.
- Analytic backpropagation checked against central finite differences. The single-sample gradient and four-example full-batch mean are displayed separately.
- Bounded weight/bias editing with parameter revisions; exact full-batch SGD updates, before/after predictions, one-epoch training, continuous training, pause and seeded reset.
- Step/replay forward and backward traces that do not perform extra optimizer updates. Custom inputs are explicitly unlabeled and have no target or loss.
- A Worker as the sole calculation source. DOM values and 3D units/connections consume the same revisioned snapshot. Training pauses in hidden/offscreen states and resumes only if the visitor started it.
- A computational bench with 11 selectable ceramic/ink neuron housings and 28 signed connections, positive and negative visual encoding, activation cores, measured camera framing, keyboard selection and touch hit areas. On narrow phones, a sticky layer navigator focuses two adjacent layers at a time; the 2–4–4–1 data and complete prediction table remain unchanged. Visible-only picking prevents hidden neurons from intercepting touches.
- Responsive reading mode with the same records and controls if WebGL is unavailable.

The worker's seeded convergence test reaches all four XOR targets after 5,000 full-batch epochs with mean BCE below 0.002. This is a measured reference run for the default seed, not a promise for owner-edited parameters.

## Browser evidence

All captures below are real local browser screenshots. Full-page captures include the numerical controls; `*-world.png` isolates the scene view.

| View | Full lab | 3D bench |
| --- | --- | --- |
| Desktop 1440×960 | [Screenshot](phase2/desktop-lab.png) | [Screenshot](phase2/desktop-lab-world.png) |
| Tablet 768×1024 | [Screenshot](phase2/tablet-lab.png) | [Screenshot](phase2/tablet-lab-world.png) |
| Phone 390×844 | [Screenshot](phase2/mobile-lab.png) | [Screenshot](phase2/mobile-lab-world.png) |
| Small phone 320×720 | [Screenshot](phase2/small-mobile-lab.png) | [Screenshot](phase2/small-mobile-lab-world.png) |

The focused browser suite exercises actual pointer hover/click, keyboard selection, a touch tap at the outer 22 px of a 48 px hit target, parameter edits, one-epoch SGD arithmetic for all weights and biases, forward/backward replay, continuous training/pause, hidden-page pause/resume, reading mode, responsive overflow, phone layer switching (8, 16, 4 visible connections), and navigation away from the model. See [`foundry-phase2.spec.js`](../../tests/foundry-phase2.spec.js) and [`foundry-xor.test.js`](../../tests/foundry-xor.test.js).

## Measured local runtime

Captured in [performance.json](phase2/performance.json) with Edge 156 in a local headless desktop browser at 1440×960, without network/CPU throttling. It is not a physical-device result.

| Metric | Observed | Phase 2 desktop budget |
| --- | ---: | ---: |
| Draw calls | 60 | ≤180 |
| Triangles | 93,548 | ≤350,000 |
| p95 frame interval in the sample | 6.2 ms | ≤20 ms reference |
| Last measured render duration | 1.5 ms | Informational |
| Worker snapshots during training | 8.40/s | ≤10/s |
| Training throughput during sample | 3,289 epochs/s | Informational |

Automated phone-size layout and touch checks pass, but no physical Android/iOS device was available for FPS, memory or battery verification. The physical-phone performance gate remains **PARTIAL**. Headless GPU and timing figures must not be advertised as mobile-device performance.

## Acceptance results

| Check | Result | Evidence / limit |
| --- | --- | --- |
| Exact topology and parameter count | PASS | Unit and browser checks assert 2–4–4–1, 11 units, 28 weights and 9 biases. |
| Forward pass, labelled XOR loss and custom unlabeled inputs | PASS | Hand-computable zero-parameter fixture; stable extreme logits; custom inputs have no target/loss. |
| Backpropagation gradients | PASS | Every weight/bias gradient matches central finite differences within the test tolerances. |
| One-epoch update arithmetic and batch-mean distinction | PASS | Browser compares every updated parameter with `old − rate × meanGradient`; UI labels sample versus batch gradients. |
| Revision integrity across worker, DOM and 3D | PASS | Browser asserts matching revisions after edits and training; reset invalidates stale run IDs. |
| Forward/backward step and replay | PASS | Trace completes without incrementing the epoch or training during replay. |
| Optional training, pause, reset, hidden-tab lifecycle | PASS | Real Worker training advances only after request; pause/reset/navigation and hidden/visible transitions are exercised. |
| 3D selection and accessible controls | PASS | Pointer, keyboard, visible-layer-aware touch and DOM selectors synchronize; predictions scroll region is keyboard focusable. |
| Responsive layout and WebGL reading fallback | PASS | Browser checks 768, 390 and 320 px, phone layer navigation and no horizontal overflow, and usable numerical controls without canvas. |
| Local rendering/worker budgets | PASS | Desktop browser sample remains within draw, triangle, frame and snapshot-rate budgets above. |
| Physical phone performance | PARTIAL | No physical Android/iOS device was available. |
| Production isolation and complete regression/build gate | PASS | `npm test`: 52/52; full Playwright regression: 68/68 in 5.5 minutes; production and isolated Foundry builds both pass. Production Vite config, entries and public content remain unchanged. |

## Scope boundary and reproduction

The full six-project set and developer workspace remain Phase 3. Dedicated Experience and separate Education views remain Phase 4. Authenticated CMS/Studio remains Phase 5 and is not present as a secure feature. The public production entry and deployment are not changed. Both builds emit Vite's advisory for a chunk above 500 kB: the isolated Foundry world chunk is 594.43 kB raw / 151.35 kB gzip; the production GLTF loader chunk is 791.82 kB raw / 202.28 kB gzip. No deployment was performed. Physical-phone FPS, memory and battery remain unmeasured.

From `D:\Portfolio-V3`:

```powershell
npm test
npx playwright test tests/foundry-phase2.spec.js
npx playwright test
npm run build
npm run build:foundry
```

Run the local entry at `http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/lab`. The isolated build writes to `dist/foundry-phase2`; preview it with `npm run preview:foundry`. The production build still uses the original `vite.config.js` entries. No deployment or hosting change was performed.
