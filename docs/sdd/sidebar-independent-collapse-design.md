# SDD: Sidebar Independent Collapse with Persistence

**Feature:** Independent collapsible sidebar sections with localStorage persistence
**Project:** CRM (Flask/Jinja2/Bootstrap 5)
**Date:** 2026-12-05
**Status:** Design Phase

---

## 1. Component Architecture

### 1.1 Modules & Responsibilities

| Module | Responsibility | Location |
|--------|---------------|----------|
| `sidebar-state.js` | Core state management: localStorage read/write, collapse toggle API, event dispatching | `static/js/sidebar-state.js` |
| `sidebar-restore.js` | Inline script in base template: restores state before Bootstrap initializes (prevents flash) | `templates/base.html` (inline `<script>`) |
| `_sidebar.html` | Template: renders collapse triggers + content with proper IDs, ARIA, data attributes | `templates/partials/_sidebar.html` |
| `base.html` | Host page: includes restore script in `<head>`, loads sidebar-state.js module | `templates/base.html` |

### 1.2 Interfaces

#### `sidebar-state.js` Public API
```javascript
// Initialize module (call once on DOMContentLoaded)
SidebarState.init(options?: { storageKey?: string, collapseSelector?: string })

// Get current state for a collapse ID
SidebarState.getState(collapseId: string): boolean

// Set state programmatically (triggers Bootstrap + persistence)
SidebarState.setState(collapseId: string, expanded: boolean): void

// Toggle state
SidebarState.toggle(collapseId: string): void

// Subscribe to state changes
SidebarState.onChange(callback: (collapseId: string, expanded: boolean) => void): () => void

// Reset all to defaults
SidebarState.reset(): void
```

#### Events Dispatched (on `document`)
| Event | Detail | When |
|-------|--------|------|
| `sidebar:state-restored` | `{ collapseId, expanded }` | After initial restore from localStorage |
| `sidebar:state-changed` | `{ collapseId, expanded, source: 'user' \| 'restore' \| 'api' }` | Any state change |
| `sidebar:error` | `{ code: 'STORAGE_UNAVAILABLE' \| 'QUOTA_EXCEEDED' \| 'CORRUPTED_DATA', message }` | Error conditions |

---

## 2. State Machine

### 2.1 States per Collapse Element

```
┌─────────────┐     user click / API call     ┌──────────────┐
│  COLLAPSED  │ ─────────────────────────────► │  EXPANDING   │
└─────────────┘                                 └──────┬───────┘
       ▲                                                │
       │              Bootstrap transitionend           │
       │                  (show.bs.collapse)            │
       └────────────────────────────────────────────────┘
                              │
                              ▼
                      ┌──────────────┐
                      │   EXPANDED   │
                      └──────┬───────┘
                             │
              user click / API call
                             │
                             ▼
                      ┌──────────────┐
                      │  COLLAPSING  │
                      └──────┬───────┘
                             │
              Bootstrap transitionend
              (hide.bs.collapse)
                             │
                             ▼
                      ┌─────────────┐
                      │  COLLAPSED  │
                      └─────────────┘
```

### 2.2 Global States

| State | Description |
|-------|-------------|
| `UNINITIALIZED` | Module not yet initialized |
| `RESTORING` | Reading localStorage, applying to DOM |
| `READY` | Restore complete, listening for interactions |
| `ERROR` | Storage unavailable, operating in memory-only mode |

### 2.3 Transitions & Events

| From → To | Trigger | Action |
|-----------|---------|--------|
| `UNINITIALIZED` → `RESTORING` | `SidebarState.init()` | Read localStorage, parse JSON |
| `RESTORING` → `READY` | Parse success | Apply classes to DOM, dispatch `sidebar:state-restored` per element |
| `RESTORING` → `ERROR` | Storage error / corrupt JSON | Log error, dispatch `sidebar:error`, continue in memory-only |
| `READY` → `READY` | User clicks trigger | Toggle Bootstrap, persist to localStorage, dispatch `sidebar:state-changed` |
| `READY` → `READY` | API call `setState()` | Same as user click but `source: 'api'` |

---

## 3. Sequence Diagrams

### 3.1 Page Load Restoration

```mermaid
sequenceDiagram
    participant Browser
    participant base.html (inline script)
    participant sidebar-state.js
    participant localStorage
    participant Bootstrap

    Browser->>base.html: Parse HTML, encounter inline script in <head>
    base.html->>localStorage: getItem('sidebar-collapse-state')
    alt Data exists & valid JSON
        localStorage-->>base.html: Return JSON string
        base.html->>base.html: Parse JSON → { collapseId: boolean }
        loop For each collapseId in state
            base.html->>DOM: element.classList.toggle('show', expanded)
            base.html->>DOM: trigger.setAttribute('aria-expanded', expanded)
        end
        base.html->>document: dispatchEvent('sidebar:state-restored')
    else No data / corrupt / quota exceeded
        base.html->>console: warn("Sidebar state restore failed: <reason>")
        base.html->>document: dispatchEvent('sidebar:error')
    end
    Browser->>Bootstrap: Initialize collapse components (data-bs-toggle)
    Browser->>sidebar-state.js: Load module (defer)
    sidebar-state.js->>SidebarState: init()
    SidebarState->>SidebarState: Read current DOM state as source of truth
    SidebarState->>document: dispatchEvent('sidebar:state-restored') for each
    Note over SidebarState: State now in sync with DOM
```

### 3.2 User Toggle Interaction

```mermaid
sequenceDiagram
    participant User
    participant Trigger Link
    participant Bootstrap
    participant sidebar-state.js
    participant localStorage

    User->>Trigger Link: Click
    Trigger Link->>Bootstrap: data-bs-toggle="collapse" activates
    Bootstrap->>Collapse Element: show.bs.collapse / hide.bs.collapse
    Bootstrap->>Collapse Element: Transition animation
    Bootstrap->>Collapse Element: shown.bs.collapse / hidden.bs.collapse
    Collapse Element->>sidebar-state.js: Event listener on transitionend
    sidebar-state.js->>sidebar-state.js: Read final state (element.classList.contains('show'))
    sidebar-state.js->>localStorage: setItem('sidebar-collapse-state', JSON.stringify(allStates))
    alt Success
        localStorage-->>sidebar-state.js: OK
    else QuotaExceededError / SecurityError
        sidebar-state.js->>document: dispatchEvent('sidebar:error', { code: 'QUOTA_EXCEEDED' })
    end
    sidebar-state.js->>document: dispatchEvent('sidebar:state-changed', { collapseId, expanded, source: 'user' })
```

### 3.3 Mobile Off-Canvas Drawer Interaction

```mermaid
sequenceDiagram
    participant User
    participant Sidebar Toggle (hamburger)
    participant Off-canvas Drawer
    participant sidebar-state.js
    participant localStorage

    User->>Sidebar Toggle: Click (mobile)
    Sidebar Toggle->>Off-canvas Drawer: Bootstrap offcanvas.show
    Off-canvas Drawer->>Sidebar: Slide in (sidebar already rendered with restored state)
    Note over sidebar-state.js: No special handling needed - collapse state preserved in DOM
    User->>Collapse Trigger: Click inside drawer
    Collapse Trigger->>Bootstrap: Toggle collapse (same as desktop)
    Bootstrap->>sidebar-state.js: transitionend → persist
    sidebar-state.js->>localStorage: Save updated state
    User->>Sidebar Toggle: Click to close drawer
    Sidebar Toggle->>Off-canvas Drawer: Bootstrap offcanvas.hide
    Note over SidebarState: State persists for next drawer open
```

---

## 4. Data Flow

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   localStorage  │────►│  Inline Restore  │────►│      DOM        │
│  (persistent)   │     │  (base.html)     │     │  (source truth) │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                              ▲                           │
                              │        ┌──────────────────┴──────────────────┐
                              │        │                                     │
                              │        ▼                                     ▼
                     ┌──────────────────┐                          ┌──────────────────┐
                     │  sidebar-state.js │                          │   Bootstrap 5    │
                     │  (state manager)  │                          │  (collapse UI)   │
                     └────────┬─────────┘                          └────────┬─────────┘
                              │                                           │
                              │ 1. Listen: transitionend                  │
                              │ 2. Read: element.classList.contains('show')│
                              │ 3. Write: localStorage.setItem()          │
                              │ 4. Dispatch: CustomEvent                  │
                              │                                           │
                              └───────────────────────────────────────────┘
```

### 4.1 localStorage Schema

```json
{
  "collapseClientes": true,
  "collapseCtaCteCli": false,
  "collapseVentas": true,
  "collapseVentasListados": false,
  "collapseArticulos": true,
  "collapseArticulosListados": false,
  "collapseBancos": false,
  "collapseEntCredito": false,
  "collapseCreditoPropio": false,
  "collapseProveedores": false,
  "collapseCompras": false,
  "collapseGastos": false,
  "collapseCaja": false,
  "collapseComisiones": false
}
```

**Key:** `sidebar-collapse-state` (configurable via `SidebarState.init({ storageKey })`)

### 4.2 Bootstrap Events Used

| Event | Phase | Handler Action |
|-------|-------|----------------|
| `show.bs.collapse` | Before expand | None (let Bootstrap animate) |
| `shown.bs.collapse` | After expand | Read state, persist, dispatch |
| `hide.bs.collapse` | Before collapse | None |
| `hidden.bs.collapse` | After collapse | Read state, persist, dispatch |

> **Note:** We use `transitionend` on the collapse element as a single unified hook instead of separate shown/hidden listeners, reducing boilerplate.

---

## 5. Template Changes — `_sidebar.html`

### 5.1 Required Modifications

For **each of the 14 collapsible sections**, apply these changes:

#### A. Remove `data-parent="#accordionSidebar"` from collapse `<div>`
```html
<!-- BEFORE -->
<div id="collapseClientes" class="collapse" aria-labelledby="headingClientes"
    data-parent="#accordionSidebar">

<!-- AFTER -->
<div id="collapseClientes" class="collapse" aria-labelledby="headingClientes"
    data-bs-parent="#accordionSidebar">  <!-- Changed to data-bs-parent for BS5, but REMOVE entirely for independence -->
```

> **Decision:** Remove `data-bs-parent` entirely. This is the key change that makes collapses independent. Bootstrap 5 uses `data-bs-parent` for accordion behavior; without it, each collapse operates independently.

#### B. Ensure Trigger Link Has Correct ARIA
```html
<!-- Already correct in current template -->
<a class="nav-link collapsed" href="#" data-bs-toggle="collapse" data-bs-target="#collapseClientes"
    aria-expanded="true" aria-controls="collapseClientes">
```

> **Note:** `aria-expanded="true"` is the *initial* server-rendered value. The inline restore script will correct this to match localStorage before Bootstrap initializes.

#### C. Add `data-sidebar-collapse` Attribute (Optional but Recommended)
```html
<!-- On the trigger link -->
<a class="nav-link collapsed" href="#" data-bs-toggle="collapse" data-bs-target="#collapseClientes"
    aria-expanded="true" aria-controls="collapseClientes"
    data-sidebar-collapse="collapseClientes">  <!-- Explicit ID for JS selector resilience -->

<!-- On the collapse div -->
<div id="collapseClientes" class="collapse" aria-labelledby="headingClientes"
    data-sidebar-collapse-target="collapseClientes">
```

#### D. Fix `aria-labelledby` References
Current template has some incorrect `aria-labelledby` values (e.g., `headingClientes` used for multiple sections). Each collapse needs a unique label ID.

```html
<!-- Add explicit heading IDs -->
<!-- For collapseClientes -->
<a ... id="headingClientes" aria-controls="collapseClientes">Clientes</a>
<div id="collapseClientes" ... aria-labelledby="headingClientes">

<!-- For collapseCtaCteCli -->
<a ... id="headingCtaCteCli" aria-controls="collapseCtaCteCli">Cta. Cte.</a>
<div id="collapseCtaCteCli" ... aria-labelledby="headingCtaCteCli">
```

### 5.2 Complete Modified Section Example (Clientes)

```html
<!-- Nav Item - Clientes Collapse Menu -->
<li class="nav-item">
    <a class="nav-link collapsed" href="#" data-bs-toggle="collapse" data-bs-target="#collapseClientes"
        aria-expanded="true" aria-controls="collapseClientes"
        id="headingClientes" data-sidebar-collapse="collapseClientes">
        <i class="fas fa-fw fa-person"></i>
        <span>Clientes</span>
    </a>
    <div id="collapseClientes" class="collapse" aria-labelledby="headingClientes"
        data-sidebar-collapse-target="collapseClientes">
        <div class="bg-white py-2 collapse-inner rounded">
            <h6 class="collapse-header">Opciones de clientes:</h6>
            <a class="collapse-item {{ '' if tiene_permiso('ABM de clientes') else 'menu-disabled' }}" 
               {% if tiene_permiso('ABM de clientes') %}href="{{ url_for('clientes.clientes', id=0) }}"{% endif %}
               title="{{ '' if tiene_permiso('ABM de clientes') else 'Sin permiso para acceder' }}">ABM de clientes</a>
            <a class="collapse-item {{ '' if tiene_permiso('ABC de clientes') else 'menu-disabled' }}" 
               {% if tiene_permiso('ABC de clientes') %}href="{{ url_for('clientes.abc_clientes') }}"{% endif %}
               title="{{ '' if tiene_permiso('ABC de clientes') else 'Sin permiso para acceder' }}">ABC de clientes</a>
        </div>
    </div>
</li>
```

### 5.3 Sections Requiring Changes (All 14)

| Collapse ID | Heading ID (add) | Current `aria-labelledby` Issue |
|-------------|------------------|--------------------------------|
| `collapseClientes` | `headingClientes` | OK |
| `collapseCtaCteCli` | `headingCtaCteCli` | Uses `headingClientes` ❌ |
| `collapseVentas` | `headingVentas` | OK |
| `collapseVentasListados` | `headingVentasListados` | Uses `headingVentas` ❌ |
| `collapseArticulos` | `headingArticulos` | Uses `headingIngresos` ❌ |
| `collapseArticulosListados` | `headingArticulosListados` | Uses `headingIngresos` ❌ |
| `collapseBancos` | `headingBancos` | OK |
| `collapseEntCredito` | `headingEntCredito` | OK |
| `collapseCreditoPropio` | `headingCreditoPropio` | OK |
| `collapseProveedores` | `headingProveedores` | OK |
| `collapseCompras` | `headingCompras` | OK |
| `collapseGastos` | `headingGastos` | OK |
| `collapseCaja` | `headingCaja` | OK |
| `collapseComisiones` | `headingComisiones` | OK |

### 5.4 Non-Collapsible Items (No Changes)

- Dashboard (direct link)
- Dashboard Gerencial (direct link)
- Comisiones → Dashboard (direct link, line 373)
- Comisiones → Gestión (collapsible, line 379 - **include in 14**)

---

## 6. Base Template Integration — Inline Restoration Script

### 6.1 Placement in `base.html`

```html
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{% block title %}CRM{% endblock %}</title>
    
    <!-- Bootstrap CSS -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    
    <!-- ============================================================
         INLINE SIDEBAR STATE RESTORATION SCRIPT
         MUST RUN BEFORE BOOTSTRAP JS INITIALIZES COLLAPSE COMPONENTS
         ============================================================ -->
    <script>
    (function() {
        'use strict';
        const STORAGE_KEY = 'sidebar-collapse-state';
        const COLLAPSE_SELECTOR = '[data-sidebar-collapse-target]';
        
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (!stored) return;
            
            let state;
            try {
                state = JSON.parse(stored);
            } catch (e) {
                console.warn('[Sidebar] Corrupted localStorage data, ignoring:', e);
                // Optionally: localStorage.removeItem(STORAGE_KEY);
                return;
            }
            
            // Apply to DOM before Bootstrap initializes
            document.addEventListener('DOMContentLoaded', function() {
                const targets = document.querySelectorAll(COLLAPSE_SELECTOR);
                targets.forEach(function(el) {
                    const collapseId = el.getAttribute('data-sidebar-collapse-target');
                    if (!collapseId || !(collapseId in state)) return;
                    
                    const expanded = Boolean(state[collapseId]);
                    
                    // Toggle .show class
                    el.classList.toggle('show', expanded);
                    el.setAttribute('aria-expanded', expanded);
                    
                    // Sync trigger button
                    const trigger = document.querySelector(
                        '[data-sidebar-collapse="' + collapseId + '"]'
                    );
                    if (trigger) {
                        trigger.setAttribute('aria-expanded', expanded);
                        trigger.classList.toggle('collapsed', !expanded);
                    }
                    
                    // Dispatch restore event for JS module sync
                    document.dispatchEvent(new CustomEvent('sidebar:state-restored', {
                        detail: { collapseId, expanded, source: 'restore' }
                    }));
                });
            });
        } catch (err) {
            // Private browsing, quota exceeded, etc.
            console.warn('[Sidebar] State restore failed:', err);
            document.dispatchEvent(new CustomEvent('sidebar:error', {
                detail: { code: 'STORAGE_UNAVAILABLE', message: String(err) }
            }));
        }
    })();
    </script>
    <!-- ============================================================ -->
    
    {% block extra_head %}{% endblock %}
</head>
<body>
    <!-- Sidebar included here -->
    {% include 'partials/_sidebar.html' %}
    
    <!-- Main content -->
    <div id="content-wrapper">
        {% block content %}{% endblock %}
    </div>
    
    <!-- Bootstrap JS Bundle (includes Collapse) -->
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    
    <!-- Sidebar State Module (loads after Bootstrap) -->
    <script type="module" src="{{ url_for('static', filename='js/sidebar-state.js') }}"></script>
    
    {% block scripts %}{% endblock %}
</body>
</html>
```

### 6.2 Why Inline in `<head>`?

1. **Prevents Flash:** Runs during HTML parsing, before `DOMContentLoaded`, before Bootstrap initializes
2. **No Layout Shift:** Collapse elements have correct `.show` class before first paint
3. **Sync with Bootstrap:** Bootstrap reads initial `.show` class on initialization
4. **Event for Module:** Dispatches `sidebar:state-restored` so `sidebar-state.js` can hydrate its internal state

---

## 7. JavaScript Module Design — `sidebar-state.js`

### 7.1 File: `static/js/sidebar-state.js`

```javascript
/**
 * Sidebar Collapse State Manager
 * Independent collapsible sections with localStorage persistence
 * Compatible with Bootstrap 5 Collapse component
 */
(() => {
    'use strict';

    // ==================== Configuration ====================
    const DEFAULT_CONFIG = {
        storageKey: 'sidebar-collapse-state',
        collapseSelector: '[data-sidebar-collapse-target]',
        triggerSelector: '[data-sidebar-collapse]',
        debounceMs: 50  // Debounce localStorage writes
    };

    // ==================== Internal State ====================
    let config = { ...DEFAULT_CONFIG };
    let state = {};           // { collapseId: boolean }
    let initialized = false;
    let writeTimer = null;
    const changeListeners = new Set();
    let bootstrapReady = false;

    // ==================== Utility Functions ====================
    function getAllCollapseElements() {
        return Array.from(document.querySelectorAll(config.collapseSelector));
    }

    function getTriggerFor(collapseId) {
        return document.querySelector(
            config.triggerSelector + '[data-sidebar-collapse="' + collapseId + '"]'
        );
    }

    function readDomState() {
        const newState = {};
        getAllCollapseElements().forEach(el => {
            const id = el.getAttribute('data-sidebar-collapse-target');
            if (id) {
                newState[id] = el.classList.contains('show');
            }
        });
        return newState;
    }

    function writeToStorage(newState) {
        clearTimeout(writeTimer);
        writeTimer = setTimeout(() => {
            try {
                localStorage.setItem(config.storageKey, JSON.stringify(newState));
            } catch (err) {
                // Handle quota exceeded, private browsing, etc.
                dispatchError(
                    err.name === 'QuotaExceededError' ? 'QUOTA_EXCEEDED' : 'STORAGE_UNAVAILABLE',
                    err.message
                );
            }
        }, config.debounceMs);
    }

    function dispatchChange(collapseId, expanded, source) {
        const detail = { collapseId, expanded, source };
        document.dispatchEvent(new CustomEvent('sidebar:state-changed', { detail }));
        changeListeners.forEach(fn => {
            try { fn(collapseId, expanded, source); } catch (e) { console.error(e); }
        });
    }

    function dispatchError(code, message) {
        document.dispatchEvent(new CustomEvent('sidebar:error', {
            detail: { code, message }
        }));
    }

    function applyStateToElement(collapseId, expanded, triggerBootstrap = true) {
        const el = document.getElementById(collapseId);
        const trigger = getTriggerFor(collapseId);
        
        if (!el) return false;
        
        const currentlyExpanded = el.classList.contains('show');
        if (currentlyExpanded === expanded) return false; // No change
        
        if (triggerBootstrap && window.bootstrap?.Collapse) {
            // Use Bootstrap API for proper animation + ARIA sync
            const bsCollapse = bootstrap.Collapse.getOrCreateInstance(el);
            if (expanded) bsCollapse.show();
            else bsCollapse.hide();
        } else {
            // Fallback: direct DOM manipulation (used during restore)
            el.classList.toggle('show', expanded);
            el.setAttribute('aria-expanded', expanded);
            if (trigger) {
                trigger.setAttribute('aria-expanded', expanded);
                trigger.classList.toggle('collapsed', !expanded);
            }
        }
        return true;
    }

    // ==================== Public API ====================
    const SidebarState = {
        /**
         * Initialize the state manager
         * @param {Object} options - Configuration options
         * @param {string} options.storageKey - localStorage key
         * @param {string} options.collapseSelector - CSS selector for collapse elements
         */
        init(options = {}) {
            if (initialized) {
                console.warn('[SidebarState] Already initialized');
                return;
            }
            
            config = { ...DEFAULT_CONFIG, ...options };
            
            // 1. Hydrate from DOM (source of truth after inline restore)
            state = readDomState();
            
            // 2. Listen for Bootstrap collapse transitions
            document.addEventListener('transitionend', (e) => {
                // Only handle collapse transitions
                if (!e.target.matches(config.collapseSelector)) return;
                if (e.propertyName !== 'height') return; // Bootstrap uses height transition
                
                const collapseId = e.target.getAttribute('data-sidebar-collapse-target');
                if (!collapseId) return;
                
                const expanded = e.target.classList.contains('show');
                state[collapseId] = expanded;
                writeToStorage(state);
                dispatchChange(collapseId, expanded, 'user');
            }, true); // Use capture phase to catch before Bootstrap handlers
            
            // 3. Also listen for shown/hidden events as fallback
            document.addEventListener('shown.bs.collapse', (e) => {
                if (!e.target.matches(config.collapseSelector)) return;
                const collapseId = e.target.getAttribute('data-sidebar-collapse-target');
                if (!collapseId) return;
                const expanded = true;
                if (state[collapseId] !== expanded) {
                    state[collapseId] = expanded;
                    writeToStorage(state);
                    dispatchChange(collapseId, expanded, 'user');
                }
            });
            
            document.addEventListener('hidden.bs.collapse', (e) => {
                if (!e.target.matches(config.collapseSelector)) return;
                const collapseId = e.target.getAttribute('data-sidebar-collapse-target');
                if (!collapseId) return;
                const expanded = false;
                if (state[collapseId] !== expanded) {
                    state[collapseId] = expanded;
                    writeToStorage(state);
                    dispatchChange(collapseId, expanded, 'user');
                }
            });
            
            // 4. Handle mobile offcanvas - ensure state persists
            document.addEventListener('show.bs.offcanvas', () => {
                // Re-read DOM state when offcanvas opens (sidebar re-rendered?)
                state = readDomState();
            });
            
            initialized = true;
            
            // Dispatch ready event
            document.dispatchEvent(new CustomEvent('sidebar:ready', {
                detail: { state: { ...state } }
            }));
            
            console.log('[SidebarState] Initialized with', Object.keys(state).length, 'collapses');
        },

        /**
         * Get current expanded state for a collapse ID
         * @param {string} collapseId 
         * @returns {boolean|null} - null if not tracked
         */
        getState(collapseId) {
            return collapseId in state ? state[collapseId] : null;
        },

        /**
         * Set expanded state programmatically
         * @param {string} collapseId 
         * @param {boolean} expanded 
         */
        setState(collapseId, expanded) {
            if (!initialized) {
                console.error('[SidebarState] Not initialized. Call init() first.');
                return;
            }
            if (!(collapseId in state)) {
                console.warn('[SidebarState] Unknown collapseId:', collapseId);
                return;
            }
            
            const changed = applyStateToElement(collapseId, expanded, true);
            if (changed) {
                state[collapseId] = expanded;
                writeToStorage(state);
                dispatchChange(collapseId, expanded, 'api');
            }
        },

        /**
         * Toggle expanded state
         * @param {string} collapseId 
         */
        toggle(collapseId) {
            const current = this.getState(collapseId);
            if (current !== null) {
                this.setState(collapseId, !current);
            }
        },

        /**
         * Subscribe to state changes
         * @param {Function} callback - (collapseId, expanded, source) => void
         * @returns {Function} - Unsubscribe function
         */
        onChange(callback) {
            changeListeners.add(callback);
            return () => changeListeners.delete(callback);
        },

        /**
         * Reset all collapses to collapsed (false)
         */
        reset() {
            getAllCollapseElements().forEach(el => {
                const id = el.getAttribute('data-sidebar-collapse-target');
                if (id) {
                    this.setState(id, false);
                }
            });
        },

        /**
         * Get all current states (copy)
         * @returns {Object}
         */
        getAllStates() {
            return { ...state };
        },

        /**
         * Check if initialized
         */
        isInitialized() {
            return initialized;
        }
    };

    // ==================== Export ====================
    // Support both module and global (for inline script compatibility)
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SidebarState;
    } else {
        window.SidebarState = SidebarState;
    }
    
    // Auto-init on DOMContentLoaded if not already initialized by consumer
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            if (!initialized) SidebarState.init();
        });
    } else {
        // Already loaded
        if (!initialized) SidebarState.init();
    }
})();
```

### 7.2 Error Handling Matrix

| Error Condition | Detection | Handling |
|----------------|-----------|----------|
| `localStorage` unavailable (private browsing) | `SecurityError` on access | Dispatch `sidebar:error` with `STORAGE_UNAVAILABLE`, operate in-memory only |
| Quota exceeded | `QuotaExceededError` on `setItem` | Dispatch `sidebar:error` with `QUOTA_EXCEEDED`, skip persistence |
| Corrupted JSON in storage | `JSON.parse` throws | Dispatch `sidebar:error` with `CORRUPTED_DATA`, ignore stored data, use DOM defaults |
| Collapse element not found | `getElementById` returns null | Log warning, skip |
| Bootstrap not loaded | `window.bootstrap?.Collapse` undefined | Fallback to direct DOM manipulation |

### 7.3 Event Handler Details

```javascript
// Transitionend handler (primary)
// Fires on the collapse element when Bootstrap height transition completes
// propertyName === 'height' filters out other transitions
// Capture phase (true) ensures we see it before Bootstrap's own handlers

// shown.bs.collapse / hidden.bs.collapse (fallback)
// Bootstrap native events, more reliable across versions
// Only used if transitionend misses (e.g., instant collapse without animation)
```

---

## 8. CSS/Styling — No New CSS Required

### 8.1 Bootstrap Classes Leveraged

| Class | Purpose | Used On |
|-------|---------|---------|
| `.collapse` | Hide content by default | Collapse `<div>` |
| `.show` | Visible state (added by Bootstrap/JS) | Collapse `<div>` |
| `.collapsed` | Visual indicator on trigger (rotates chevron) | Trigger `<a>` |
| `.collapse-inner` | Inner styling (white bg, padding, rounded) | Inner `<div>` |
| `.collapse-header` | Section header styling | `<h6>` |

### 8.2 Existing Template Classes (Unchanged)

The current template already uses:
- `bg-white py-2 collapse-inner rounded` — content wrapper
- `collapse-header` — section titles
- `collapse-item` — menu items
- `menu-disabled` — permission-disabled items (opacity + pointer-events)

### 8.3 Optional Enhancement (No CSS File Changes)

If chevron rotation is desired on triggers, add to existing CSS or inline style:

```css
/* In existing static/css/style.css or similar */
.nav-link[data-bs-toggle="collapse"]::after {
    content: "\f107"; /* FontAwesome chevron-down */
    font-family: "Font Awesome 6 Free";
    font-weight: 900;
    float: right;
    transition: transform 0.2s ease;
}
.nav-link[data-bs-toggle="collapse"][aria-expanded="true"]::after {
    transform: rotate(180deg);
}
.nav-link[data-bs-toggle="collapse"].collapsed::after {
    transform: rotate(0deg);
}
```

> **Note:** Current template doesn't show chevrons. This is optional enhancement, not required for functionality.

---

## 9. Permission Integration

### 9.1 Render-Time vs Runtime

| Aspect | When | Mechanism |
|--------|------|-----------|
| **Menu item visibility** | Render-time (Jinja2) | `{% if tiene_permiso('...') %}` — item not in DOM if no permission |
| **Collapse section visibility** | Render-time (Jinja2) | Entire `<li>` omitted if user has no permissions for ANY item inside |
| **Collapse state persistence** | Runtime (JS) | localStorage per collapse ID, independent of permissions |
| **Disabled styling** | Render-time | `menu-disabled` class + `title="Sin permiso..."` |

### 9.2 Critical Rule: Collapse Container Only Rendered If Has Accessible Children

```jinja2
{# In _sidebar.html - pseudo-code for each section #}
{% set has_access = tiene_permiso('Perm1') or tiene_permiso('Perm2') or ... %}
{% if has_access %}
<li class="nav-item">
    <a ...>Section Title</a>
    <div id="collapseX" class="collapse" ...>
        {# Only permitted items rendered inside #}
    </div>
</li>
{% endif %}
```

> **Current Template Check:** The existing template renders collapses even if all children are disabled (they get `menu-disabled` class). This is acceptable — the collapse header shows but items are disabled. However, for cleaner UX, consider wrapping each section in a permission check.

### 9.3 State Persistence with Permission Changes

- **Scenario:** User gains/loses permission for a section
- **Behavior:** localStorage still has old state
- **Resolution:** On next login, inline restore script applies state. If collapse container not rendered (no permission), the restore script simply skips it (element not found). No error.
- **When permission granted later:** Collapse renders with default Bootstrap state (collapsed). User can expand; state saved going forward.

---

## 10. Mobile Behavior — Off-Canvas Drawer

### 10.1 Current Structure (from base.html context)

```html
<!-- Sidebar toggle button (desktop only) -->
<button class="rounded-circle border-0" id="sidebarToggle"></button>

<!-- Mobile: Sidebar becomes off-canvas drawer -->
<!-- Triggered by navbar-toggler in top navbar -->
```

### 10.2 Interaction Flow

1. **Page Load:** Inline restore script runs → collapse state applied to sidebar DOM
2. **Mobile User Opens Drawer:** Bootstrap offcanvas shows sidebar (already has correct `.show` classes)
3. **User Toggles Collapse:** Works identically to desktop → state persisted
4. **User Closes Drawer:** Offcanvas hides, sidebar DOM remains with state intact
5. **Re-open Drawer:** State preserved (no re-render)

### 10.3 No Special Code Needed

Because:
- Sidebar is **not re-rendered** when offcanvas opens/closes (it's the same DOM element)
- Collapse state lives in DOM classes (`.show`)
- `sidebar-state.js` listens on `document` for transitions regardless of viewport
- localStorage persistence works identically

### 10.4 Edge Case: Sidebar Re-rendered via HTMX/AJAX

If sidebar is ever loaded dynamically:
```javascript
// After HTMX swap or AJAX inject
SidebarState.init(); // Re-initializes, reads current DOM state
```

---

## 11. Error Handling — Detailed

### 11.1 Private Browsing / Storage Unavailable

```javascript
// In inline restore script AND sidebar-state.js
try {
    localStorage.setItem('test', 'test');
    localStorage.removeItem('test');
    storageAvailable = true;
} catch (e) {
    storageAvailable = false;
}
```

**Behavior:**
- Inline script: Catches error, dispatches `sidebar:error`, continues without restore
- Module: Sets internal flag `storageAvailable = false`, skips `writeToStorage`, operates in-memory

### 11.2 Quota Exceeded

```javascript
// In writeToStorage()
catch (err) {
    if (err.name === 'QuotaExceededError') {
        dispatchError('QUOTA_EXCEEDED', 'localStorage quota exceeded');
        // Could implement LRU eviction here if needed
    }
}
```

**Behavior:** State change events still fire, UI works, just not persisted.

### 11.3 Corrupted Data

```javascript
// In inline restore script
try {
    state = JSON.parse(stored);
} catch (e) {
    console.warn('Corrupted sidebar state, resetting');
    localStorage.removeItem(STORAGE_KEY); // Clean up
    dispatchError('CORRUPTED_DATA', 'Invalid JSON in localStorage');
}
```

**Behavior:** Fresh start, all collapses default to Bootstrap initial state (collapsed per template).

### 11.4 Error Event Schema

```javascript
// All errors dispatch:
document.dispatchEvent(new CustomEvent('sidebar:error', {
    detail: {
        code: 'STORAGE_UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'CORRUPTED_DATA',
        message: 'Human-readable description',
        timestamp: Date.now()
    }
}));

// Consumers can listen:
document.addEventListener('sidebar:error', (e) => {
    // Log to monitoring service, show toast, etc.
    console.error('[Sidebar Error]', e.detail.code, e.detail.message);
});
```

---

## 12. Testing Strategy

### 12.1 Unit Tests (Jest + JSDOM)

```javascript
// tests/sidebar-state.test.js
import { SidebarState } from '../static/js/sidebar-state.js';

describe('SidebarState', () => {
    beforeEach(() => {
        // Setup DOM with 3 collapse elements
        document.body.innerHTML = `
            <a data-sidebar-collapse="collapseA" href="#"></a>
            <div id="collapseA" data-sidebar-collapse-target="collapseA" class="collapse"></div>
            <a data-sidebar-collapse="collapseB" href="#"></a>
            <div id="collapseB" data-sidebar-collapse-target="collapseB" class="collapse"></div>
            <a data-sidebar-collapse="collapseC" href="#"></a>
            <div id="collapseC" data-sidebar-collapse-target="collapseC" class="collapse"></div>
        `;
        localStorage.clear();
        SidebarState.init();
    });

    test('init reads DOM state', () => {
        expect(SidebarState.getState('collapseA')).toBe(false);
    });

    test('setState expands collapse', () => {
        SidebarState.setState('collapseA', true);
        expect(document.getElementById('collapseA').classList.contains('show')).toBe(true);
        expect(SidebarState.getState('collapseA')).toBe(true);
    });

    test('toggle flips state', () => {
        SidebarState.setState('collapseA', true);
        SidebarState.toggle('collapseA');
        expect(SidebarState.getState('collapseA')).toBe(false);
    });

    test('persists to localStorage', () => {
        SidebarState.setState('collapseA', true);
        // Wait for debounce
        return new Promise(r => setTimeout(r, 60)).then(() => {
            const stored = JSON.parse(localStorage.getItem('sidebar-collapse-state'));
            expect(stored.collapseA).toBe(true);
        });
    });

    test('dispatches state-changed event', () => {
        const fn = jest.fn();
        SidebarState.onChange(fn);
        SidebarState.setState('collapseA', true);
        expect(fn).toHaveBeenCalledWith('collapseA', true, 'api');
    });

    test('handles missing collapseId gracefully', () => {
        expect(() => SidebarState.setState('nonexistent', true)).not.toThrow();
    });

    test('reset collapses all', () => {
        SidebarState.setState('collapseA', true);
        SidebarState.setState('collapseB', true);
        SidebarState.reset();
        expect(SidebarState.getState('collapseA')).toBe(false);
        expect(SidebarState.getState('collapseB')).toBe(false);
    });
});
```

### 12.2 Integration Tests (Playwright)

```python
# tests/test_sidebar_persistence.py
import pytest
from playwright.sync_api import Page, expect

@pytest.fixture
def logged_in_page(page: Page, base_url):
    # Login fixture
    page.goto(f"{base_url}/login")
    page.fill('input[name="username"]', 'testuser')
    page.fill('input[name="password"]', 'testpass')
    page.click('button[type="submit"]')
    page.wait_for_url(f"{base_url}/")
    return page

def test_collapse_persists_across_page_loads(logged_in_page: Page):
    page = logged_in_page
    
    # Expand "Clientes" section
    page.click('[data-sidebar-collapse="collapseClientes"]')
    expect(page.locator('#collapseClientes')).to_have_class('collapse show')
    
    # Navigate away and back
    page.goto(page.url)  # Reload
    page.wait_for_load_state('domcontentloaded')
    
    # Section should still be expanded
    expect(page.locator('#collapseClientes')).to_have_class('collapse show')

def test_multiple_independent_collapses(logged_in_page: Page):
    page = logged_in_page
    
    # Expand Clientes
    page.click('[data-sidebar-collapse="collapseClientes"]')
    # Expand Ventas
    page.click('[data-sidebar-collapse="collapseVentas"]')
    
    # Both should be open simultaneously (independent)
    expect(page.locator('#collapseClientes')).to_have_class('collapse show')
    expect(page.locator('#collapseVentas')).to_have_class('collapse show')
    
    # Collapse Clientes
    page.click('[data-sidebar-collapse="collapseClientes"]')
    expect(page.locator('#collapseClientes')).not_to_have_class('show')
    expect(page.locator('#collapseVentas')).to_have_class('collapse show')

def test_mobile_offcanvas_preserves_state(logged_in_page: Page):
    page = logged_in_page
    
    # Set viewport to mobile
    page.set_viewport_size({"width": 375, "height": 667})
    
    # Open offcanvas drawer
    page.click('#navbar-toggler')  # Assuming this is the mobile toggle
    page.wait_for_selector('.offcanvas.show')
    
    # Expand a section inside drawer
    page.click('[data-sidebar-collapse="collapseArticulos"]')
    expect(page.locator('#collapseArticulos')).to_have_class('collapse show')
    
    # Close drawer
    page.click('.offcanvas-backdrop')  # Or close button
    page.wait_for_selector('.offcanvas.show', state='detached')
    
    # Re-open drawer
    page.click('#navbar-toggler')
    page.wait_for_selector('.offcanvas.show')
    
    # State should persist
    expect(page.locator('#collapseArticulos')).to_have_class('collapse show')
```

### 12.3 E2E Scenarios

| Scenario | Steps | Expected |
|----------|-------|----------|
| **Cold start** | Open app first time | All collapses collapsed (default) |
| **User expands 3 sections** | Click 3 triggers | All 3 open simultaneously |
| **Page reload** | F5 or navigate away/back | Same 3 sections open |
| **New browser tab** | Open same app in new tab | Same 3 sections open (shared localStorage) |
| **Private browsing** | Open in incognito | Works, no persistence across sessions |
| **Permission change** | Admin grants permission, user refreshes | New section appears collapsed, user can expand |
| **Mobile drawer** | Open drawer, toggle, close, reopen | State preserved |
| **Corrupted localStorage** | Manually corrupt JSON, reload | Graceful fallback, all collapsed, error logged |

### 12.4 Accessibility Testing

- [ ] `aria-expanded` on triggers matches visual state
- [ ] `aria-controls` points to correct collapse ID
- [ ] `aria-labelledby` on collapse points to trigger ID
- [ ] Keyboard navigation: Tab to trigger, Enter/Space toggles
- [ ] Screen reader announces expanded/collapsed state
- [ ] Focus management: trigger retains focus after toggle

---

## 13. Rollback Plan

### 13.1 Revert Steps (If Issues Arise)

| Step | Action | Files |
|------|--------|-------|
| 1 | Remove inline restore script from `base.html` | `templates/base.html` |
| 2 | Delete `static/js/sidebar-state.js` | `static/js/sidebar-state.js` |
| 3 | Restore `data-parent="#accordionSidebar"` on all collapse `<div>` elements | `templates/partials/_sidebar.html` |
| 4 | Restore original `aria-labelledby` values (or fix to correct unique IDs) | `templates/partials/_sidebar.html` |
| 5 | Remove `data-sidebar-collapse` and `data-sidebar-collapse-target` attributes | `templates/partials/_sidebar.html` |
| 6 | Clear localStorage key `sidebar-collapse-state` (optional, user-side) | DevTools / user action |

### 13.2 Git-Based Rollback

```bash
# If committed as single feature commit
git revert <commit-hash>

# If multiple commits
git revert <commit-1> <commit-2> ...

# Or reset branch (if not pushed)
git reset --hard HEAD~n
```

### 13.3 Feature Flag Alternative (If Gradual Rollout Needed)

Add to `utils/config.py` or environment variable:
```python
SIDEBAR_INDEPENDENT_COLLAPSE = True  # or False to disable
```

In `base.html`:
```jinja2
{% if config.SIDEBAR_INDEPENDENT_COLLAPSE %}
    <!-- Inline restore script -->
    <script>...</script>
{% endif %}
```

In `_sidebar.html`:
```jinja2
{% if config.SIDEBAR_INDEPENDENT_COLLAPSE %}
    <!-- Independent collapse markup (no data-parent) -->
{% else %}
    <!-- Original accordion markup (with data-parent) -->
{% endif %}
```

---

## Appendix A: Complete Collapse ID Reference

| # | Collapse ID | Section | Heading ID (Required) | Current `aria-labelledby` |
|---|-------------|---------|----------------------|---------------------------|
| 1 | `collapseClientes` | Clientes | `headingClientes` | `headingClientes` ✓ |
| 2 | `collapseCtaCteCli` | Cta. Cte. | `headingCtaCteCli` | `headingClientes` ✗ |
| 3 | `collapseVentas` | Ventas | `headingVentas` | `headingVentas` ✓ |
| 4 | `collapseVentasListados` | Listados (Ventas) | `headingVentasListados` | `headingVentas` ✗ |
| 5 | `collapseArticulos` | Artículos | `headingArticulos` | `headingIngresos` ✗ |
| 6 | `collapseArticulosListados` | Listados (Artículos) | `headingArticulosListados` | `headingIngresos` ✗ |
| 7 | `collapseBancos` | Bancos | `headingBancos` | `headingBancos` ✓ |
| 8 | `collapseEntCredito` | Tarjetas | `headingEntCredito` | `headingEntCredito` ✓ |
| 9 | `collapseCreditoPropio` | Crédito propio | `headingCreditoPropio` | `headingCreditoPropio` ✓ |
| 10 | `collapseProveedores` | Proveedores | `headingProveedores` | `headingProveedores` ✓ |
| 11 | `collapseCompras` | Compras | `headingCompras` | `headingCompras` ✓ |
| 12 | `collapseGastos` | Gastos | `headingGastos` | `headingGastos` ✓ |
| 13 | `collapseCaja` | Caja | `headingCaja` | `headingCaja` ✓ |
| 14 | `collapseComisiones` | Gestión (Comisiones) | `headingComisiones` | `headingComisiones` ✓ |

---

## Appendix B: File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `templates/base.html` | Add | Inline restore script in `<head>` |
| `templates/base.html` | Add | Load `sidebar-state.js` as module after Bootstrap |
| `templates/partials/_sidebar.html` | Modify | 14 collapse sections: remove `data-parent`, add `data-sidebar-collapse*` attrs, fix `aria-labelledby` |
| `static/js/sidebar-state.js` | Create | New module (≈200 lines) |
| `docs/sdd/sidebar-independent-collapse-design.md` | Create | This document |

---

**End of Design Document**