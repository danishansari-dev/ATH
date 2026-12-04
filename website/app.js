/**
 * Interactive preview and navigation logic for the GlintRead landing page.
 */

/**
 * Initializes the live reading-mode and color-preset demo controls.
 * Kept isolated from extension code so the landing page works as a pure static site.
 */
function initDemoControls() {
  const article = document.getElementById('demo-article');
  if (!article) return;

  const modeButtons = document.querySelectorAll('.pill-btn[data-mode]');
  const colorButtons = document.querySelectorAll('.color-dot[data-theme]');

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      if (!mode) return;
      article.setAttribute('data-mode', mode);
      modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  colorButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      if (!theme) return;
      article.setAttribute('data-theme', theme);
      colorButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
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
  initDemoControls();
  initMobileNav();
});
