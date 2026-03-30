# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Camera Mapping Tool — a browser-based application for placing cameras and network drops on a floor plan image, drawing connections between them, and computing project cost estimates. It runs entirely client-side with no build step, server, or dependencies.

## Running the App

Open `index.html` directly in a browser (works with `file://` protocol). No build tools, package manager, or dev server required.

## Architecture

The application is split into separate files under `js/`, each wrapped in an IIFE and sharing state via the `window.CMT` namespace (for `file://` compatibility — no ES modules). Scripts are loaded in dependency order in `index.html`.

### File structure

- **`js/config.js`** — Shared globals (`DEFAULT_CAMERA_PRICE`, `DEFAULT_SWITCH_PRICE`, etc.) and helper functions (`isCameraType`, `isAccessControlType`) on `window.CMT`.
- **`js/MapManager.js`** — Owns the pannable/zoomable canvas. Handles coordinate transforms between screen and image space (`screenToImageCoords`). Delegates click events to callbacks based on the current mode.
- **`js/ConnectionManager.js`** — Manages point-to-point connection lines rendered in an SVG overlay. Supports endpoint snapping (within `snapDistance` of 15 image-px) and a two-click creation flow with a preview line.
- **`js/BuildingManager.js`** — Manages free-form building polygons and rectangles. Provides point-in-polygon testing for pin-to-building association.
- **`js/PinManager.js`** — Manages all pin types (drops, cameras, switches, NVRs, access control). Handles pin rendering (inline SVG icons), drag-to-move, selection, and FOV cone rendering/dragging for cameras.
- **`js/BudgetManager.js`** — Computes cost summaries from equipment prices and connection costs. Updates the sidebar budget panel DOM directly.
- **`js/UIManager.js`** — Manages the sidebar: pin/connection/building list, properties panel, delete confirmation modal, and keyboard shortcuts.
- **`js/main.js`** — Top-level `App` class orchestrator. Wires together all managers, sets up toolbar button handlers, handles project save/load, CSV/PDF export, and phase management. Initializes on `DOMContentLoaded`.

### Rendering layers (in `index.html` inside `#mapCanvas`)

1. `<img #layoutImage>` — the uploaded floor plan
2. `<svg #connectionsLayer>` — SVG lines and endpoint circles for connections
3. `<svg #fovLayer>` — (reserved, currently unused; FOV cones are rendered inside pin elements)
4. `<div #pinsLayer>` — absolutely-positioned div elements for each pin

All layers share the same CSS transform applied to `#mapCanvas` by `MapManager.applyTransform()`.

### Project file format

Save/load serializes to JSON with keys: `version`, `image` (base64 data URL), `pins`, `connections`, `budget`, `map`. Each manager has `getState()`/`setState()` methods. Backward compatibility handles old `cameraType`/`customPrice` fields.

### Visibility filters

Toggle buttons on the toolbar add/remove CSS classes (`hide-drops`, `hide-cameras`, `hide-fov`, `hidden`) to the pins and connections layers to control visibility.

## Key Conventions

- No ES modules — each file uses an IIFE and the `window.CMT` namespace for `file://` compatibility.
- Pin IDs use `${type}-${Date.now()}` format.
- Coordinates are always in image-space (pixels relative to the uploaded image's natural dimensions).
- Global defaults (e.g. `CMT.DEFAULT_CAMERA_PRICE`) are defined in `config.js` and shared across managers.
- CSS uses a dark navy/blue color scheme with specific hex values (`#0a1628`, `#0f2847`, `#1e4976`, `#38bdf8`, `#7dd3fc`).
