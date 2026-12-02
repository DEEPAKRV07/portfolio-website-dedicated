# Deepak R V

Deepak R V’s spatial portfolio is built around the supplied CoreWorld v3 layout. The shared Three.js experience keeps About, all six project case studies, Skills, Experience, Education, Contact and the developer workspace immediately accessible across desktop and mobile.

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

The static release artifact is `dist/`. The default development, build and preview commands open the 3D workshop. The earlier `foundry.html` bookmark continues to open the same implementation. The [CoreWorld captures and runtime results](docs/coreworld/) record desktop, tablet and mobile checks.

## Edit the portfolio

Studio manages records, links, media, content relationships, placement, docks and terrace archives. Drafts can be previewed in the actual workshop. The bundled factual records live in [portfolio.json](src/content/portfolio.json). A development workspace without a backend saves in the current browser. [Owner setup and publication](docs/DATA_AND_PUBLISHING.md)
