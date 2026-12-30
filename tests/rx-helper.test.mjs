import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyForm,
  defaultTiming,
  formatFrequency,
  parseFrequency,
  calculateQuantity,
  parseDuration,
  formatDuration,
  parseInstructions,
  buildInstructions,
  initDraftLine,
  syncDraftLine
} from '../public/rx-helper.js';

test('classifyForm distinguishes tablets, syrups, ointments, injections and inhalers', () => {
  assert.equal(classifyForm('Tablet', 'tablet'), 'tablet');
  assert.equal(classifyForm('Capsule', 'cap'), 'tablet');
  assert.equal(classifyForm('Oral Syrup', 'bottle'), 'syrup');
  assert.equal(classifyForm('Eye Drops', 'bottle'), 'syrup');
  assert.equal(classifyForm('Cream', 'tube'), 'ointment');
  assert.equal(classifyForm('Ointment', 'tube'), 'ointment');
  assert.equal(classifyForm('Injection', 'vial'), 'injection');
  assert.equal(classifyForm('Inhaler', 'unit'), 'inhaler');
  assert.equal(classifyForm('Patch', 'unit'), 'other');
});

test('default timing selects 1 (Morning) and formats doctor M-N-N notation', () => {
  const t = defaultTiming();
  assert.deepEqual(t, { morning: true, noon: false, night: false, qid: false, sos: false });
  assert.equal(formatFrequency(t), '1-0-0 · Morning');
  assert.equal(formatFrequency({ morning: true, noon: false, night: true, qid: false, sos: false }), '1-0-1 · Morning, Night');
  assert.equal(formatFrequency({ morning: true, noon: true, night: true, qid: false, sos: false }), '1-1-1 · Morning, Noon, Night');
  assert.equal(formatFrequency({ morning: false, noon: false, night: false, qid: false, sos: true }), 'SOS (As needed)');
  assert.equal(formatFrequency({ morning: false, noon: false, night: false, qid: true, sos: false }), '4×/day (QID)');
});

test('parseFrequency reads structured and legacy notations', () => {
  assert.deepEqual(parseFrequency('1-0-1 · Morning, Night'), { morning: true, noon: false, night: true, qid: false, sos: false, matched: true });
  assert.deepEqual(parseFrequency('BD'), { morning: true, noon: false, night: true, qid: false, sos: false, matched: true });
  assert.deepEqual(parseFrequency('TDS'), { morning: true, noon: true, night: true, qid: false, sos: false, matched: true });
  assert.deepEqual(parseFrequency('SOS'), { morning: false, noon: false, night: false, qid: false, sos: true, matched: true });
  assert.equal(parseFrequency('every alternate Tuesday').matched, false);
});

test('tablet auto-calculation computes dose × times/day × duration', () => {
  const c1 = calculateQuantity({
    form: 'Tablet', unit: 'tablet', dose: '1',
    timing: { morning: true, noon: false, night: true, qid: false, sos: false },
    durationNum: '5', durationUnit: 'days'
  });
  assert.equal(c1.quantity, 10);
  assert.match(c1.hint, /10 tablets/);

  const c2 = calculateQuantity({
    form: 'Tablet', unit: 'tablet', dose: '½',
    timing: { morning: true, noon: false, night: false, qid: false, sos: false },
    durationNum: '2', durationUnit: 'weeks'
  });
  assert.equal(c2.quantity, 7);

  const c3 = calculateQuantity({
    form: 'Tablet', unit: 'tablet', dose: '1',
    timing: { morning: false, noon: false, night: false, qid: false, sos: true },
    durationNum: '5', durationUnit: 'days'
  });
  assert.equal(c3.quantity, null);
});

test('syrup calculates total ml hint without forcing bottle count', () => {
  const c = calculateQuantity({
    form: 'Syrup', unit: 'bottle', dose: '5 ml',
    timing: { morning: true, noon: true, night: true, qid: false, sos: false },
    durationNum: '5', durationUnit: 'days'
  });
  assert.equal(c.quantity, null);
  assert.match(c.hint, /75 ml/);
});

test('duration and instruction tags round-trip cleanly', () => {
  assert.equal(formatDuration(1, 'days'), '1 day');
  assert.equal(formatDuration(5, 'days'), '5 days');
  assert.deepEqual(parseDuration('2 weeks'), { num: '2', unit: 'weeks' });

  const inst = buildInstructions(['After meal', 'With warm water'], 'stop if rash');
  assert.equal(inst, 'After meal · With warm water · stop if rash');
  const parsed = parseInstructions(inst);
  assert.deepEqual(parsed.tags, ['After meal', 'With warm water']);
  assert.equal(parsed.note, 'stop if rash');
});

test('initDraftLine defaults tablet to 1 Morning and ointment to 1 tube', () => {
  const tab = initDraftLine({ id: 'm1', brand: 'Demo', form: 'Tablet', unit: 'tablet' });
  assert.equal(tab.dose, '1');
  assert.equal(tab.frequency, '1-0-0 · Morning');
  tab.timing.night = true;
  tab.durationNum = '5';
  syncDraftLine(tab);
  assert.equal(tab.quantity, '10');

  const oint = initDraftLine({ id: 'm2', brand: 'Gel', form: 'Ointment', unit: 'tube' });
  assert.equal(oint.quantity, '1');
  assert.equal(oint.dose, '');
  assert.equal(oint.frequency, '1-0-0 · Morning');
});
