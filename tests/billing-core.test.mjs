import test from 'node:test';
import assert from 'node:assert/strict';
import {decimalToScaled, syntheticLineTotal, planSyntheticBill} from '../billing-core.mjs';

const handover = {id:'h1',rx:'r1',patient:'p1',visit:'v1',packingId:'pk1',version:1,medicine:'m1',unit:'tablet',confirmed:true,reconciled:true,disputed:false,quantityMilli:10000,returnedMilli:1000,billedMilli:6000};
const input = (patch = {}, allocation = {handoverId:'h1',quantityMilli:3000}) => ({rx:'r1',patient:'p1',visit:'v1',handovers:[{...handover,...patch}],allocations:[allocation],prices:new Map([['m1',{id:'price1',unit:'tablet',priceMinor:125}]])});

test('strict decimal scaling and synthetic rounding use integer arithmetic', () => {
  assert.equal(decimalToScaled('12.34',2),1234);
  assert.equal(decimalToScaled('0.125',3),125);
  for (const value of ['1e3','-1','1.001','1.',' 1','Infinity',1.2]) assert.throws(()=>decimalToScaled(value,2));
  assert.deepEqual(syntheticLineTotal(500,125,1),{grossMinor:63,discountMinor:1,totalMinor:62});
  assert.throws(()=>syntheticLineTotal(500,125,64));
  assert.throws(()=>syntheticLineTotal(Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER));
});

test('only remaining actual handover is billable; historical packing revision is retained', () => {
  const result=planSyntheticBill(input());
  assert.equal(result.synthetic,true);
  assert.equal(result.totalMinor,375);
  assert.equal(result.lines[0].version,1);
  assert.equal(result.lines[0].packingId,'pk1');
  assert.throws(()=>planSyntheticBill(input({}, {handoverId:'h1',quantityMilli:3001})));
  assert.throws(()=>planSyntheticBill(input({billedMilli:9000})));
});

test('packing alone, disputed returns, wrong patient and missing prices are rejected', () => {
  for(const patch of [{confirmed:false},{reconciled:false},{disputed:true},{patient:'other'},{visit:'other'},{rx:'other'},{packingId:''}]) assert.throws(()=>planSyntheticBill(input(patch)));
  assert.throws(()=>planSyntheticBill({...input(),prices:new Map()}));
  assert.throws(()=>planSyntheticBill(input({unit:'box'})));
  assert.throws(()=>planSyntheticBill({...input(),handovers:[]}));
});

test('duplicate allocations and duplicate source events are rejected', () => {
  const value=input();
  assert.throws(()=>planSyntheticBill({...value,allocations:[...value.allocations,...value.allocations]}));
  assert.throws(()=>planSyntheticBill({...value,handovers:[...value.handovers,...value.handovers]}));
});
