# RetailVision AI — Smart Store Analytics Console

An interactive **Angular 18** retail computer-vision monitoring dashboard prototype built with TypeScript, SCSS, RxJS, and HTML5 Canvas. Designed as a calm, executive-ready command console that transforms simulated camera analytics telemetry into real-time occupancy, footfall, queue wait, and store-zone insights.

> **Note:** This repository is a white-labeled, standalone frontend portfolio showcase running entirely on simulated mock data—zero backend credentials, live cameras, or proprietary assets are included.

---

## Key Features

- **Zero-Scroll Executive Overview (`100vh`):** Fits cleanly above the fold on both standard laptops (`1366×745`) and desktops (`1400×920`) with live occupancy capacity gauge, shopper volume vs. staff exclusion breakdown, hourly crossline enter/exit flow chart, checkout queue SLA status, live camera switcher, and categorized operational alerts.
- **Dual-Theme Design System:** First-class **Swiss Light** (`#EFF1F5` / `#FFFFFF`) and **Obsidian Ambient Dark** (`#0B0D11` / `#14161D` / `#1B1E27`) themes with WCAG-checked contrast and clean geometric typography (`Plus Jakarta Sans` + `Inter`).
- **Interactive Thermal Floor Heatmap:** Custom HTML5 Canvas **Gaussian Kernel Density Estimation (KDE)** heatmap synchronized with a ranked store-zone leaderboard, palette/opacity controls, and a slide-over zone inspection drawer.
- **Full Multi-Tab Workflows (Zero Dead Stubs):**
  - **Cameras (`2×2` Quad & Focus Inspector):** Filterable 4-camera wall (`CAM-01`–`CAM-04`), simulated AI bounding overlays, diagnostics rail, and diagnostic snapshot tray.
  - **Queue Alerts & Incident Triage:** Filterable alert queue (`All`, `Critical`, `Queue`, `Staff`, `Resolved`), one-click staff dispatch, live POS #3 lane control, threshold policy sliders, and real-time Shift Incident Audit Log.
  - **Footfall Forecast & Staffing:** Observed vs. predicted hourly traffic slots (`Today + Remaining`, `Next 7 Days`, `Weekend Peak`) paired with a Shift Staffing Optimizer.
  - **Executive Reports & CSV Export:** 1:1 synced shopper demographics and sentiment views across `Today`, `Past 7 Days`, and `Past 30 Days`, complete with client-side CSV download.
  - **Global Workspace Search:** Live sidebar quick-jump popover searching views, cameras, store zones, and active alerts.

---

## Tech Stack

- **Framework:** Angular 18 (`@angular/core ^18.2.0`), TypeScript `~5.5`
- **Styling:** SCSS, custom dual-theme CSS tokens, Google Fonts (`Plus Jakarta Sans` & `Inter`)
- **Visualizations:** HTML5 2D Canvas (Gaussian KDE thermal engine), custom SVG gauges & interactive bar/flow charts, RxJS

---

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:4200/` in your browser.

To run a production build:

```bash
npm run build
```
