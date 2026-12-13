# CircuitLab

CircuitLab is a browser-only electronics workbench published on GitHub Pages. It has no accounts, authentication, backend, or hosted database. Projects and editor content stay in the user's browser.

## Current capabilities

- Responsive workspace dashboard and local project management
- Component reference catalogue and learning section
- Visual canvas with movable components
- Pin-level wire creation by selecting source and destination pins
- Component properties, switch state, undo/redo, and autosave
- Portable `.circuitlab` project import/export
- Arduino-style firmware editor and `.ino` download
- DC operating-point solver using modified nodal analysis (MNA)
- Resistor, DC source, switch, capacitor (DC open-circuit model), and ground support in the solver
- Automated solver tests run before deployment

## Run locally

```bash
npm install
npm test
npm run dev
```

## Deploy

GitHub Actions downloads the source archive, runs tests, builds the static Vite site, and deploys `dist` to GitHub Pages.

Published URL: https://soumyaranjan12.github.io/CircuitLab-Web-Starter/

## Engineering scope

The simulator is a DC operating-point engine, not a full SPICE transient/AC engine. Board references, sensors, displays, LEDs and actuators are currently catalogue/editor objects and are not yet electrically modeled. Firmware compilation, board flashing, live serial monitor, oscilloscope, PCB layout, and browser hardware APIs remain planned work. Browser hardware access depends on browser/device support and explicit user permission.
