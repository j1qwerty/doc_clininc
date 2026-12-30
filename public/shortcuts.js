// Per-role customizable keyboard shortcut registry with localStorage persistence,
// event normalization, conflict detection, and human-friendly key labels.

export const DOCTOR_SHORTCUT_DEFS = [
  { id: 'focusPatient', group: 'Composer', label: 'Focus patient input', defaultKey: 'Ctrl+K' },
  { id: 'focusSearch', group: 'Composer', label: 'Focus find medicine', defaultKey: '/' },
  { id: 'quickAddPatient', group: 'Composer', label: 'Add new patient modal', defaultKey: 'Alt+P' },
  { id: 'issueRx', group: 'Composer', label: 'Review & issue / save amendment', defaultKey: 'Ctrl+Enter' },
  { id: 'resetDraft', group: 'Composer', label: 'New / reset (or discard amendment)', defaultKey: 'Alt+R' },
  { id: 'togglePreview', group: 'Workspace', label: 'Toggle Assistant screen preview', defaultKey: 'Alt+V' },
  { id: 'nextMed', group: 'Medicines', label: 'Next medicine line', defaultKey: 'Alt+ArrowDown' },
  { id: 'prevMed', group: 'Medicines', label: 'Previous medicine line', defaultKey: 'Alt+ArrowUp' },
  { id: 'nextSection', group: 'Medicines', label: 'Next section in medicine card', defaultKey: 'Alt+ArrowRight' },
  { id: 'prevSection', group: 'Medicines', label: 'Previous section in medicine card', defaultKey: 'Alt+ArrowLeft' },
  { id: 'slotMorning', group: 'Timing', label: 'Toggle Morning', defaultKey: 'Alt+1' },
  { id: 'slotNoon', group: 'Timing', label: 'Toggle Noon', defaultKey: 'Alt+2' },
  { id: 'slotNight', group: 'Timing', label: 'Toggle Night', defaultKey: 'Alt+3' },
  { id: 'slotSos', group: 'Timing', label: 'Toggle SOS', defaultKey: 'Alt+4' }
];

export const ASSISTANT_SHORTCUT_DEFS = [
  { id: 'focusFilter', group: 'Navigation', label: 'Focus search / filter box', defaultKey: '/' },
  { id: 'goQueue', group: 'Navigation', label: 'Open Packing queue', defaultKey: 'Q' },
  { id: 'goHistory', group: 'Navigation', label: 'Open History', defaultKey: 'H' },
  { id: 'goMedicines', group: 'Navigation', label: 'Open Medicines', defaultKey: 'M' },
  { id: 'nextRx', group: 'Queue', label: 'Next active prescription', defaultKey: 'ArrowRight' },
  { id: 'prevRx', group: 'Queue', label: 'Previous active prescription', defaultKey: 'ArrowLeft' },
  { id: 'nextLine', group: 'Queue', label: 'Next medicine line', defaultKey: 'ArrowDown' },
  { id: 'prevLine', group: 'Queue', label: 'Previous medicine line', defaultKey: 'ArrowUp' },
  { id: 'tickLine', group: 'Packing', label: 'Tick selected checkbox', defaultKey: 'Space' },
  { id: 'markPacked', group: 'Packing', label: 'Mark packed (when ready)', defaultKey: 'Enter' },
  { id: 'toggleDetails', group: 'Packing', label: 'Expand / collapse details', defaultKey: 'D' },
  { id: 'reviewUpdate', group: 'Packing', label: 'Review prescription update', defaultKey: 'R' },
  { id: 'reportIssue', group: 'Packing', label: 'Report discrepancy', defaultKey: 'F' }
];

export function shortcutDefs(role) {
  return role === 'doctor' ? DOCTOR_SHORTCUT_DEFS : ASSISTANT_SHORTCUT_DEFS;
}

export function defaultShortcuts(role) {
  return Object.fromEntries(shortcutDefs(role).map(d => [d.id, d.defaultKey]));
}

function storageKey(role) {
  return `doc-clinic-shortcuts:${role === 'doctor' ? 'doctor' : 'assistant'}`;
}

export function loadShortcuts(role, storage = globalThis.localStorage) {
  const defaults = defaultShortcuts(role);
  try {
    const raw = storage?.getItem(storageKey(role));
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return defaults;
    const out = { ...defaults };
    for (const def of shortcutDefs(role)) {
      if (typeof saved[def.id] === 'string' && saved[def.id].trim()) {
        out[def.id] = saved[def.id].trim();
      }
    }
    return out;
  } catch {
    return defaults;
  }
}

export function saveShortcuts(role, map, storage = globalThis.localStorage) {
  const clean = defaultShortcuts(role);
  for (const def of shortcutDefs(role)) {
    if (typeof map?.[def.id] === 'string' && map[def.id].trim()) {
      clean[def.id] = map[def.id].trim();
    }
  }
  try { storage?.setItem(storageKey(role), JSON.stringify(clean)); } catch { }
  return clean;
}

export function resetShortcuts(role, storage = globalThis.localStorage) {
  try { storage?.removeItem(storageKey(role)); } catch { }
  return defaultShortcuts(role);
}

const KEY_NORMALIZE = {
  ' ': 'Space',
  Spacebar: 'Space',
  Escape: 'Esc'
};

const MOD_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta']);

export function normalizeKeyName(key) {
  if (!key) return '';
  if (KEY_NORMALIZE[key]) return KEY_NORMALIZE[key];
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function comboFromEvent(e) {
  if (!e || MOD_KEYS.has(e.key)) return '';
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  // Preserve Shift only when combined with non-printable or Ctrl/Alt so "/" and "?" behave cleanly.
  if (e.shiftKey && (e.ctrlKey || e.altKey || e.key.length > 1)) parts.push('Shift');
  const k = normalizeKeyName(e.key);
  if (!k) return '';
  parts.push(k);
  return parts.join('+');
}

export function parseCombo(combo) {
  const raw = String(combo || '').trim();
  if (!raw) return { ctrl: false, alt: false, shift: false, key: '' };
  const parts = raw.split('+');
  let ctrl = false, alt = false, shift = false;
  let key = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === 'Ctrl' && i < parts.length - 1) ctrl = true;
    else if (p === 'Alt' && i < parts.length - 1) alt = true;
    else if (p === 'Shift' && i < parts.length - 1) shift = true;
    else key = normalizeKeyName(p);
  }
  return { ctrl, alt, shift, key };
}

export function matchesShortcut(e, combo) {
  const want = parseCombo(combo);
  if (!want.key) return false;
  const hasCtrl = !!(e.ctrlKey || e.metaKey);
  const hasAlt = !!e.altKey;
  const hasShift = !!e.shiftKey;
  if (hasCtrl !== want.ctrl || hasAlt !== want.alt) return false;
  if (want.shift !== hasShift && (want.ctrl || want.alt || want.key.length > 1)) return false;
  return normalizeKeyName(e.key) === want.key;
}

const KEY_DISPLAY = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Space: 'Space',
  Enter: 'Enter',
  Esc: 'Esc'
};

export function formatCombo(combo) {
  return String(combo || '')
    .split('+')
    .map(p => KEY_DISPLAY[p] || p)
    .join('+');
}

export function renderKbdCombo(esc, combo) {
  return String(combo || '')
    .split('+')
    .map(p => `<kbd>${esc(KEY_DISPLAY[p] || p)}</kbd>`)
    .join('+');
}

export function findShortcutConflicts(role, map) {
  const seen = new Map();
  const conflicts = [];
  for (const def of shortcutDefs(role)) {
    const key = String(map?.[def.id] || '').trim();
    if (!key) continue;
    const norm = key.toLowerCase();
    if (seen.has(norm)) conflicts.push({ key, a: seen.get(norm), b: def.label });
    else seen.set(norm, def.label);
  }
  return conflicts;
}
