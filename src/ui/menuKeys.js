/** Share menu traversal between Tab and the controller's directional pad. */
export function moveMenuFocus(root, backwards) {
  const items = [...root.querySelectorAll('input:enabled, button:enabled, a[href]')].filter(el => el.getClientRects().length);
  if (!items.length) return;
  const index = items.indexOf(document.activeElement);
  const next = backwards ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
  items[next].focus();
}

/** Keep Tab inside the open menu. During play it's a game control (show quests). */
export function bindMenuKeys(menu) {
  window.addEventListener('keydown', (event) => {
    if (!menu.isOpen || menu.waitingFor || event.code !== 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    moveMenuFocus(menu.el, event.shiftKey);
  }, true);

  // Let the browser activate the chosen button, without also triggering a game shortcut.
  menu.el.addEventListener('keydown', (event) => {
    if (!event.target.matches('button, a[href]') || !['Enter', ' '].includes(event.key)) return;
    // Focus can linger on the last button until the browser paints the next
    // frame. Let the game receive the key without clicking the hidden control.
    if (!menu.isOpen || menu.waitingFor) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    if (event.repeat) event.preventDefault(); // holding Enter mustn't confirm a load or deletion
  });
}
