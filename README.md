# Neural Foundry

Deepak R V’s spatial portfolio runs in one Three.js workshop. The arrival console holds About, Contact and a private résumé reader. The project monitor contains all six case studies. Experience and Education have separate desks, Skills opens at the developer workspace, and the neural experiment sits in its own wing.

## Run locally

```sh
npm ci
npm run dev
```

Open the [workshop](http://127.0.0.1:5173/portfolio-website-dedicated/) or [Content Studio](http://127.0.0.1:5173/portfolio-website-dedicated/?studio). The map, section navigation, arrow keys and keyboard shortcuts use the same rover and docks. Reading mode also works without WebGL.

## Build and verify

```sh
npm test
npm run test:e2e
npm run build
npm run preview
```

The static release artifact is `dist/`. The default development, build and preview commands all use Neural Foundry. The earlier `foundry.html` bookmark continues to open the same implementation. The [current evidence](docs/neural-foundry/candidate/RESULTS.md) includes actual viewport captures and remaining release checks.

## Edit the portfolio

Studio manages records, links, media, content relationships, placement, docks and terrace archives. Drafts can be previewed in the actual workshop. The bundled factual records live in [portfolio.json](src/content/portfolio.json). A development workspace without a backend saves in the current browser. [Owner setup and publication](docs/DATA_AND_PUBLISHING.md)
