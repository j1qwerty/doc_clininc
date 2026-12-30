import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTableState,
  toggleTableSort,
  resetTableState,
  isTableFiltered,
  processTableRows
} from '../public/data-table.js';

const rows = [
  { id: '1', name: 'Dolo', strength: '650 mg', type: 'tablet' },
  { id: '2', name: 'Cetz', strength: '10 mg', type: 'tablet' },
  { id: '3', name: 'CoughSyp', strength: '100 ml', type: 'syrup' },
  { id: '4', name: 'Mupiro', strength: '2%', type: 'ointment' }
];
const tabs = [
  { id: 'all', label: 'All' },
  { id: 'tablet', label: 'Tablets', filter: r => r.type === 'tablet' },
  { id: 'syrup', label: 'Syrups', filter: r => r.type === 'syrup' }
];
const columns = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'strength', label: 'Strength', sortable: true }
];

test('processTableRows filters by tab, search, sorts naturally, and paginates', () => {
  const s = createTableState({ sortKey: 'name', sortDir: 'asc', pageSize: 2 });
  let res = processTableRows(rows, { state: s, tabs, columns, searchText: r => `${r.name} ${r.strength} ${r.type}` });
  assert.equal(res.filteredTotal, 4);
  assert.equal(res.totalPages, 2);
  assert.deepEqual(res.pageRows.map(r => r.name), ['Cetz', 'CoughSyp']);
  assert.equal(res.tabCounts.tablet, 2);
  assert.equal(res.tabCounts.syrup, 1);

  toggleTableSort(s, 'strength');
  res = processTableRows(rows, { state: s, tabs, columns, searchText: r => `${r.name} ${r.strength} ${r.type}` });
  assert.deepEqual(res.pageRows.map(r => r.name), ['Mupiro', 'Cetz']);

  toggleTableSort(s, 'strength');
  res = processTableRows(rows, { state: s, tabs, columns, searchText: r => `${r.name} ${r.strength} ${r.type}` });
  assert.deepEqual(res.pageRows.map(r => r.name), ['Dolo', 'CoughSyp']);

  s.tab = 'tablet';
  s.query = 'do';
  assert.equal(isTableFiltered(s), true);
  res = processTableRows(rows, { state: s, tabs, columns, searchText: r => `${r.name} ${r.strength} ${r.type}` });
  assert.equal(res.filteredTotal, 1);
  assert.equal(res.pageRows[0].name, 'Dolo');

  resetTableState(s);
  assert.equal(isTableFiltered(s), false);
  assert.equal(s.tab, 'all');
  assert.equal(s.query, '');
  assert.equal(s.page, 1);
});
