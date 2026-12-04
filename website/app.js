/**
 * Interactive Chrome extension popup simulation, pinned scroll dock & page-wide highlight controller.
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
 * Updates all synced highlight counter badges (hero popup, floating popup, pinned button).
 */
function syncHighlightCount() {
  const countText = String(countActiveHighlights());
  document.querySelectorAll('[data-glint-count]').forEach((el) => {
    el.textContent = countText;
  });
}

/**
 * Synchronizes active button states and toggles across both hero and floating extension popups.
 */
function syncAllPopupControls() {
  const enabled = document.body.getAttribute('data-glint-enabled') === 'true';
  const mode = document.body.getAttribute('data-glint-mode') || 'balanced';
  const intensity = document.body.getAttribute('data-glint-intensity') || 'standard';
  const theme = document.body.getAttribute('data-glint-theme') || 'amber';

  document.querySelectorAll('[data-glint-toggle]').forEach((el) => {
    el.checked = enabled;
  });

  document.querySelectorAll('.ext-seg-btn[data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
  });

  document.querySelectorAll('.ext-pill-btn[data-intensity]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-intensity') === intensity);
  });

  document.querySelectorAll('.ext-swatch[data-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
  });

  syncHighlightCount();
}

/**
 * Wires both the hero popup and the pinned floating popup to live page-wide highlight state.
 */
function initInteractiveExtensionPopup() {
  const toggles = document.querySelectorAll('[data-glint-toggle]');
  if (!toggles.length) return;

  toggles.forEach((toggle) => {
    toggle.addEventListener('change', () => {
      document.body.setAttribute('data-glint-enabled', String(toggle.checked));
      syncAllPopupControls();
    });
  });

  document.querySelectorAll('.ext-seg-btn[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      if (!mode) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      document.body.setAttribute('data-glint-mode', mode);
      syncAllPopupControls();
    });
  });

  document.querySelectorAll('.ext-pill-btn[data-intensity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const intensity = btn.getAttribute('data-intensity');
      if (!intensity) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      document.body.setAttribute('data-glint-intensity', intensity);
      syncAllPopupControls();
    });
  });

  document.querySelectorAll('.ext-swatch[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      if (!theme) return;
      document.body.setAttribute('data-glint-enabled', 'true');
      document.body.setAttribute('data-glint-theme', theme);
      syncAllPopupControls();
    });
  });

  document.querySelectorAll('[data-glint-reanalyze]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const start = performance.now();
      document.body.setAttribute('data-glint-enabled', 'false');
      syncAllPopupControls();
      window.setTimeout(() => {
        document.body.setAttribute('data-glint-enabled', 'true');
        syncAllPopupControls();
        const elapsed = Math.max(18, Math.round(performance.now() - start));
        document.querySelectorAll('[data-glint-perf]').forEach((el) => {
          el.textContent = `${elapsed} ms • 0 DOM edits`;
        });
      }, 120);
    });
  });

  document.querySelectorAll('[data-glint-clear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.body.setAttribute('data-glint-enabled', 'false');
      syncAllPopupControls();
    });
  });

  syncAllPopupControls();
}

/**
 * Reveals the pinned Chrome-toolbar-style extension icon when scrolling past the hero popup
 * and toggles its floating Glassmorphism popover on click.
 */
function initPinnedScrollDock() {
  const dock = document.getElementById('pinned-ext-dock');
  const btn = document.getElementById('pinned-ext-btn');
  const popover = document.getElementById('pinned-ext-popover');
  const heroDemo = document.getElementById('demo');
  if (!dock || !btn || !popover) return;

  const setOpen = (open) => {
    popover.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
  };

  const updateDockVisibility = () => {
    if (!heroDemo) {
      dock.classList.toggle('visible', window.scrollY > 360);
      return;
    }
    const rect = heroDemo.getBoundingClientRect();
    const scrolledPastHero = rect.bottom < 220 || window.scrollY > 480;
    dock.classList.toggle('visible', scrolledPastHero);
    if (!scrolledPastHero) {
      setOpen(false);
    }
  };

  window.addEventListener('scroll', updateDockVisibility, { passive: true });
  updateDockVisibility();

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!popover.classList.contains('open'));
  });

  document.addEventListener('click', (e) => {
    if (!dock.contains(e.target)) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
    }
  });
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
  initPinnedScrollDock();
  initMobileNav();
});
