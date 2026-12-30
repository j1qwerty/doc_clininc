// Reusable vanilla-JS DataTable with tabs, search + clear, Reset,
// clickable ascending/descending sortable headers, pagination, and page-size selector.
// Follows the Doc Clinic design system (border-bottom tabs, semantic badges, tabular numerals).

export const DT_ICON = {
  search: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  clear: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  reset: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>',
  sortNone: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 9l4-4 4 4"/><path d="M16 15l-4 4-4-4"/></svg>',
  sortAsc: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><polyline points="6 11 12 5 18 11"/></svg>',
  sortDesc: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><polyline points="6 13 12 19 18 13"/></svg>'
};

export function createTableState(defaults = {}) {
  return {
    tab: defaults.tab ?? 'all',
    query: defaults.query ?? '',
    sortKey: defaults.sortKey ?? '',
    sortDir: defaults.sortDir ?? 'asc',
    page: defaults.page ?? 1,
    pageSize: defaults.pageSize ?? 10,
    defaults: {
      tab: defaults.tab ?? 'all',
      query: defaults.query ?? '',
      sortKey: defaults.sortKey ?? '',
      sortDir: defaults.sortDir ?? 'asc',
      pageSize: defaults.pageSize ?? 10
    }
  };
}

export function isTableFiltered(state) {
  const d = state.defaults;
  return state.tab !== d.tab
    || state.query.trim() !== d.query
    || state.sortKey !== d.sortKey
    || state.sortDir !== d.sortDir;
}

export function resetTableState(state) {
  const d = state.defaults;
  state.tab = d.tab;
  state.query = d.query;
  state.sortKey = d.sortKey;
  state.sortDir = d.sortDir;
  state.page = 1;
  state.pageSize = d.pageSize;
}

export function toggleTableSort(state, key) {
  if (state.sortKey === key) {
    state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state.sortKey = key;
    state.sortDir = 'asc';
  }
  state.page = 1;
}

export function compareValues(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function processTableRows(rows, { state, tabs = [], columns = [], searchText }) {
  const q = state.query.trim().toLowerCase();
  const matchedBySearch = q
    ? rows.filter(r => (searchText ? searchText(r) : JSON.stringify(r)).toLowerCase().includes(q))
    : rows;

  const tabCounts = {};
  for (const t of tabs) {
    tabCounts[t.id] = t.filter ? matchedBySearch.filter(t.filter).length : matchedBySearch.length;
  }

  const activeTab = tabs.find(t => t.id === state.tab);
  const filtered = activeTab?.filter ? matchedBySearch.filter(activeTab.filter) : [...matchedBySearch];

  const sortCol = columns.find(c => c.key === state.sortKey && c.sortable);
  if (sortCol) {
    const getter = sortCol.sortValue || (r => r[sortCol.key]);
    const dir = state.sortDir === 'desc' ? -1 : 1;
    filtered.sort((a, b) => compareValues(getter(a), getter(b)) * dir);
  }

  const total = filtered.length;
  const pageSize = Math.max(1, Number(state.pageSize) || 10);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(Number(state.page) || 1, totalPages));
  state.page = page;
  const start = (page - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);

  return {
    tabCounts,
    filteredTotal: total,
    page,
    pageSize,
    totalPages,
    startIndex: total ? start + 1 : 0,
    endIndex: Math.min(start + pageSize, total),
    pageRows
  };
}

function pageWindow(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const set = new Set([1, totalPages, page, page - 1, page + 1].filter(p => p >= 1 && p <= totalPages));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('…');
    out.push(sorted[i]);
  }
  return out;
}

export function renderDataTableBody(esc, { id, result, columns, state, tabs, rowClass, rowAttrs, emptyHtml, pageSizes = [10, 20, 50, 100] }) {
  const { filteredTotal, page, pageSize, totalPages, startIndex, endIndex, pageRows } = result;
  const headerHtml = columns.map(col => {
    const isSorted = state.sortKey === col.key;
    const ariaSort = col.sortable ? (isSorted ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : '';
    const icon = isSorted ? (state.sortDir === 'asc' ? DT_ICON.sortAsc : DT_ICON.sortDesc) : DT_ICON.sortNone;
    return `<th scope="col" ${ariaSort ? `aria-sort="${ariaSort}"` : ''} class="${col.className || ''}">${col.sortable
      ? `<button type="button" class="dt-sort-btn ${isSorted ? 'is-sorted' : ''}" data-dt-id="${esc(id)}" data-dt-sort="${esc(col.key)}"><span>${esc(col.label)}</span>${icon}</button>`
      : `<span>${esc(col.label)}</span>`
    }</th>`;
  }).join('');

  const rowsHtml = pageRows.map(r => {
    const cls = rowClass ? rowClass(r) : '';
    const attrs = rowAttrs ? rowAttrs(r) : '';
    return `<tr class="${esc(cls)}" ${attrs}>${columns.map(col => `<td class="${col.className || ''}">${col.render(r)}</td>`).join('')}</tr>`;
  }).join('');

  const emptyBlock = emptyHtml || `<div class="empty dt-empty"><p>No matching records.</p>${isTableFiltered(state) ? `<button type="button" data-dt-id="${esc(id)}" data-dt-reset="1">Reset filters</button>` : ''}</div>`;

  const pages = pageWindow(page, totalPages);
  const paginationHtml = filteredTotal ? `<div class="dt-pagination">
    <div class="dt-summary tabular">Showing <strong>${startIndex}–${endIndex}</strong> of <strong>${filteredTotal}</strong></div>
    <div class="dt-page-controls">
      <label class="dt-size-label">Rows
        <select data-dt-id="${esc(id)}" data-dt-pagesize="1" aria-label="Rows per page">
          ${pageSizes.map(n => `<option value="${n}" ${n === pageSize ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
      </label>
      <nav class="dt-pages" aria-label="Pagination">
        <button type="button" class="dt-page-btn" data-dt-id="${esc(id)}" data-dt-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">Prev</button>
        ${pages.map(p => p === '…'
          ? '<span class="dt-ellipsis" aria-hidden="true">…</span>'
          : `<button type="button" class="dt-page-btn ${p === page ? 'active' : ''}" data-dt-id="${esc(id)}" data-dt-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`
        ).join('')}
        <button type="button" class="dt-page-btn" data-dt-id="${esc(id)}" data-dt-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page">Next</button>
      </nav>
    </div>
  </div>` : '';

  const tabsHtml = tabs.map(t => `<button type="button" role="tab" class="dt-tab ${state.tab === t.id ? 'active' : ''}" aria-selected="${state.tab === t.id}" data-dt-id="${esc(id)}" data-dt-tab="${esc(t.id)}">${t.icon || ''}<span>${esc(t.label)}</span><span class="dt-tab-count tabular">${result.tabCounts[t.id] ?? 0}</span></button>`).join('');

  return `<div class="dt-tabs" role="tablist" aria-label="Filter by type">${tabsHtml}</div>
    ${pageRows.length ? `<div class="dt-scroll"><table class="clinic-table dt-table"><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div>` : emptyBlock}
    ${paginationHtml}`;
}

export function renderDataTableShell(esc, { id, state, searchPlaceholder = 'Search…' }) {
  const dirty = isTableFiltered(state);
  return `<div class="card dt-card" data-dt-root="${esc(id)}">
    <div class="dt-toolbar">
      <div class="dt-search-wrap">
        <span class="dt-search-icon">${DT_ICON.search}</span>
        <input type="search" class="dt-search" data-dt-id="${esc(id)}" data-dt-search="1" value="${esc(state.query)}" placeholder="${esc(searchPlaceholder)}" aria-label="${esc(searchPlaceholder)}">
        <button type="button" class="dt-clear-btn" data-dt-id="${esc(id)}" data-dt-clear="1" aria-label="Clear search" title="Clear search" ${state.query ? '' : 'hidden'}>${DT_ICON.clear}</button>
      </div>
      <div class="dt-toolbar-actions">
        <span class="dt-active-sort muted" data-dt-sort-label="${esc(id)}"></span>
        <button type="button" class="dt-reset-btn" data-dt-id="${esc(id)}" data-dt-reset="1" title="Reset search, tab and sort" ${dirty ? '' : 'hidden'}>${DT_ICON.reset}<span>Reset</span></button>
      </div>
    </div>
    <div class="dt-body" data-dt-body="${esc(id)}"></div>
  </div>`;
}
