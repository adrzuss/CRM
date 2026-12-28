/**
 * Sidebar Collapse State Manager
 * Handles independent collapse/expand state persistence via localStorage
 * Feature flag: window.SIDEBAR_COLLAPSE_ENABLED (default: true)
 */

const STORAGE_KEY = 'sidebar-collapse-state';
const DEBOUNCE_MS = 150;

// Default state: all 14 sections expanded (true = expanded, false = collapsed)
const DEFAULT_STATE = {
  collapseClientes: true,
  collapseCtaCteCli: true,
  collapseVentas: true,
  collapseVentasListados: true,
  collapseArticulos: true,
  collapseArticulosListados: true,
  collapseBancos: true,
  collapseEntCredito: true,
  collapseCreditoPropio: true,
  collapseProveedores: true,
  collapseCompras: true,
  collapseGastos: true,
  collapseCaja: true,
  collapseComisiones: true
};

// Collapse IDs in order for reference
const COLLAPSE_IDS = Object.keys(DEFAULT_STATE);

let debounceTimer = null;
let changeListeners = [];
let errorListeners = [];
let isInitialized = false;
let currentState = { ...DEFAULT_STATE };

/**
 * Check if feature is enabled
 * @returns {boolean}
 */
function isEnabled() {
  return window.SIDEBAR_COLLAPSE_ENABLED !== false;
}

/**
 * Dispatch custom event
 * @param {string} eventName
 * @param {object} detail
 */
function dispatchEvent(eventName, detail = {}) {
  const event = new CustomEvent(eventName, { detail });
  window.dispatchEvent(event);
}

/**
 * Notify change listeners
 * @param {string} collapseId
 * @param {boolean} isExpanded
 */
function notifyChange(collapseId, isExpanded) {
  changeListeners.forEach(listener => {
    try {
      listener(collapseId, isExpanded, { ...currentState });
    } catch (e) {
      console.error('Sidebar state change listener error:', e);
    }
  });
}

/**
 * Notify error listeners
 * @param {Error} error
 * @param {string} context
 */
function notifyError(error, context) {
  errorListeners.forEach(listener => {
    try {
      listener(error, context);
    } catch (e) {
      console.error('Sidebar state error listener error:', e);
    }
  });
  dispatchEvent('sidebar:error', { error: error.message, context });
}

/**
 * Read state from localStorage
 * @returns {object}
 */
function readFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Merge with defaults to handle new collapse IDs
      return { ...DEFAULT_STATE, ...parsed };
    }
  } catch (e) {
    notifyError(e, 'readFromStorage');
  }
  return { ...DEFAULT_STATE };
}

/**
 * Write state to localStorage (debounced)
 * @param {object} state
 */
function writeToStorage(state) {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      notifyError(e, 'writeToStorage');
    }
  }, DEBOUNCE_MS);
}

/**
 * Apply state to DOM elements
 * @param {object} state
 */
function applyStateToDOM(state) {
  if (!isEnabled()) return;

  COLLAPSE_IDS.forEach(id => {
    const collapseEl = document.getElementById(id);
    const triggerEl = document.querySelector(`[data-collapse-id="${id}"]`);

    if (collapseEl) {
      const isExpanded = state[id] !== false;
      const bsCollapse = bootstrap.Collapse.getOrCreateInstance(collapseEl, { toggle: false });

      if (isExpanded) {
        bsCollapse.show();
      } else {
        bsCollapse.hide();
      }

      // Update trigger aria-expanded
      if (triggerEl) {
        triggerEl.setAttribute('aria-expanded', isExpanded.toString());
        triggerEl.classList.toggle('collapsed', !isExpanded);
      }
    }
  });
}

/**
 * Get current state
 * @returns {object}
 */
function getState() {
  return { ...currentState };
}

/**
 * Set state for specific collapse ID
 * @param {string} collapseId
 * @param {boolean} isExpanded
 */
function setState(collapseId, isExpanded) {
  if (!COLLAPSE_IDS.includes(collapseId)) {
    const error = new Error(`Invalid collapse ID: ${collapseId}`);
    notifyError(error, 'setState');
    return;
  }

  currentState[collapseId] = isExpanded;
  writeToStorage(currentState);

  const collapseEl = document.getElementById(collapseId);
  if (collapseEl) {
    const bsCollapse = bootstrap.Collapse.getOrCreateInstance(collapseEl, { toggle: false });
    if (isExpanded) {
      bsCollapse.show();
    } else {
      bsCollapse.hide();
    }
  }

  notifyChange(collapseId, isExpanded);
  dispatchEvent('sidebar:state-changed', { collapseId, isExpanded, state: { ...currentState } });
}

/**
 * Toggle collapse state
 * @param {string} collapseId
 * @returns {boolean} new state
 */
function toggle(collapseId) {
  const newState = !currentState[collapseId];
  setState(collapseId, newState);
  return newState;
}

/**
 * Expand a section
 * @param {string} collapseId
 */
function expand(collapseId) {
  setState(collapseId, true);
}

/**
 * Collapse a section
 * @param {string} collapseId
 */
function collapse(collapseId) {
  setState(collapseId, false);
}

/**
 * Expand all sections
 */
function expandAll() {
  COLLAPSE_IDS.forEach(id => {
    currentState[id] = true;
  });
  writeToStorage(currentState);
  applyStateToDOM(currentState);
  COLLAPSE_IDS.forEach(id => notifyChange(id, true));
  dispatchEvent('sidebar:state-changed', { action: 'expandAll', state: { ...currentState } });
}

/**
 * Collapse all sections
 */
function collapseAll() {
  COLLAPSE_IDS.forEach(id => {
    currentState[id] = false;
  });
  writeToStorage(currentState);
  applyStateToDOM(currentState);
  COLLAPSE_IDS.forEach(id => notifyChange(id, false));
  dispatchEvent('sidebar:state-changed', { action: 'collapseAll', state: { ...currentState } });
}

/**
 * Reset to default state (all expanded)
 */
function reset() {
  currentState = { ...DEFAULT_STATE };
  writeToStorage(currentState);
  applyStateToDOM(currentState);
  COLLAPSE_IDS.forEach(id => notifyChange(id, true));
  dispatchEvent('sidebar:state-changed', { action: 'reset', state: { ...currentState } });
}

/**
 * Subscribe to state changes
 * @param {Function} listener - callback(collapseId, isExpanded, fullState)
 * @returns {Function} unsubscribe function
 */
function onChange(listener) {
  changeListeners.push(listener);
  return () => {
    const idx = changeListeners.indexOf(listener);
    if (idx !== -1) changeListeners.splice(idx, 1);
  };
}

/**
 * Subscribe to errors
 * @param {Function} listener - callback(error, context)
 * @returns {Function} unsubscribe function
 */
function onError(listener) {
  errorListeners.push(listener);
  return () => {
    const idx = errorListeners.indexOf(listener);
    if (idx !== -1) errorListeners.splice(idx, 1);
  };
}

/**
 * Initialize the sidebar state manager
 * Reads from localStorage, applies to DOM, sets up event listeners
 */
function init() {
  if (isInitialized) return;
  if (!isEnabled()) {
    console.log('Sidebar collapse feature disabled via feature flag');
    return;
  }

  // Check for pre-restored state from inline script
  if (window.__SIDEBAR_INITIAL_STATE__) {
    currentState = { ...DEFAULT_STATE, ...window.__SIDEBAR_INITIAL_STATE__ };
  } else {
    currentState = readFromStorage();
  }

  // Apply initial state to DOM
  applyStateToDOM(currentState);

  // Set up event listeners on collapse elements
  COLLAPSE_IDS.forEach(id => {
    const collapseEl = document.getElementById(id);
    if (collapseEl) {
      // Primary: transitionend event (fires after Bootstrap collapse animation)
      collapseEl.addEventListener('transitionend', (e) => {
        if (e.propertyName === 'height') {
          const isExpanded = collapseEl.classList.contains('show');
          if (currentState[id] !== isExpanded) {
            currentState[id] = isExpanded;
            writeToStorage(currentState);
            notifyChange(id, isExpanded);
            dispatchEvent('sidebar:state-changed', { collapseId: id, isExpanded, state: { ...currentState } });
          }
        }
      });

      // Fallback: Bootstrap events
      collapseEl.addEventListener('shown.bs.collapse', () => {
        if (!currentState[id]) {
          currentState[id] = true;
          writeToStorage(currentState);
          notifyChange(id, true);
          dispatchEvent('sidebar:state-changed', { collapseId: id, isExpanded: true, state: { ...currentState } });
        }
      });

      collapseEl.addEventListener('hidden.bs.collapse', () => {
        if (currentState[id]) {
          currentState[id] = false;
          writeToStorage(currentState);
          notifyChange(id, false);
          dispatchEvent('sidebar:state-changed', { collapseId: id, isExpanded: false, state: { ...currentState } });
        }
      });
    }
  });

  isInitialized = true;
  dispatchEvent('sidebar:state-restored', { state: { ...currentState } });
  console.log('SidebarState initialized with state:', currentState);
}

// Export as a module singleton
const SidebarState = {
  init,
  getState,
  setState,
  toggle,
  expand,
  collapse,
  expandAll,
  collapseAll,
  reset,
  onChange,
  onError,
  isEnabled,
  COLLAPSE_IDS,
  DEFAULT_STATE
};

export { SidebarState };
export default SidebarState;