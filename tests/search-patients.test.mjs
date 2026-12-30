import test from 'node:test';
import assert from 'node:assert/strict';
import {searchPatients, parsePatientQuery} from '../public/search.js';

const sample = [
  {id:'1',number:1,name:'Demo Aarav Sharma',age:35,dob:'1991-04-12',phone:'00000-10001',address:'MG Road, Pune',active:1},
  {id:'2',number:2,name:'Demo Aarav Singh',age:28,dob:'1998-01-10',phone:'00000-10009',address:'Station Road',active:1},
  {id:'3',number:3,name:'Demo Meera Patel',age:41,dob:'1985-09-23',phone:'00000-10002',address:'Park Street',active:1},
  {id:'4',number:4,name:'Demo Rohan Verma',age:8,dob:'2018-02-15',phone:'00000-10003',address:'Hill View',active:1},
  {id:'5',number:5,name:'Old Archived',age:35,phone:'00000-99999',address:'',active:0}
];

test('parsePatientQuery splits name and age tokens cleanly', () => {
  const q = parsePatientQuery('aarav 34');
  assert.deepEqual(q.textTokens, ['aarav']);
  assert.equal(q.ageQuery, 34);
});

test('searchPatients supports fuzzy spelling, nearest age, address, and hides archived', () => {
  const byFuzzy = searchPatients(sample, 'arav 34');
  assert.equal(byFuzzy[0].patient.name, 'Demo Aarav Sharma');
  assert.equal(byFuzzy[0].ageDiff, 1);

  const byAgeOnly = searchPatients(sample, '39');
  assert.equal(byAgeOnly[0].patient.name, 'Demo Meera Patel');
  assert.equal(byAgeOnly[0].ageDiff, 2);

  const byAddress = searchPatients(sample, 'park');
  assert.equal(byAddress[0].patient.name, 'Demo Meera Patel');

  assert.ok(!byAgeOnly.some(r => r.patient.id === '5'));
});
