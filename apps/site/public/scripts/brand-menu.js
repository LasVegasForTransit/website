/* global document -- a browser script served as-is from public/scripts */
/* Brand menu on the header logo.
 *
 * Right-clicking the logo (or pressing the context-menu key or Shift+F10
 * while it has focus) opens a small menu with the logo files and the brand
 * guide in place of the browser's own menu. Lives in public/scripts/ for the
 * same CSP reason as mobile-nav.js.
 */
(() => {
  const logo = document.querySelector('[data-brand-logo]');
  const menu = document.querySelector('[data-brand-menu]');
  if (!logo || !menu) return;

  const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
  const status = document.querySelector('[data-brand-status]');

  function open() {
    menu.hidden = false;
    items()[0]?.focus();
    document.addEventListener('pointerdown', onOutside, true);
  }

  function close(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    document.removeEventListener('pointerdown', onOutside, true);
    if (returnFocus) logo.focus();
  }

  function onOutside(event) {
    if (!menu.contains(event.target)) close(false);
  }

  logo.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    open();
  });

  menu.addEventListener('keydown', (event) => {
    const list = items();
    const index = list.indexOf(document.activeElement);
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      close(event.key === 'Escape');
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      list[(index + step + list.length) % list.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      list[event.key === 'Home' ? 0 : list.length - 1]?.focus();
    }
  });

  menu.addEventListener('click', async (event) => {
    const copy = event.target.closest('[data-brand-copy]');
    if (!copy) {
      if (event.target.closest('[role="menuitem"]')) close(false);
      return;
    }
    try {
      const svg = await (await fetch(copy.dataset.brandCopy)).text();
      await navigator.clipboard.writeText(svg);
      if (status) status.textContent = 'Logo SVG copied.';
      const label = copy.querySelector('[data-brand-label]');
      if (label) label.textContent = 'Copied';
      setTimeout(() => {
        if (label) label.textContent = 'Copy logo as SVG';
        close(true);
      }, 900);
    } catch {
      if (status) status.textContent = 'Could not copy. Use Download logo (SVG).';
    }
  });
})();
