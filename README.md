# CircuitLab

CircuitLab is a browser-only electronics workbench published on GitHub Pages. It has no accounts, authentication, backend, or hosted database. Projects and editor content stay in the user's browser.

## Current capabilities

- Responsive workspace dashboard with project-specific circuit snapshots, open/delete actions, and local project management
- Dedicated full-screen circuit sandbox with a searchable 113-part component library across 18 categories
- HTML drag-and-drop placement, touch-friendly add controls, movable symbols, drag-to-connect pins, click-to-connect fallback, wire selection and deletion
- Guided electronics learning library with 15 lessons, worked examples, quick checks, progress tracking, and practical build exercises
- Component reference catalogue and learning section
- Visual canvas and component library with recognizable component artwork (resistor, capacitor, source, LED, switches, microcontroller boards, sensors, displays, and actuators), pin labels, and orthogonal pin-to-pin wiring
- Movable components and editable properties
- Component properties, switch state, undo/redo, and autosave to IndexedDB with localStorage fallback
- Portable `.circuitlab` project import/export
- Firmware editor with Arduino Uno, ESP32, and Raspberry Pi Pico starter templates
- `.ino` export and optional Web Serial monitor/send controls in supported Chromium browsers over HTTPS
- DC operating-point solver using modified nodal analysis (MNA)
- Bounded RC transient analysis using backward Euler, with capacitor-voltage plotting
- Resistor, DC source, switch, capacitor (DC open-circuit model), and ground support in the solver
- Automated solver regression tests (including floating circuits and unsupported reference parts) run before deployment

## Run locally

```bash
npm install
npm test
npm run dev
```

## Deploy

GitHub Actions downloads the source archive, runs tests, builds the static Vite site, and deploys `dist` to GitHub Pages.

Published URL: https://soumyaranjan12.github.io/CircuitLab-Web-Starter/

Full-screen sandbox: https://soumyaranjan12.github.io/CircuitLab-Web-Starter/sandbox.html

## Engineering scope

The simulator includes a DC operating-point engine and a bounded linear RC transient engine; it is not a full SPICE transient/AC/nonlinear engine. Board references, sensors, displays, LEDs and actuators are visual/reference objects and are not yet electrically modeled by the DC solver. The Web Serial panel can exchange serial data with a connected board where the browser and device support it, but it does not compile firmware, upload sketches, or flash boards. Full SPICE transient/AC/nonlinear simulation, firmware compilation and flashing, oscilloscope, PCB layout, and complete device-specific pin/electrical models are still outstanding. Browser hardware access requires a supported browser, HTTPS, a compatible device, and explicit user permission.
