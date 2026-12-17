import assert from 'node:assert/strict';
import test from 'node:test';
import { createGroceryTheme } from '../src/grocery-theme.js';

function fixture(getStorage) {
  const root = { dataset: {} }, icon = {}, label = {};
  const attributes = new Map();
  const toggle = { setAttribute: (name, value) => attributes.set(name, value) };
  return { root, icon, label, toggle, attributes, theme: createGroceryTheme({ root, icon, label, toggle, getStorage }) };
}

test('initializes saved dark mode, updates the UI, and cycles back through auto and light', () => {
  const saved = new Map([['grocery_theme_preference', 'dark']]);
  const { root, icon, label, toggle, attributes, theme } = fixture(() => ({
    getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value),
  }));
  theme.init();
  assert.equal(root.dataset.theme, 'dark');
  assert.match(icon.innerHTML, /<svg/);
  assert.equal(label.textContent, 'כהה');
  assert.equal(toggle.title, 'ערכת נושא: כהה');
  assert.equal(attributes.get('aria-label'), toggle.title);
  for (const mode of ['auto', 'light', 'dark']) {
    theme.cycle();
    assert.equal(root.dataset.theme, mode);
    assert.equal(saved.get('grocery_theme_preference'), mode);
  }
});

test('falls back to auto for missing, invalid and unavailable storage', () => {
  for (const getStorage of [
    () => undefined,
    () => ({ getItem: () => 'unrecognized', setItem() {} }),
    () => { throw new Error('Storage denied'); },
  ]) {
    const { root, theme } = fixture(getStorage);
    theme.init();
    assert.equal(root.dataset.theme, 'auto');
    theme.cycle();
    assert.equal(root.dataset.theme, 'light');
  }
});
