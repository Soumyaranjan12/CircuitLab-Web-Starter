# CircuitLab

A browser-only electronics workbench. No accounts, authentication, backend or hosted database. Projects are stored locally in your browser using `localStorage`.

## Features in this first build
- Responsive dark workspace dashboard
- Local project creation and deletion
- Draggable visual circuit canvas with component properties\n- Wire-mode connections between placed components\n- Portable `.circuitlab` JSON project export and import\n- Local autosave of circuit layout and editor contents
- Starter C++/Arduino sketch editor with `.ino` export
- Searchable component reference catalogue
- Learning path starter content
- GitHub Pages deployment on every push to `main`

## Run locally

```bash
npm install
npm run dev
```

## Deploy
1. In GitHub, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push to `main`; the workflow builds and deploys the `dist` directory.

Published URL: https://soumyaranjan12.github.io/CircuitLab-Web-Starter/

## Current limitations
The sandbox is a visual layout tool, not an electrical simulator. Firmware compilation, board upload, live serial monitor, circuit wiring and SPICE simulation are not implemented yet. Browser APIs such as Web Serial are the planned path for supported hardware access.
