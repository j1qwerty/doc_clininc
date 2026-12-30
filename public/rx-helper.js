// Shared dosage-form classification, timing/meal helpers, auto-quantity math,
// and visual SVG badges used by the doctor composer, assistant queue, history,
// and preview screens.

export const RX_ICON = {
  tablet: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><line x1="9.5" y1="8.5" x2="14.5" y2="15.5"/></svg>',
  syrup: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6v3l3 4v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9l3-4z"/><line x1="6" y1="14" x2="18" y2="14"/></svg>',
  ointment: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 3l3 3-9 11-5 1 1-5z"/><path d="M5 20l-2 1 1-2"/></svg>',
  injection: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2l4 4"/><path d="M17 7l3-3"/><path d="M19 9L8.7 19.3a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 0 1 0-1.4L15 5"/><path d="M9 11l4 4"/><path d="M5 19l-3 3"/></svg>',
  inhaler: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12h7a3 3 0 0 1 3 3v6H6z"/><path d="M13 12V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19 10l2-1"/><path d="M19 13h2"/><path d="M19 16l2 1"/></svg>',
  other: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
  morning: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3"/><path d="M4.93 7.93l2.12 2.12"/><path d="M19.07 7.93l-2.12 2.12"/><path d="M2 16h20"/><path d="M7 16a5 5 0 0 1 10 0"/></svg>',
  noon: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M4.93 19.07l1.41-1.41"/><path d="M17.66 6.34l1.41-1.41"/></svg>',
  night: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
  sos: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
};

export const FORM_META = {
  tablet: {
    key: 'tablet',
    label: 'Tablet / Cap',
    showDose: true,
    doseLabel: 'Dose (per time)',
    defaultDose: '1',
    dosePresets: ['½', '1', '1½', '2'],
    defaultQty: '',
    qtyHint: 'Auto-calculated from dose × times/day × duration',
    durationPresets: [3, 5, 7, 10, 14, 30],
    tags: ['After meal', 'Before meal', 'Empty stomach', 'With food', 'With warm water', 'At bedtime']
  },
  syrup: {
    key: 'syrup',
    label: 'Syrup / Liquid',
    showDose: false,
    doseLabel: 'Measure (optional)',
    defaultDose: '',
    dosePresets: ['2.5 ml', '5 ml', '10 ml', '15 ml'],
    defaultQty: '1',
    qtyHint: 'Number of bottles / packs',
    durationPresets: [3, 5, 7, 10, 14],
    tags: ['After meal', 'Before meal', 'Shake well', 'With warm water', 'At bedtime']
  },
  ointment: {
    key: 'ointment',
    label: 'Ointment / Cream',
    showDose: false,
    doseLabel: 'Application (optional)',
    defaultDose: '',
    dosePresets: [],
    defaultQty: '1',
    qtyHint: 'Number of tubes / jars',
    durationPresets: [5, 7, 10, 14, 30],
    tags: ['External use only', 'Apply thinly', 'Wash & dry first', 'Avoid eyes', 'At bedtime']
  },
  injection: {
    key: 'injection',
    label: 'Injection',
    showDose: true,
    doseLabel: 'Dose (optional)',
    defaultDose: '',
    dosePresets: ['1 vial', '1 amp', '0.5 ml', '1 ml'],
    defaultQty: '1',
    qtyHint: 'Number of vials / ampoules',
    durationPresets: [1, 3, 5, 7],
    tags: ['IM', 'IV', 'SC', 'Under supervision']
  },
  inhaler: {
    key: 'inhaler',
    label: 'Inhaler / Spray',
    showDose: true,
    doseLabel: 'Puffs / sprays (optional)',
    defaultDose: '',
    dosePresets: ['1 puff', '2 puffs', '1 spray', '2 sprays'],
    defaultQty: '1',
    qtyHint: 'Number of inhalers / sprays',
    durationPresets: [7, 14, 30],
    tags: ['Rinse mouth after', 'Before meal', 'At bedtime', 'Shake well']
  },
  other: {
    key: 'other',
    label: 'Other',
    showDose: true,
    doseLabel: 'Dose (optional)',
    defaultDose: '',
    dosePresets: ['1'],
    defaultQty: '1',
    qtyHint: 'Pack quantity',
    durationPresets: [3, 5, 7, 10, 14],
    tags: ['After meal', 'Before meal', 'Empty stomach', 'External use only', 'At bedtime']
  }
};

export const ALL_KNOWN_TAGS = [...new Set(Object.values(FORM_META).flatMap(m => m.tags))];

export const FREQ_PRESETS = [
  { id: 'OD', label: 'OD', title: 'Once daily (Morning)', morning: true, noon: false, night: false, qid: false, sos: false },
  { id: 'BD', label: 'BD', title: 'Twice daily (Morning, Night)', morning: true, noon: false, night: true, qid: false, sos: false },
  { id: 'TDS', label: 'TDS', title: 'Three times daily', morning: true, noon: true, night: true, qid: false, sos: false },
  { id: 'QID', label: 'QID', title: 'Four times daily', morning: false, noon: false, night: false, qid: true, sos: false },
  { id: 'SOS', label: 'SOS', title: 'As needed', morning: false, noon: false, night: false, qid: false, sos: true }
];

export function classifyForm(form = '', unit = '') {
  const s = `${form} ${unit}`.toLowerCase();
  if (/\b(tablet|tab|tabs|capsule|cap|caps|pill|lozenge|softgel|chewable|sachet)\b/.test(s)) return 'tablet';
  if (/\b(syrup|syp|susp|suspension|liquid|solution|drop|drops|elixir|tonic|emulsion|mixture|mouthwash|gargle|bottle)\b/.test(s)) return 'syrup';
  if (/\b(ointment|oint|cream|gel|lotion|paste|balm|salve|foam|soap|shampoo|dusting|tube|jar)\b/.test(s)) return 'ointment';
  if (/\b(inject|inj|iv|im|sc|vial|ampoule|amp|infusion|drip)\b/.test(s)) return 'injection';
  if (/\b(inhaler|spray|nebul|respule|rotacap|nasal|mist|mdi|dpi|puff)\b/.test(s)) return 'inhaler';
  return 'other';
}

export function formMeta(form = '', unit = '') {
  return FORM_META[classifyForm(form, unit)];
}

export function defaultTiming() {
  return { morning: true, noon: false, night: false, qid: false, sos: false };
}

export function formatFrequency(t) {
  if (t.sos) return 'SOS (As needed)';
  if (t.qid) return '4×/day (QID)';
  const m = t.morning ? 1 : 0;
  const n = t.noon ? 1 : 0;
  const e = t.night ? 1 : 0;
  if (!m && !n && !e) return '';
  const names = [];
  if (m) names.push('Morning');
  if (n) names.push('Noon');
  if (e) names.push('Night');
  return `${m}-${n}-${e} · ${names.join(', ')}`;
}

export function timesPerDay(t) {
  if (t.sos) return 0;
  if (t.qid) return 4;
  return (t.morning ? 1 : 0) + (t.noon ? 1 : 0) + (t.night ? 1 : 0);
}

export function parseFrequency(str = '') {
  const s = String(str || '').trim();
  if (!s) return { morning: false, noon: false, night: false, qid: false, sos: false, matched: false };
  const lower = s.toLowerCase();
  if (/\bsos\b|as needed|when needed|prn/.test(lower)) {
    return { morning: false, noon: false, night: false, qid: false, sos: true, matched: true };
  }
  if (/\bqid\b|4\s*[x×]|four times/.test(lower)) {
    return { morning: false, noon: false, night: false, qid: true, sos: false, matched: true };
  }
  const code = s.match(/\b([01])\s*-\s*([01])\s*-\s*([01])\b/);
  if (code) {
    return {
      morning: code[1] === '1',
      noon: code[2] === '1',
      night: code[3] === '1',
      qid: false,
      sos: false,
      matched: true
    };
  }
  const morning = /morning|breakfast|am\b/.test(lower);
  const noon = /noon|afternoon|lunch|midday/.test(lower);
  const night = /night|bedtime|\bhs\b|evening|dinner|pm\b/.test(lower);
  if (morning || noon || night) return { morning, noon, night, qid: false, sos: false, matched: true };
  if (/\btds\b|\btid\b|3\s*[x×]|three times|thrice/.test(lower)) {
    return { morning: true, noon: true, night: true, qid: false, sos: false, matched: true };
  }
  if (/\bbd\b|\bbid\b|2\s*[x×]|twice/.test(lower)) {
    return { morning: true, noon: false, night: true, qid: false, sos: false, matched: true };
  }
  if (/\bod\b|\bqd\b|1\s*[x×]|once/.test(lower)) {
    return { morning: true, noon: false, night: false, qid: false, sos: false, matched: true };
  }
  return { morning: false, noon: false, night: false, qid: false, sos: false, matched: false };
}

export function parseDoseNumber(str = '') {
  const s = String(str || '').trim()
    .replace(/(\d)\s*½/g, '$1.5')
    .replace(/(\d)\s*¼/g, '$1.25')
    .replace(/(\d)\s*¾/g, '$1.75')
    .replace(/½/g, '0.5')
    .replace(/¼/g, '0.25')
    .replace(/¾/g, '0.75');
  const m = s.match(/^(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function formatDuration(num, unit = 'days') {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return '';
  const u = unit === 'weeks' ? (n === 1 ? 'week' : 'weeks')
    : unit === 'months' ? (n === 1 ? 'month' : 'months')
      : (n === 1 ? 'day' : 'days');
  return `${n} ${u}`;
}

export function durationToDays(num, unit = 'days') {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (unit === 'weeks') return n * 7;
  if (unit === 'months') return n * 30;
  return n;
}

export function parseDuration(str = '') {
  const s = String(str || '').trim().toLowerCase();
  if (!s) return { num: '', unit: 'days' };
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(d|day|days|w|wk|wks|week|weeks|mo|mon|month|months)?\b/);
  if (!m) return { num: '', unit: 'days' };
  const u = m[2] || 'days';
  const unit = u.startsWith('w') ? 'weeks' : u.startsWith('m') ? 'months' : 'days';
  return { num: m[1], unit };
}

export function parseInstructions(str = '', extraTags = []) {
  const known = [...new Set([...ALL_KNOWN_TAGS, ...extraTags])];
  const parts = String(str || '').split(/[·,;]/).map(x => x.trim()).filter(Boolean);
  const tags = [];
  const noteParts = [];
  for (const part of parts) {
    const match = known.find(k => k.toLowerCase() === part.toLowerCase());
    if (match && !tags.includes(match)) tags.push(match);
    else noteParts.push(part);
  }
  return { tags, note: noteParts.join(', ') };
}

export function buildInstructions(tags = [], note = '') {
  const cleanNote = String(note || '').trim();
  return [...tags, ...(cleanNote ? [cleanNote] : [])].join(' · ');
}

function roundQty(n) {
  return Math.round(n * 1000) / 1000;
}

export function calculateQuantity({ form, unit, dose, timing, durationNum, durationUnit }) {
  const kind = classifyForm(form, unit);
  const perDay = timesPerDay(timing);
  const days = durationToDays(durationNum, durationUnit);
  const doseNum = parseDoseNumber(dose);

  if (timing.sos) {
    return { kind, quantity: null, hint: 'As needed (SOS) — enter pack quantity' };
  }
  if (kind === 'tablet') {
    if (!perDay || !days || !doseNum) {
      return { kind, quantity: null, hint: 'Set dose, timing and duration to auto-calculate' };
    }
    const total = roundQty(doseNum * perDay * days);
    const doseLabel = String(dose).trim();
    const uLabel = unit || 'unit';
    return {
      kind,
      quantity: total,
      hint: `${doseLabel} × ${perDay}/day × ${days} ${days === 1 ? 'day' : 'days'} = ${total} ${uLabel}${total === 1 ? '' : 's'}`
    };
  }
  if (kind === 'syrup' && /ml\b/i.test(String(dose || '')) && perDay && days && doseNum) {
    const totalMl = roundQty(doseNum * perDay * days);
    return {
      kind,
      quantity: null,
      hint: `Total volume: ${doseNum} ml × ${perDay}/day × ${days} ${days === 1 ? 'day' : 'days'} = ${totalMl} ml`
    };
  }
  return { kind, quantity: null, hint: FORM_META[kind].qtyHint };
}

export function initDraftLine(raw, { isExisting = false } = {}) {
  const meta = formMeta(raw.form, raw.unit);
  const parsedFreq = parseFrequency(raw.frequency);
  const timing = isExisting
    ? (parsedFreq.matched
      ? { morning: parsedFreq.morning, noon: parsedFreq.noon, night: parsedFreq.night, qid: parsedFreq.qid, sos: parsedFreq.sos }
      : defaultTiming())
    : defaultTiming();
  const dur = parseDuration(raw.duration);
  const inst = parseInstructions(raw.instructions, meta.tags);
  const line = {
    ...raw,
    medicineId: raw.medicineId || raw.id,
    line: isExisting ? (raw.line ?? null) : null,
    dose: isExisting ? (raw.dose ?? '') : meta.defaultDose,
    route: isExisting ? (raw.route ?? '') : '',
    timing,
    frequencyCustom: isExisting && !parsedFreq.matched ? (raw.frequency || '') : '',
    frequency: isExisting ? (raw.frequency || '') : formatFrequency(timing),
    durationNum: dur.num,
    durationUnit: dur.unit,
    duration: isExisting ? (raw.duration || '') : '',
    mealTags: inst.tags,
    noteText: inst.note,
    instructions: isExisting ? (raw.instructions || '') : '',
    quantity: isExisting ? String(raw.quantity ?? '') : meta.defaultQty,
    qtyManual: isExisting
  };
  return syncDraftLine(line);
}

export function syncDraftLine(line) {
  if (!line.frequencyCustom) {
    line.frequency = formatFrequency(line.timing);
  } else {
    line.frequency = line.frequencyCustom;
  }
  line.duration = formatDuration(line.durationNum, line.durationUnit);
  line.instructions = buildInstructions(line.mealTags, line.noteText);
  const calc = calculateQuantity({
    form: line.form,
    unit: line.unit,
    dose: line.dose,
    timing: line.timing,
    durationNum: line.durationNum,
    durationUnit: line.durationUnit
  });
  line._calcHint = calc.hint;
  line._autoQty = calc.quantity;
  if (!line.qtyManual && calc.quantity !== null) {
    line.quantity = String(calc.quantity);
  }
  return line;
}

export function renderFormBadge(esc, form, unit) {
  const meta = formMeta(form, unit);
  return `<span class="form-badge form-${meta.key}">${RX_ICON[meta.key]}<span>${esc(form || meta.label)}</span></span>`;
}

export function renderTimingBadges(esc, freqStr) {
  const f = parseFrequency(freqStr);
  if (!f.matched) {
    return freqStr ? `<span class="time-pill time-other">${RX_ICON.clock}<span>${esc(freqStr)}</span></span>` : '';
  }
  if (f.sos) {
    return `<span class="time-pill time-sos">${RX_ICON.sos}<span>SOS · As needed</span></span>`;
  }
  if (f.qid) {
    return `<span class="time-pill time-qid">${RX_ICON.clock}<span>QID · 4×/day</span></span>`;
  }
  const pills = [];
  if (f.morning) pills.push(`<span class="time-pill time-morning">${RX_ICON.morning}<span>Morning</span></span>`);
  if (f.noon) pills.push(`<span class="time-pill time-noon">${RX_ICON.noon}<span>Noon</span></span>`);
  if (f.night) pills.push(`<span class="time-pill time-night">${RX_ICON.night}<span>Night</span></span>`);
  return `<span class="time-code">${f.morning ? 1 : 0}-${f.noon ? 1 : 0}-${f.night ? 1 : 0}</span>${pills.join('')}`;
}
