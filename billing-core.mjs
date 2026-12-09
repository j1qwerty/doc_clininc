// Synthetic billing primitives. Not an invoice API or an approved clinic policy.
// Quantities use thousandths of the catalogue unit, prices use integer minor units.
function integer(value, min, label) {
  if (!Number.isSafeInteger(value) || value < min) throw new RangeError(`Invalid ${label}`);
  return value;
}

function safe(value) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < 0n) throw new RangeError('Amount exceeds safe integer range');
  return Number(value);
}

export function decimalToScaled(value, places) {
  if (![2, 3].includes(places) || typeof value !== 'string' || !/^\d{1,12}(?:\.\d{1,3})?$/.test(value)) throw new RangeError('Invalid decimal');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > places) throw new RangeError('Too many decimal places');
  return safe(BigInt(whole) * 10n ** BigInt(places) + BigInt(fraction.padEnd(places, '0')));
}

// Demo-only rounding: half up per line. No taxes or refund rules are inferred.
export function syntheticLineTotal(quantityMilli, priceMinor, discountMinor = 0) {
  integer(quantityMilli, 1, 'quantity');
  integer(priceMinor, 0, 'unit price');
  integer(discountMinor, 0, 'discount');
  const grossMinor = safe((BigInt(quantityMilli) * BigInt(priceMinor) + 500n) / 1000n);
  if (discountMinor > grossMinor) throw new RangeError('Discount exceeds line amount');
  return { grossMinor, discountMinor, totalMinor: grossMinor - discountMinor };
}

// Inputs must come from server-authorized, persisted handover and allocation records,
// never request-supplied packing totals. The caller must re-read in one write transaction.
// Unresolved returns/corrections are blocked rather than guessed.
export function planSyntheticBill({ handovers, allocations, prices, rx, patient, visit }) {
  if (![rx, patient, visit].every(v => typeof v === 'string' && v.length)) throw new Error('Verified prescription, patient and visit required');
  if (!Array.isArray(handovers) || !Array.isArray(allocations) || !allocations.length || !(prices instanceof Map)) throw new Error('Invalid bill inputs');
  const source = new Map();
  for (const h of handovers) {
    if (typeof h.id !== 'string' || !h.id || source.has(h.id)) throw new Error('Invalid or duplicate handover');
    source.set(h.id, h);
  }
  const used = new Set();
  const lines = allocations.map(a => {
    if (used.has(a.handoverId)) throw new Error('Duplicate handover allocation');
    used.add(a.handoverId);
    const h = source.get(a.handoverId);
    if (!h || h.rx !== rx || h.patient !== patient || h.visit !== visit || h.confirmed !== true || h.reconciled !== true || h.disputed !== false) throw new Error('Confirmed reconciled handover required');
    if (typeof h.packingId !== 'string' || !h.packingId || typeof h.medicine !== 'string' || !h.medicine || typeof h.unit !== 'string' || !h.unit) throw new Error('Missing source identity');
    integer(h.version, 1, 'packing revision');
    const delivered = integer(h.quantityMilli, 1, 'handover quantity');
    const returned = integer(h.returnedMilli, 0, 'returned quantity');
    const billed = integer(h.billedMilli, 0, 'already billed quantity');
    const quantityMilli = integer(a.quantityMilli, 1, 'bill quantity');
    if (BigInt(returned) + BigInt(billed) + BigInt(quantityMilli) > BigInt(delivered)) throw new RangeError('Quantity exceeds unbilled handover balance');
    const price = prices.get(h.medicine);
    if (!price || price.unit !== h.unit || typeof price.id !== 'string' || !price.id) throw new Error('Explicit unit price required');
    const amounts = syntheticLineTotal(quantityMilli, price.priceMinor, a.discountMinor ?? 0);
    return { handoverId: h.id, packingId: h.packingId, version: h.version, medicine: h.medicine, unit: h.unit, quantityMilli, priceId: price.id, priceMinor: price.priceMinor, ...amounts };
  });
  const sum = key => safe(lines.reduce((total, line) => total + BigInt(line[key]), 0n));
  return { synthetic: true, rx, patient, visit, lines, grossMinor: sum('grossMinor'), discountMinor: sum('discountMinor'), totalMinor: sum('totalMinor') };
}
