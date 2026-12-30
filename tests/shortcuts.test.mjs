import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultShortcuts,
  comboFromEvent,
  matchesShortcut,
  formatCombo,
  findShortcutConflicts,
  loadShortcuts,
  saveShortcuts,
  resetShortcuts
} from '../public/shortcuts.js';

function fakeStorage() {
  const m = new Map();
  return {
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k)
  };
}

test('comboFromEvent normalizes modifiers, arrows, and Space', () => {
  assert.equal(comboFromEvent({ key: 'Control', ctrlKey: true }), '');
  assert.equal(comboFromEvent({ key: 'k', ctrlKey: true }), 'Ctrl+K');
  assert.equal(comboFromEvent({ key: 'ArrowDown', altKey: true }), 'Alt+ArrowDown');
  assert.equal(comboFromEvent({ key: ' ', ctrlKey: false, altKey: false }), 'Space');
  assert.equal(comboFromEvent({ key: '/' }), '/');
  assert.equal(formatCombo('Alt+ArrowRight'), 'Alt+→');
});

test('matchesShortcut checks modifiers accurately', () => {
  assert.equal(matchesShortcut({ key: 'k', ctrlKey: true }, 'Ctrl+K'), true);
  assert.equal(matchesShortcut({ key: 'k', ctrlKey: false }, 'Ctrl+K'), false);
  assert.equal(matchesShortcut({ key: 'ArrowRight', altKey: true }, 'Alt+ArrowRight'), true);
  assert.equal(matchesShortcut({ key: 'ArrowRight', altKey: false }, 'Alt+ArrowRight'), false);
  assert.equal(matchesShortcut({ key: 'Enter' }, 'Enter'), true);
  assert.equal(matchesShortcut({ key: 'Enter', ctrlKey: true }, 'Enter'), false);
});

test('shortcuts persist, detect conflicts, and reset per role', () => {
  const st = fakeStorage();
  const doc = defaultShortcuts('doctor');
  assert.equal(doc.focusPatient, 'Ctrl+K');
  assert.equal(doc.focusSearch, '/');
  assert.equal(findShortcutConflicts('doctor', doc).length, 0);

  const dup = { ...doc, focusSearch: 'Ctrl+K' };
  assert.equal(findShortcutConflicts('doctor', dup).length, 1);

  saveShortcuts('assistant', { ...defaultShortcuts('assistant'), markPacked: 'P' }, st);
  assert.equal(loadShortcuts('assistant', st).markPacked, 'P');
  assert.equal(loadShortcuts('doctor', st).focusPatient, 'Ctrl+K');

  const cleared = resetShortcuts('assistant', st);
  assert.equal(cleared.markPacked, 'Enter');
});
