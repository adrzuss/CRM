# Sidebar Independent Collapse with Persistence

**ID:** SPEC-001
**Title:** Sidebar Independent Collapse with Persistence
**Version:** 1.0.0
**Status:** Approved
**Authors:** Adrian
**Created:** 2026-12-05
**Updated:** 2026-12-05

---

## 1. Scope

### In Scope
- Remove Bootstrap accordion `data-parent` attribute from all 14 sidebar collapse elements to enable independent open/close behavior
- Implement `sidebar-state.js` (~2KB vanilla JavaScript) for localStorage-based persistence
- Map 14 collapse IDs to localStorage keys with format `sidebar:{collapseId}`
- Restore collapse state on page load before first paint
- Graceful degradation for private browsing, quota exceeded, and disabled localStorage
- Preserve existing mobile toggle behavior (off-canvas drawer)
- Maintain existing permission-based section visibility

### Out of Scope
- Server-side persistence or cross-device sync
- Animation customization beyond Bootstrap defaults
- New UI components or visual redesign
- Keyboard navigation enhancements (rely on Bootstrap defaults)
- Analytics or telemetry on collapse interactions

---

## 2. Functional Requirements

| ID | Requirement | Acceptance Criteria | Priority |
|----|-------------|---------------------|----------|
| FR-1 | Remove `data-parent` attribute from all 14 collapse elements | All 14 sidebar sections can be open simultaneously | P0 |
| FR-2 | Implement `sidebar-state.js` module with localStorage persistence | State survives page reload, browser close/reopen | P0 |
| FR-3 | Map 14 collapse IDs to localStorage keys | Keys follow pattern `sidebar:{collapseId}` | P0 |
| FR-4 | Restore collapse state before first paint | No flash of incorrect state on load | P0 |
| FR-5 | Handle private browsing / quota exceeded gracefully | No console errors, fallback to default collapsed state | P0 |
| FR-6 | Preserve mobile off-canvas drawer behavior | Mobile toggle opens/closes entire sidebar, not individual sections | P0 |
| FR-7 | Respect existing permission-based visibility | Hidden sections remain hidden regardless of saved state | P0 |
| FR-8 | Zero new dependencies | Only Bootstrap 5.3+ (existing) and vanilla JS | P0 |

### Collapse ID Mapping (14 sections)

| Collapse ID | Section |
|-------------|---------|
| `collapseClientes` | Clientes |
| `collapseCtaCteCli` | Cuenta Corriente Clientes |
| `collapseVentas` | Ventas |
| `collapseVentasListados` | Ventas - Listados |
| `collapseArticulos` | Artículos |
| `collapseArticulosListados` | Artículos - Listados |
| `collapseBancos` | Bancos |
| `collapseEntCredito` | Entidades de Crédito |
| `collapseCreditoPropio` | Crédito Propio |
| `collapseProveedores` | Proveedores |
| `collapseCompras` | Compras |
| `collapseGastos` | Gastos |
| `collapseCaja` | Caja |
| `collapseComisiones` | Comisiones |

---

## 3. Non-Functional Requirements

| Category | Requirement | Target |
|----------|-------------|--------|
| Performance | Script size (minified + gzipped) | ≤ 2 KB |
| Performance | State restore latency (DOMContentLoaded) | < 50 ms |
| Performance | localStorage read/write per interaction | < 5 ms |
| Reliability | Private browsing / quota handling | No errors, graceful fallback |
| Reliability | Cross-tab synchronization | Not required (optional enhancement) |
| Compatibility | Browsers | Chrome 90+, Firefox 88+, Safari 14+, Edge 90+ |
| Compatibility | Bootstrap version | 5.3+ |
| Security | XSS via localStorage | Keys are static, no user input |
| Maintainability | Single vanilla JS file, no build step | `static/js/sidebar-state.js` |
| Accessibility | ARIA attributes preserved | `aria-expanded`, `aria-controls` unchanged |

---

## 4. User Stories

| ID | Story | Acceptance Criteria |
|----|-------|---------------------|
| US-1 | As a sales agent, I want multiple sidebar sections open at once so I can quickly switch between Clientes, Ventas, and Artículos without re-expanding | All 14 sections can be expanded simultaneously; clicking one does not close others |
| US-2 | As a daily user, I want my sidebar layout to persist across sessions so I don't reconfigure it every login | After browser close/reopen, previously open sections remain open |
| US-3 | As a mobile user, I want the sidebar to work as an off-canvas drawer so it doesn't conflict with independent collapse | Mobile toggle opens/closes entire sidebar; individual section state preserved when drawer closes |
| US-4 | As a user in private browsing, I want the sidebar to work without errors so my workflow isn't broken | No console errors; sections default to collapsed when localStorage unavailable |
| US-5 | As an admin with restricted permissions, I want hidden sections to stay hidden regardless of saved state | Permission checks run after state restore; unauthorized sections never render |

---

## 5. UI/UX Requirements

### Desktop Independent Collapse
- All 14 collapse elements operate independently (no `data-parent` accordion behavior)
- Clicking a section header toggles only that section
- Multiple sections can be expanded simultaneously
- Bootstrap chevron icons rotate per-section (handled by Bootstrap)

### State Restoration Timing
- State must be read and applied **before first paint** to avoid flash
- Implementation: inline script in `<head>` or early `<body>` that reads localStorage and adds `.show` class to target collapse elements before Bootstrap initializes
- Alternative: apply `style="display: block"` inline on collapse `<div>` elements during Jinja2 render (requires server-side localStorage access — not available). Client-side early script is the approach.

### Mobile Toggle Behavior
- Existing mobile sidebar toggle (off-canvas drawer) unchanged
- When drawer opens: all sections retain their individual expanded/collapsed state
- When drawer closes: individual section states preserved for next open
- Mobile breakpoint: ≤ 768px (Bootstrap `lg` breakpoint per SB Admin 2)

### Permissions Integration
- Existing `@check_session` and permission logic in Jinja2 templates controls which `<li>`/`<a>` elements render
- Collapse state persistence only applies to sections that render
- If a section is hidden by permissions, its localStorage key is ignored (not deleted)

### Private Browsing / Quota Handling
- Wrap all localStorage access in `try/catch`
- On `SecurityError` (private browsing) or `QuotaExceededError`:
  - Silently fail (no console.error)
  - Fall back to default Bootstrap behavior (all collapsed)
  - Do not throw or break page functionality

---

## 6. Data Model

### localStorage Schema

```
Key:        sidebar:{collapseId}
Value:      "true" | "false"  (stringified boolean)
TTL:        None (persistent until cleared)
Scope:      Origin (https://domain.com or http://localhost:5000)
```

### Example Keys

```
sidebar:collapseClientes        → "true"
sidebar:collapseVentas          → "false"
sidebar:collapseArticulos       → "true"
... (14 total)
```

### State Object (in-memory, for reference)

```javascript
{
  collapseClientes: true,
  collapseCtaCteCli: false,
  collapseVentas: true,
  collapseVentasListados: false,
  collapseArticulos: true,
  collapseArticulosListados: false,
  collapseBancos: false,
  collapseEntCredito: false,
  collapseCreditoPropio: false,
  collapseProveedores: false,
  collapseCompras: false,
  collapseGastos: false,
  collapseCaja: false,
  collapseComisiones: false
}
```

---

## 7. API / Interfaces

**None** — This is a pure frontend feature with no backend API changes.

### JavaScript Module: `sidebar-state.js`

```javascript
// Public API (if needed for testing/extension)
const SidebarState = {
  // Initialize: read localStorage, apply .show classes, attach click listeners
  init: () => void,
  
  // Get current state for a collapse ID
  get: (collapseId: string) => boolean,
  
  // Set state for a collapse ID (called on click)
  set: (collapseId: string, expanded: boolean) => void,
  
  // Get all states as object
  getAll: () => Record<string, boolean>,
  
  // Clear all sidebar state (for testing/reset)
  clear: () => void
};
```

### Integration Points
- **Jinja2 Templates:** Each collapse `<div>` has `id="{collapseId}"` and `class="collapse"`
- **Bootstrap:** Uses `data-bs-toggle="collapse"` and `data-bs-target="#{collapseId}"` on triggers
- **Event Listeners:** Listen for `show.bs.collapse` / `hide.bs.collapse` to persist state

---

## 8. Dependencies

| Dependency | Version | Purpose |
|------------|---------|---------|
| Bootstrap | 5.3+ (existing) | Collapse component, ARIA, animations |
| localStorage | Web API | Persistence (no polyfill needed for target browsers) |

**No new npm/pip packages. No build step required.**

---

## 9. Constraints

| Constraint | Detail |
|------------|--------|
| Template Engine | Jinja2 (Flask) — collapse IDs must match template `id` attributes |
| Permissions | Existing role/permission system controls section visibility in templates |
| Theme | SB Admin 2 (Bootstrap-based) — markup structure must remain compatible |
| Mobile | Off-canvas drawer at ≤ 768px must not conflict with independent collapse |
| File Location | `static/js/sidebar-state.js` (served via Flask static) |
| Load Order | State restore script must run before Bootstrap collapse initialization |

---

## 10. Assumptions

| Assumption | Risk if False |
|------------|---------------|
| localStorage is available in target browsers | Private browsing handled gracefully (NFR) |
| Collapse IDs are stable and match between template and JS | Mapping drift → state not restored for changed IDs |
| Bootstrap 5.3+ Collapse API (`show.bs.collapse`, `hide.bs.collapse`) is used | Version mismatch → events not fired |
| No server-side rendering of collapse state | First-load flash if script runs late |
| 14 sections fixed; no dynamic addition/removal | New sections would need ID registration |

---

## 11. Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Flash of incorrect state on first load | Medium | High | Inline early script in `<head>` applying `.show` before paint |
| localStorage quota exceeded in storage-heavy apps | Low | Medium | Try/catch, silent fallback to defaults |
| Private browsing throws SecurityError | Medium | Medium | Try/catch, silent fallback |
| Mobile drawer conflicts with independent collapse | Low | High | Test at ≤768px; ensure drawer toggles container, not sections |
| Permission changes invalidate saved state | Low | Low | Permission check runs at render time; hidden sections ignore state |
| Cross-tab sync not implemented | N/A | Low | Not in scope; acceptable for v1 |
| Bootstrap version upgrade breaks events | Low | Medium | Pin Bootstrap 5.3+; test on upgrade |

---

## 12. Acceptance Criteria Summary

| AC ID | Scenario | Expected Result |
|-------|----------|-----------------|
| AC-1 | Click Collapse A, then Collapse B | Both remain open |
| AC-2 | Reload page after expanding 3 sections | Same 3 sections expanded |
| AC-3 | Close browser, reopen next day | Same sections expanded |
| AC-4 | Open in private/incognito window | No errors; all collapsed by default |
| AC-5 | Resize to mobile (≤768px), toggle drawer | Drawer opens/closes; section states preserved |
| AC-6 | User without "Ventas" permission logs in | Ventas section hidden; localStorage key ignored |
| AC-7 | localStorage full (quota exceeded) | No errors; graceful fallback |
| AC-8 | Script size check | `sidebar-state.js` ≤ 2 KB minified+gzipped |

---

*End of Specification*