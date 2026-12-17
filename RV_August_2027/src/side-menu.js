const dialog = document.getElementById('rv-menu');
const opener = document.getElementById('rv-menu-open');
const closer = document.getElementById('rv-menu-close');
let backdropDown = false;

opener.addEventListener('click', () => {
  if (dialog.open) return;
  dialog.showModal();
  opener.setAttribute('aria-expanded', 'true');
});
closer.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  opener.setAttribute('aria-expanded', 'false');
  opener.focus();
});
function isBackdrop(event) {
  if (event.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}
dialog.addEventListener('pointerdown', event => { backdropDown = isBackdrop(event); });
dialog.addEventListener('pointerup', event => {
  if (backdropDown && isBackdrop(event)) dialog.close();
  backdropDown = false;
});
dialog.addEventListener('pointercancel', () => { backdropDown = false; });
