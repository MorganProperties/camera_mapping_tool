# Security Audit Report — Camera Mapping Tool

**Date:** 2026-02-12
**Scope:** Full client-side codebase (`index.html`, `js/app.js`, `css/styles.css`, third-party libs)
**Auditor:** Claude Code (automated static analysis)

---

## Executive Summary

The Camera Mapping Tool is a client-side-only web application with no server, no network requests, and no authentication. Its attack surface is limited primarily to **locally loaded project files** (JSON) and **user-supplied images**. The application runs entirely in the browser under the `file://` protocol, which provides some inherent sandboxing.

**Overall risk: LOW** — No critical or high-severity vulnerabilities were identified. Several medium and low findings relate to DOM-based XSS vectors through `innerHTML` and the absence of a Content Security Policy.

---

## Findings Summary

| # | Severity | Category | Finding |
|---|----------|----------|---------|
| 1 | **Medium** | XSS (DOM) | `innerHTML` used with user-controlled data in sidebar list rendering |
| 2 | **Medium** | XSS (DOM) | `innerHTML` used with pin IDs in FOV cone SVG rendering |
| 3 | **Medium** | XSS (DOM) | `innerHTML` used in budget breakdown rendering |
| 4 | **Medium** | Untrusted Data | No validation/sanitization of loaded JSON project files |
| 5 | **Low** | CSP | No Content Security Policy header or meta tag |
| 6 | **Low** | Third-party Libs | Minified third-party libraries (`jspdf`, `html2canvas`) with unknown versions |
| 7 | **Low** | Data Exposure | Full base64 image embedded in project save files |
| 8 | **Low** | Prototype Pollution | `Object.assign` used with deserialized JSON data |
| 9 | **Info** | Best Practice | `window.app` exposes the full App instance globally |
| 10 | **Info** | Best Practice | `console.log` debug statements left in production code |
| 11 | **Info** | Best Practice | ID generation uses `Date.now()` (predictable, not cryptographically random) |

---

## Detailed Findings

### 1. DOM XSS via `innerHTML` in Sidebar List Rendering (Medium)

**Location:** `js/app.js:1880`, `js/app.js:1967-1976`, `js/app.js:1979-1991`, `js/app.js:2009-2021`

**Description:** The `updatePinList()` method in `UIManager` builds HTML strings using template literals that interpolate user-controlled values — specifically `pin.name`, `pin.id`, `pin.price`, `conn.name`, `conn.id`, `building.name`, and `building.id`. This HTML is then assigned via `innerHTML`.

```js
// Line 1968 — pin.id and pin.name interpolated directly into HTML
return `
    <div class="pin-list-item" data-id="${pin.id}">
        ...
        <div>${pin.name}</div>
        <div class="pin-type">${typeLabel}</div>
    </div>
`;
```

**Attack vector:** If a malicious project file is loaded containing a pin with `name: "<img src=x onerror=alert(1)>"`, the script would execute when the sidebar renders. Since projects are loaded from local JSON files, the attacker would need to trick the user into loading a crafted `.json` file.

**Risk context:** The `file://` protocol limits cookie/session theft, but code execution in the browser context could still read local files (in some browsers), exfiltrate project data, or modify the DOM.

**Recommendation:** Use `textContent` or `createElement` + `textContent` instead of string interpolation into `innerHTML`. Alternatively, sanitize all user-controlled strings before HTML insertion.

---

### 2. DOM XSS via `innerHTML` in FOV Cone SVG (Medium)

**Location:** `js/app.js:1124-1129`

**Description:** The `updateFovConeShape()` method in `PinManager` builds SVG markup using `innerHTML` and interpolates `pin.id` directly into `data-pin-id` attributes:

```js
svg.innerHTML = `
    <path class="fov-cone-shape" d="M ${ox} ${oy} L ${x1} ${y1} ..."/>
    <circle ... data-pin-id="${pin.id}" data-handle="range"/>
    ...
`;
```

**Attack vector:** A crafted project file with a malicious `pin.id` value (e.g., containing `"><script>...`) could inject arbitrary SVG/HTML. While numeric coordinate values (`ox`, `oy`, etc.) are computed internally and are safe, the `pin.id` comes from deserialized JSON.

**Recommendation:** Use `document.createElementNS` to build SVG elements programmatically (as already done elsewhere in the code), or sanitize `pin.id` before interpolation.

---

### 3. DOM XSS via `innerHTML` in Budget Breakdown (Medium)

**Location:** `js/app.js:1673-1683`

**Description:** The `BudgetManager.update()` method constructs HTML for the budget breakdown panel using template literals:

```js
breakdownHTML += `<div class="breakdown-item"><span>New Cameras x${cameras.length}</span><span>$${cameraTotal}</span></div>`;
```

**Risk context:** The values used here (`cameras.length`, `cameraTotal`) are computed from internal state and are numeric, making this **lower risk** than Finding #1. However, using `innerHTML` establishes a pattern that could become dangerous if the template is modified to include user-controlled strings.

**Recommendation:** Use DOM APIs (`createElement`/`textContent`) for consistency and defense in depth.

---

### 4. No Validation of Loaded Project Files (Medium)

**Location:** `js/app.js:3226-3273`

**Description:** The `loadProject()` method parses a user-supplied JSON file and passes its contents directly into `setState()` methods across all managers without any schema validation:

```js
const project = JSON.parse(text);
if (project.pins) this.pinManager.setState(project.pins);
if (project.connections) this.connectionManager.setState(project.connections);
// ...
```

The `setState` methods trust the structure and values of the deserialized data completely. Malformed data could cause:
- XSS through crafted `name` or `id` fields (see Findings #1-2)
- Unexpected application behavior through invalid types, extreme numeric values, or extra properties
- Potential prototype pollution through `Object.assign` with attacker-controlled keys (see Finding #8)

**Recommendation:** Validate the project JSON against a schema before applying it. At minimum, validate that:
- `pin.id` and `pin.name` are strings with reasonable length limits
- `pin.type` is one of the known enum values
- Numeric fields (`price`, `fovAngle`, coordinates) are finite numbers within expected ranges
- No unexpected properties are present

---

### 5. No Content Security Policy (Low)

**Location:** `index.html`

**Description:** The HTML file contains no CSP `<meta>` tag. While CSP headers are typically delivered by a server (and the app runs on `file://`), a CSP meta tag would provide defense-in-depth against XSS:

```html
<meta http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'">
```

**Risk context:** Since the app uses `file://`, CSP enforcement varies by browser. Some browsers ignore CSP on `file://` origins. Still, adding it provides protection if the app is ever served over HTTP.

**Recommendation:** Add a restrictive CSP meta tag. If the app may be served via HTTP in the future, this becomes more important.

---

### 6. Third-Party Libraries Without Version Tracking (Low)

**Location:** `js/lib/jspdf.umd.min.js`, `js/lib/html2canvas.min.js`

**Description:** The project includes two minified third-party libraries loaded as local files:
- **jsPDF** — PDF generation
- **html2canvas** — DOM-to-canvas rendering

These files are minified with no version comments, no `package.json`, and no lockfile. There is no mechanism to track which versions are in use or whether they contain known vulnerabilities.

**Recommendation:**
- Add a comment at the top of each lib file noting the version and download source
- Periodically check these libraries against CVE databases (e.g., Snyk, npm audit)
- Consider using Subresource Integrity (SRI) if ever loading from a CDN

---

### 7. Full Base64 Image in Project Save Files (Low)

**Location:** `js/app.js:2571`

**Description:** When saving a project, the full floor plan image is embedded as a base64 data URL in the JSON file:

```js
const project = {
    version: 1,
    image: this.imageDataURL,  // Full base64 of the uploaded image
    ...
};
```

**Risk context:** Project files could become very large (tens of MB for high-resolution images). If shared (e.g., email, cloud storage), the embedded image data could unintentionally expose sensitive floor plan information. There is no option to save without the image or to strip it.

**Recommendation:** This is an architectural decision rather than a vulnerability. Consider:
- Warning users about file size before saving
- Offering a "save without image" option for sharing project data only
- Documenting that project files contain the full image

---

### 8. Potential Prototype Pollution via `Object.assign` (Low)

**Location:** `js/app.js:533`, `js/app.js:848`, `js/app.js:1442`

**Description:** `Object.assign` is used to merge updates into existing objects:

```js
Object.assign(connection, updates);  // Line 533
Object.assign(building, updates);    // Line 848
Object.assign(pin, updates);         // Line 1442
```

If the `updates` object (from deserialized JSON) contains keys like `__proto__`, `constructor`, or `prototype`, this could lead to prototype pollution. In practice, the `updates` objects come from UI input handlers (safe) or from `setState` which directly assigns properties (also safe in current code). However, if the code evolves to pass deserialized JSON directly to these methods, it would become exploitable.

**Recommendation:** Freeze or validate update objects, or use a whitelist of allowed keys when merging.

---

### 9. Global `window.app` Exposure (Info)

**Location:** `js/app.js:3278`

**Description:** The App instance is attached to `window.app`, giving full access to all managers, pins, connections, and internal state from the browser console:

```js
window.app = new App();
```

**Risk context:** This is primarily a development convenience. In a `file://` context, there is no cross-origin risk. However, if malicious JavaScript were somehow injected (via XSS), it would have easy access to the full application state.

**Recommendation:** Acceptable for a local tool. Remove if the app is ever deployed to a web server.

---

### 10. Debug `console.log` Statements in Production (Info)

**Location:** `js/app.js:1403`, `js/app.js:1411`, `js/app.js:1419`, `js/app.js:1422`, `js/app.js:2052`, `js/app.js:2062`

**Description:** Several `console.log` calls remain in the `selectPin()` and `showPinProperties()` methods:

```js
console.log('selectPin called with id:', id);
console.log('selectedPin:', this.selectedPin);
console.log('Calling onPinSelect callback');
```

**Risk context:** These leak internal state information to anyone with the browser console open. Not a security risk in a local tool, but indicates incomplete cleanup.

**Recommendation:** Remove debug logging before any distribution.

---

### 11. Predictable ID Generation (Info)

**Location:** `js/app.js:971`, `js/app.js:399`, `js/app.js:695`

**Description:** Entity IDs are generated using `Date.now()`:

```js
const id = `${type}-${Date.now()}`;        // Pins
id: `connection-${Date.now()}`              // Connections
id: `building-${Date.now()}`               // Buildings
```

**Risk context:** These IDs are predictable and could collide if two entities are created in the same millisecond. For a single-user local tool, this is negligible. IDs are only used internally for DOM lookups and are not security-sensitive.

**Recommendation:** Acceptable for current use. Use `crypto.randomUUID()` if uniqueness guarantees become important.

---

## Items Not Found (Positive Observations)

- **No network requests:** The app makes zero HTTP/HTTPS requests. No data exfiltration risk.
- **No cookies or local storage:** No persistent state is stored in the browser.
- **No `eval()` or `Function()` constructor:** No dynamic code execution.
- **No URL parameter parsing:** No reflected XSS vectors.
- **File input is type-restricted:** Image upload accepts only `image/png, image/jpeg`. Project load accepts only `.json`.
- **IIFE pattern:** The app code is wrapped in an IIFE, preventing global namespace pollution (except the intentional `window.app`).
- **Modal confirmations:** Destructive actions (delete, new project) require user confirmation.
- **`textContent` used correctly:** For most DOM text updates (labels, budget values, modal messages), the safe `textContent` property is used rather than `innerHTML`.

---

## Recommendations Summary (Priority Order)

1. **Sanitize user-controlled strings before `innerHTML` insertion** — Replace string interpolation in `createPinListItem()`, `createConnectionListItem()`, `createBuildingListItem()`, and `createAntennaListItem()` with DOM API calls using `textContent`. This eliminates all DOM XSS vectors.

2. **Validate project file structure on load** — Add basic schema validation in `loadProject()` to reject malformed or malicious JSON before passing data to `setState()` methods.

3. **Sanitize or validate `pin.id` in SVG `innerHTML`** — Either build SVG elements programmatically in `updateFovConeShape()` or validate that `pin.id` matches the expected `${type}-${timestamp}` pattern.

4. **Add version tracking for third-party libraries** — Document the versions of jsPDF and html2canvas being used.

5. **Remove debug `console.log` statements** — Clean up before any distribution.

6. **Add CSP meta tag** — Provides defense-in-depth, especially if the app is ever served over HTTP.

---

## Threat Model Context

| Threat | Likelihood | Impact | Mitigated? |
|--------|-----------|--------|------------|
| Malicious project file (XSS) | Low | Medium | Partially (textContent used in most places, but not all) |
| Malicious project file (data corruption) | Low | Low | No validation |
| Cross-site attack | N/A | N/A | N/A (runs on file://, no server) |
| Data theft via network | N/A | N/A | N/A (no network requests) |
| Supply chain (compromised lib) | Very Low | High | No version tracking |
| Local file exfiltration | Very Low | Medium | Limited by file:// sandbox |

---

*End of report.*
