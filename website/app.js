/**
 * Interactive Chrome extension popup simulation & page-wide highlight controller.
 */

/**
 * Counts how many `.glint-hl` elements are currently active for the selected mode and enabled state.
 * @returns {number} Active highlight count across the page
 */
function countActiveHighlights() {
  const enabled = document.body.getAttribute('data-glint-enabled') === 'true';
  if (!enabled) return 0;

  const mode = document.body.getAttribute('data-glint-mode') || 'balanced';
  const selector =
    mode === 'minimal'
      ? '.glint-hl[data-tier="primary"]'
      : mode === 'balanced'
        ? '.glint-hl[data-tier="primary"], .glint-hl[data-tier="supporting"]'
        : '.glint-hl';

  return document.querySelectorAll(selector).length;
}

/**
 * Updates the popup highlight counter badge to reflect active page-wide highlights.
 */
function syncHighlightCount() {
  const countEl = document.getElementById('popup-count');
  if (countEl) {
    countEl.textContent = String(countActiveHighlights());
  }
}

/**
 * Wires the right-side GlintRead popup controls to live page-wide highlight attributes.
 */
function initInteractiveExtensionPopup() {
  const toggle = document.getElementById('popup-toggle');
  const perfEl = document.getElementById('popup-perf');
  const reanalyzeBtn = document.getElementById('popup-reanalyze');
  const clearBtn = document.getElementById('popup-clear');
  const modeButtons = document.querySelectorAll('.ext-seg-btn[data-mode]');
  const intensityButtons = document.querySelectorAll('.ext-pill-btn[data-intensity]');
  const colorButtons = document.querySelectorAll('.ext-swatch[data-theme]');

  if (!toggle) return;

  toggle.addEventListener('change', () => {
    document.body.setAttribute('data-glint-enabled', String(toggle.checked));
    syncHighlightCount();
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      if (!mode) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      toggle.checked = true;
      document.body.setAttribute('data-glint-mode', mode);
      modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
      syncHighlightCount();
    });
  });

  intensityButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const intensity = btn.getAttribute('data-intensity');
      if (!intensity) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      toggle.checked = true;
      document.body.setAttribute('data-glint-intensity', intensity);
      intensityButtons.forEach((b) => b.classList.toggle('active', b === btn));
      syncHighlightCount();
    });
  });

  colorButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      if (!theme) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      toggle.checked = true;
      document.body.setAttribute('data-glint-theme', theme);
      colorButtons.forEach((b) => b.classList.toggle('active', b === btn));
      syncHighlightCount();
    });
  });

  if (reanalyzeBtn) {
    reanalyzeBtn.addEventListener('click', () => {
      const start = performance.now();
      document.body.setAttribute('data-glint-enabled', 'false');
      syncHighlightCount();
      window.setTimeout(() => {
        document.body.setAttribute('data-glint-enabled', 'true');
        toggle.checked = true;
        syncHighlightCount();
        if (perfEl) {
          const elapsed = Math.max(18, Math.round(performance.now() - start));
          perfEl.textContent = `${elapsed} ms • 0 DOM edits`;
        }
      }, 120);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      document.body.setAttribute('data-glint-enabled', 'false');
      toggle.checked = false;
      syncHighlightCount();
    });
  }

  syncHighlightCount();
}

/**
 * Wires the mobile hamburger menu toggle for narrow viewports.
 */
function initMobileNav() {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('primary-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initInteractiveExtensionPopup();
  initMobileNav();
});
