const root = document.querySelector('#app');
// This node stays mounted while the study rerenders.
const updates = document.querySelector('#updates');
function announce(text) {
    updates.textContent = text;
}
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => (n === 1 ? word : word + 's');
const pct = (n, d) => d ? String(Math.round((n * 1000) / d) / 10) + '%' : 'No opportunity';
const el = (selector) => document.querySelector(selector);
const option = (id, text, current) => '<option value="' +
    esc(id) +
    '" ' +
    (id === current ? 'selected' : '') +
    '>' +
    esc(text) +
    '</option>';
let cards = [], historyMode = false, report = {}, ix = 0;
function redraw(source) {
    const inPlan = source?.closest('#plan');
    const oldId = source?.id || document.activeElement?.id;
    const x = window.scrollX, y = window.scrollY;
    const open = ['reset', 'study'].includes(oldId || '')
        ? []
        : Array.from(root.querySelectorAll('details'), (d) => d.open);
    render();
    root.querySelectorAll('details').forEach((d, i) => {
        d.open = open[i] || false;
    });
    if (oldId)
        document.getElementById(oldId)?.focus({ preventScroll: true });
    window.scrollTo(x, y);
    if (inPlan && oldId)
        document.getElementById(oldId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function notice() {
    return ('<span class="source">' +
        (historyMode ? 'Historical study · Local use' : 'Practice · Invented data') +
        '</span>');
}
function method(text) {
    return ('<details class="method"><summary>How to read this study</summary><div class="manual"><p>' +
        text +
        '</p>' +
        (historyMode
            ? '<h3>Import checks</h3><ul>' +
                Object.entries(report)
                    .map(([k, n]) => '<li>' + esc(k) + ' · ' + esc(n) + '</li>')
                    .join('') +
                '</ul>'
            : '<p>Names and events in practice mode are invented. This exercise demonstrates the calculation. It does not describe a real match.</p>') +
        '</div></details>');
}
function showRecovery() {
    announce('');
    cards = [];
    historyMode = false;
    report = {};
    allowed.clear();
    manual = {};
    root.innerHTML =
        '<section role="alert"><h2>Study unavailable</h2><p>Check the local server and case file, then retry.</p><button id="retry">Retry</button></section>';
    el('#retry')?.focus();
    el('#retry')?.addEventListener('click', (event) => {
        event.stopPropagation();
        location.reload();
    });
}
// A failed selection or redraw must never leave another study's print action available.
function onStudy(type, handle) {
    root.addEventListener(type, (event) => {
        if (!cards[ix])
            return;
        try {
            handle(event);
        }
        catch {
            showRecovery();
        }
    });
}
const label = (value) => typeof value === 'string' && value.trim().length > 0;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
function calendarDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-'))
        return false;
    const t = Date.parse(value);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}
function dateRange(dates) {
    return Array.isArray(dates) && dates.length === 2 && dates.every(calendarDate) && dates[0] <= dates[1];
}
const counts = (values) => !!values && typeof values === 'object' && !Array.isArray(values) && Object.values(values).every(count);
function position(cell, min = 0) {
    return Array.isArray(cell) && cell.length === 2 &&
        cell.every((n) => Number.isInteger(n) && n >= min && n < 12);
}
function grid(rows, total) {
    return (Array.isArray(rows) &&
        rows.every((row) => Array.isArray(row) && row.length === 3 &&
            position(row.slice(0, 2)) && count(row[2]) && row[2] > 0) &&
        new Set(rows.map(key)).size === rows.length &&
        rows.reduce((n, row) => n + row[2], 0) === total);
}
// With no sub-cell positions we can still bound every subset of a shifted
// group. Its source cells form a union, so each contributes at most once.
function withinFootprint(group, cells, field) {
    for (let mask = 1; mask < (1 << group.length); mask++) {
        const selected = group.filter((_, i) => (mask & (1 << i)) !== 0);
        const requested = selected.reduce((n, row) => n + row[field], 0);
        let capacity = 0;
        for (const [x, y, size] of cells) {
            if (selected.some(({ cell: [u, v], shift: [dx, dy] }) => (x === u || (dx === 0.5 && x === u + 1)) &&
                (y === v || (dy === 0.5 && y === v + 1))))
                capacity += size;
        }
        if (requested > capacity)
            return false;
    }
    return true;
}
// Each half-shifted strip sits inside its two diagonal cells. Across all
// four, subtract the horizontal and vertical strips and restore their shared
// center once. Only portions of the four corner neighbors remain.
function consistentStrips(c, field, cells) {
    const [base, right, left, up, down, ne, se, nw, sw] = c.checks.map(row => row[field]);
    if (right > ne + se || left > nw + sw || up > ne + nw || down > se + sw)
        return false;
    const corners = ne + se + nw + sw - right - left - up - down + base;
    const [x, y] = c.leader;
    const capacity = cells.reduce((n, [u, v, size]) => n + (Math.abs(u - x) === 1 && Math.abs(v - y) === 1 ? size : 0), 0);
    return corners >= 0 && corners <= capacity;
}
// Reconcile the summary with its grids and the nine ordered boundary checks.
function corroborated(c) {
    const total = (rows) => Object.values(rows).reduce((a, b) => a + b, 0);
    const inCell = (grid, [x, y]) => grid.find(([u, v]) => u === x && v === y)?.[2] ?? 0;
    const lead = [...c.data].sort((a, b) => b[2] - a[2] || a[1] - b[1] || a[0] - b[0])[0];
    const original = c.checks[0];
    if (c.recorded !== c.n + total(c.excluded) ||
        c.peerRecorded !== c.peerN + total(c.peerExcluded) ||
        c.series < 1 || c.series > c.n || c.peerTeams > c.peerN || c.peerSeries > c.peerN ||
        !!c.peerTeams !== !!c.peerN || !!c.peerSeries !== !!c.peerN ||
        !c.opponent.data.every(cell => inCell(c.peers, cell) >= cell[2]) ||
        !Object.entries(c.opponent.excluded).every(([reason, amount]) => Object.hasOwn(c.peerExcluded, reason) && c.peerExcluded[reason] >= amount) ||
        key(lead) !== key(c.leader) || original.own !== lead[2] || !original.first ||
        original.other !== inCell(c.peers, c.leader))
        return false;
    // The displayed opponent has the most usable casts. All other peer teams
    // contribute at least one each.
    if (c.peerTeams && (c.opponent.n < Math.ceil(c.peerN / c.peerTeams) ||
        c.opponent.n > c.peerN - c.peerTeams + 1))
        return false;
    let i = 0;
    for (const [dx, dy] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) {
        const group = [];
        for (const ix of dx ? [0, 1] : [0]) {
            for (const iy of dy ? [0, 1] : [0]) {
                const row = c.checks[i++];
                const sign = c.peerN ? Math.sign(row.own * c.peerN - row.other * c.n) : null;
                if (row.cell[0] !== lead[0] - ix || row.cell[1] !== lead[1] - iy ||
                    row.shift[0] !== dx || row.shift[1] !== dy || row.sign !== sign ||
                    (row.first && row.own === 0))
                    return false;
                group.push(row);
            }
        }
        if (!withinFootprint(group, c.data, 'own') || !withinFootprint(group, c.peers, 'other'))
            return false;
        const own = group.reduce((n, row) => n + row.own, 0);
        const other = group.reduce((n, row) => n + row.other, 0);
        const highest = Math.max(...group.map(row => row.own));
        const hasLeader = group.some(row => row.first);
        if (own < original.own || own > c.n || other < original.other || other > c.peerN ||
            (!hasLeader && c.n - own <= highest) ||
            group.some(row => row.first !== (hasLeader && row.own === highest)))
            return false;
    }
    if (!consistentStrips(c, 'own', c.data) || !consistentStrips(c, 'other', c.peers))
        return false;
    const lost = c.checks.some(row => !row.first);
    const sensitive = c.peerN ? lost || c.checks.some(row => row.sign !== original.sign) : null;
    const robust = !sensitive && original.sign === 1 && c.n >= 20 && c.series >= 3 &&
        c.peerN >= 40 && c.peerTeams >= 3 &&
        c.n * 5 >= 4 * c.recorded && c.peerN * 5 >= 4 * c.peerRecorded;
    return c.lost === lost && c.sensitive === sensitive && c.robust === robust;
}
function usableStudy(c) {
    if (!c || !c.opponent)
        return false;
    const other = c.opponent;
    const peers = c.peerN > 0;
    return ((c.rosterNumber === undefined || (Number.isSafeInteger(c.rosterNumber) && c.rosterNumber > 0)) &&
        [c.team, c.map, c.side, c.circuit, c.patch, c.event, c.agent, c.ability].every(label) &&
        dateRange(c.dates) &&
        [c.eligible, c.recorded, c.n, c.series, c.peerN, c.peerRecorded, c.peerTeams, c.peerSeries, other.n].every(count) &&
        c.n > 0 && c.n <= c.recorded && c.recorded <= c.eligible &&
        c.peerN <= c.peerRecorded && other.n <= c.peerN &&
        Number.isFinite(c.rate) && c.rate > 0 &&
        [c.excluded, c.peerExcluded, other.excluded].every(counts) &&
        grid(c.data, c.n) && grid(c.peers, c.peerN) && grid(other.data, other.n) &&
        position(c.leader) && c.data.some((row) => key(row) === key(c.leader)) &&
        (peers ? label(other.team) && other.n > 0 : other.team === '') &&
        (peers ? dateRange(other.dates) : Array.isArray(other.dates) && !other.dates.length) &&
        typeof c.lost === 'boolean' && typeof c.robust === 'boolean' &&
        (peers ? typeof c.sensitive === 'boolean' : c.sensitive === null) &&
        Array.isArray(c.checks) && c.checks.length === 9 &&
        c.checks.every((row) => row && Array.isArray(row.shift) && row.shift.length === 2 &&
            row.shift.every((n) => n === 0 || n === 0.5) &&
            // A shifted boundary can extend one cell beyond the original grid.
            position(row.cell, -1) && count(row.own) && count(row.other) &&
            typeof row.first === 'boolean' &&
            (peers ? row.sign === -1 || row.sign === 0 || row.sign === 1 : row.sign === null)) && corroborated(c));
}
async function boot() {
    try {
        const r = await fetch('/cases', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (!r.ok)
            return showRecovery();
        const d = await r.json();
        if (d?.kind !== 'practice' && d?.kind !== 'historical')
            return showRecovery();
        if (d.kind === 'historical' && !counts(d.report))
            return showRecovery();
        if (!Array.isArray(d.cards) || !d.cards.length || !d.cards.every(usableStudy))
            return showRecovery();
        historyMode = d.kind === 'historical';
        cards = d.cards;
        report = d.report ?? {};
        const param = Number(new URLSearchParams(location.search).get('case'));
        ix = Number.isInteger(param) && param >= 0 && param < cards.length ? param : 0;
        render();
    }
    catch {
        showRecovery();
    }
}
function saveRoute() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    if (ix)
        u.searchParams.set('case', String(ix));
    history.replaceState({}, '', u);
}
let verifying = false;
async function refreshPermission() {
    if (!historyMode || verifying)
        return;
    verifying = true;
    try {
        const r = await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        if (!r.ok || (await r.json()).kind !== 'historical') {
            cards = [];
            historyMode = false;
            announce('');
            root.replaceChildren();
            location.reload();
        }
    }
    catch {
        announce('');
        root.innerHTML = '<p role="alert">Offline. <a href="">Reload to check study access.</a></p>';
        cards = [];
        historyMode = false;
    }
    finally {
        verifying = false;
    }
}
window.addEventListener('pageshow', () => {
    if (historyMode)
        void refreshPermission();
});
document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        void refreshPermission();
});
window.setInterval(() => {
    if (historyMode)
        void refreshPermission();
}, 15000);
let mode = 'own', shifted = false, selectedCheck = 0, reps = 4, allowed = new Set(), manual = {}, edited = false;
const key = (cell) => String.fromCharCode(65 + cell[0]) + (cell[1] + 1);
const exclusions = (c) => Object.entries(c)
    .map(([k, v]) => esc(k) + ' × ' + v)
    .join(', ') || 'None';
function prepare() {
    const c = cards[ix];
    mode = 'own';
    shifted = false;
    selectedCheck = 0;
    reps = 4;
    manual = {};
    edited = false;
    allowed = new Set(c.data.filter((d) => d[2] >= 2 && key(d) !== key(c.leader)).map(key));
}
import { allocate } from './allocation.js';
function distribution(c) {
    const map = Object.fromEntries(c.data.map((d) => [key(d), d[2]]));
    const choices = c.data
        .filter((d) => d[2] >= 2)
        .map(key)
        .filter((k) => allowed.has(k));
    return allocate(map, choices, reps, manual);
}
const directions = ['Original', 'Horizontal', 'Horizontal', 'Vertical', 'Vertical', 'Both', 'Both', 'Both', 'Both'];
function boundaryOutline(row) {
    // A shifted cell can cross the map edge. Clip it without changing the original grid.
    const [x, y] = row.cell.map((index, axis) => index + row.shift[axis]);
    const span = (a) => Math.min(12, a + 1) - Math.max(0, a);
    const pct = (value) => 100 * value / 12 + '%';
    return `<span aria-hidden="true" class="boundary" style="left:${pct(Math.max(0, x))};bottom:${pct(Math.max(0, y))};width:${pct(span(x))};height:${pct(span(y))}"></span>`;
}
function checkSummary(row) {
    const result = row.first ? 'Leads or ties' : 'Loses lead';
    if (row.sign === null)
        return `${row.own} home · ${result}`;
    const comparison = row.sign > 0 ? 'above' : row.sign < 0 ? 'below' : 'level with';
    return `${row.own} home, ${row.other} field · ${result} · Share ${comparison} field`;
}
function chart(c, view = mode, onPaper = false) {
    const own = Object.fromEntries(c.data.map((d) => [key(d), d[2]]));
    const selected = view === 'field' ? c.peers : view === 'opponent' ? c.opponent.data : c.data;
    const other = Object.fromEntries(selected.map((d) => [key(d), d[2]]));
    const n = view === 'field' ? c.peerN : view === 'opponent' ? c.opponent.n : c.n;
    const peak = Math.max(...selected.map((d) => d[2]), 1);
    const squares = Array.from({ length: 144 }, (_, i) => {
        const x = i % 12, y = 11 - Math.floor(i / 12), k = key([x, y]), v = other[k] || 0;
        return `<span class="sq ${k === key(c.leader) ? 'lead' : ''} ${allowed.has(k) ? 'approved' : ''}" style="--heat:${v / peak}" title="${k}, ${v} of ${n}, ${own[k] || 0} home"><b>${v || ''}</b>${view === 'field' && own[k] ? `<i style="--d:${Math.max(12, Math.sqrt(own[k] / c.n) * 29)}%"></i>` : ''}</span>`;
    }).join('');
    return `<div class="chart"><div class="axis y">${Array.from({ length: 12 }, (_, i) => '<span>' + (12 - i) + '</span>').join('')}</div>
 <div class="grid ${view}">${squares}${shifted && !onPaper && view !== 'opponent' ? boundaryOutline(c.checks[selectedCheck]) : ''}</div><div class="axis x">${Array.from('ABCDEFGHIJKL')
        .map((v) => '<span>' + v + '</span>')
        .join('')}</div></div>`;
}
function rosterLabel(c, i) {
    return c.rosterNumber === undefined
        ? 'Study ' + (i + 1) + ' · roster unnumbered'
        : 'Roster ' + c.rosterNumber;
}
function studyLabel(c, i) {
    return [rosterLabel(c, i), c.team, c.map, c.side, c.agent, c.ability, c.patch].join(' / ');
}
let ready = false;
function render() {
    if (!ready) {
        prepare();
        ready = true;
    }
    const c = cards[ix], top = c.checks[0], lead = key(c.leader), d = distribution(c);
    const compare = mode === 'opponent' ? c.opponent.data : c.peers;
    const otherMap = Object.fromEntries(compare.map((d) => [key(d), d[2]]));
    const count = mode === 'opponent' ? c.opponent.n : c.peerN;
    const peerLead = [...c.opponent.data].sort((a, b) => b[2] - a[2])[0];
    const allCells = Array.from(new Set([...c.data, ...compare].map(key)));
    const actual = Object.fromEntries(c.data.map((d) => [key(d), d[2]]));
    const row = c.checks[selectedCheck];
    const losses = c.checks.filter((test) => !test.first).length;
    const flips = c.checks.filter((test) => test.sign !== top.sign).length;
    const shiftLabel = c.sensitive === null
        ? 'No peer comparison'
        : c.sensitive
            ? 'Boundary sensitive'
            : c.robust
                ? 'Robust excess'
                : top.sign === -1
                    ? 'Stable and below peers'
                    : top.sign === 0
                        ? 'Stable and level'
                        : 'Stable direction · Limited coverage';
    const targets = c.data.filter((d) => d[2] >= 2);
    const alternativeCount = targets.filter((d) => key(d) !== lead).length;
    const assigned = d.plan.filter(Boolean);
    const repeatOnly = assigned.length > 0 && assigned.every(cell => cell === lead);
    const planTitle = !assigned.length ? 'Observation card' : repeatOnly ? 'Repeat ' + lead + ' only' : 'Rehearse an alternative';
    const planButton = !assigned.length
        ? 'Review observations'
        : (repeatOnly ? 'Repeat ' + lead + ' · ' : 'Plan ') + assigned.length + ' ' + plural(assigned.length, 'rep');
    const printButton = !assigned.length ? 'Print observations' : repeatOnly ? 'Print repeat plan' : 'Print card';
    const noPeers = c.peerN === 0;
    const rankNote = c.n === 1
        ? 'These checks describe one start. A single start cannot establish a pattern.'
        : c.lost
            ? 'Another area takes the lead after a grid shift.'
            : 'This area leads or ties in all nine grid checks.';
    const selectedLabel = mode === 'own'
        ? c.team
        : mode === 'field'
            ? c.peerTeams + ' peer ' + plural(c.peerTeams, 'team')
            : c.opponent.team;
    const comparisonQuality = mode === 'opponent'
        ? `${esc(c.opponent.team)} · ${c.opponent.n} usable. Excluded · ${exclusions(c.opponent.excluded)}.`
        : `Peer · ${exclusions(c.peerExcluded)}. ${c.peerN} usable of ${c.peerRecorded} peer ${plural(c.peerRecorded, 'cast')}.`;
    root.innerHTML = `<header><div class="brand"><img src="/mark.svg" alt="">Carbon Tell</div>${notice()}<button id="reset">Reset study</button></header>
 <div class="toolbar"><label><small>Roster / team / map / side / ability / patch</small><select id="study">${cards.map((t, i) => option(i, studyLabel(t, i), ix)).join('')}</select></label>
 <button id="showPlan" class="primary">${planButton} ↓</button></div>
 <div class="setup-detail screen-only">${esc(studyLabel(c, ix))}</div>
 <div class="title"><div class="copy-art screen-only" aria-hidden="true"></div><div class="eyebrow">${esc(c.circuit)} · ${esc(c.event)} · ${esc(c.team)} · ${esc(c.dates.join(' to '))}</div>
 <h1>Where do we start ${esc(c.ability.replaceAll('-', ' '))}?</h1>
 <p>${esc(c.agent)} · ${esc(c.map)} · ${esc(c.side)} · Patch ${esc(c.patch)} · ${esc(rosterLabel(c, ix))} · Five players</p></div>
 <div class="layout"><div class="panel sheet">
 <div class="row modes">${[
        ['own', 'Our openings'],
        ['field', 'Compare field'],
        ['opponent', 'Inspect opponent'],
    ]
        .filter(([m]) => m === 'own' || !noPeers)
        .map(([m, l]) => `<button id="${m}" data-mode="${m}" aria-pressed="${m === mode}">${l}</button>`)
        .join('')}</div>
 <div class="screen-only"><div class="caption"><b>${esc(selectedLabel)}</b><span>${mode === 'own' ? c.n : count} usable ${plural(mode === 'own' ? c.n : count, 'origin')}</span></div>
 ${chart(c)}
 ${shifted && mode !== 'opponent' ? `<div class="boundary-preview" id="preview" tabindex="-1" role="group" aria-label="Selected boundary check">
   <div class="row"><button data-step="-1" id="previousCheck" aria-label="Previous boundary check">←</button>
   <strong>${directions[selectedCheck]} · ${selectedCheck + 1}/9</strong>
   <button data-step="1" id="nextCheck" aria-label="Next boundary check">→</button></div>
   <p>${checkSummary(row)}</p><small>The dashed edge tests one assignment. Counts on the grid stay original.</small>
 </div>` : ''}</div>
 <div class="print-only home-print"><div class="caption"><b>${esc(c.team)}</b><span>${c.n} usable ${plural(c.n, 'origin')}</span></div>${chart(c, 'own', true)}
 <p class="print-key">Box = home leader · Underline = approved start · Numbers = first casts. Rows rise from the bottom.</p></div>
 <p class="legend">${mode === 'field' ? 'Rings on the left show our share. Numbers count peer uses.' : 'Numbers count usable first casts.'} Box = our leading cell. Underline = approved for practice.</p>
 <p class="muted">Map coordinates rise upward. Each square is 1/12 of the map on each axis. Color scales to this view’s peak.</p>
 </div>
 <div class="panel notes"><div class="eyebrow">Leading origin / ${lead}</div>
 <div class="headline"><strong>${pct(top.own, c.n)}</strong><div>${top.own} of ${c.n} usable ${plural(c.n, 'origin')}<br><small>${c.series} series</small></div></div>
 <p>${c.n === 1 && !noPeers ? 'One usable start cannot establish a pattern. ' : ''}We used this ability in <b>${c.recorded} of ${c.eligible}</b> ${plural(c.eligible, 'round')} with this character. The leading share uses only first casts with usable locations.</p>
 ${noPeers
        ? `<p>No other team has a usable location in this setup. ${rankNote}</p>`
        : `
 <div class="comparison"><span>Home · ${lead}</span><b>${top.own}/${c.n}</b><div><i style="width:${(top.own * 100) / c.n}%"></i></div><span>${esc(mode === 'opponent' ? c.opponent.team : 'Peers')} · ${lead}</span><b>${otherMap[lead] || 0}/${count}</b><div><i style="width:${count ? ((otherMap[lead] || 0) * 100) / count : 0}%"></i></div></div>
 <p>${mode === 'opponent' && peerLead ? `${esc(c.opponent.team)} most often started in ${key(peerLead)} (${peerLead[2]}/${count}). ${esc(c.opponent.dates.join(' to '))}. Excluded · ${exclusions(c.opponent.excluded)}.` : `The matched field covers ${c.peerTeams} other ${plural(c.peerTeams, 'team')} across ${c.peerSeries} series. Compare the same cell and ability.`}</p>`}
 <div class="stamp">${noPeers ? '' : 'Field · '}${shiftLabel}</div>
 <p>${c.sensitive ? 'A different grid edge changes the comparison. Check the neighboring cells before planning practice.' : 'The original grid stays fixed when you edit practice.'}</p>
 <button id="shift" aria-expanded="${shifted}">${shifted ? 'Hide boundary checks' : 'Shift grid · 9 checks'}</button>
 ${shifted
        ? `<div class="shifts" tabindex="0" role="region" aria-label="Grid boundary checks">
 <p><b>${lead} is column ${c.leader[0] + 1}, row ${c.leader[1] + 1}.</b> Move the edges by half a cell. Test every assignment touching the original center. Ties count as leading.</p>
 <p>${losses} of 9 assignments lose the home lead. ${noPeers ? 'No peer comparison.' : `${flips} change the direction of the difference in shares. Counts compare home with the pooled field.`}</p>
 ${mode === 'opponent' ? '<p>Select a check to return to the field view.</p>' : ''}
 <table><thead><tr><th>Shift</th><th>Cell</th><th>Counts</th><th>Lead</th></tr></thead><tbody>${c.checks.map((r, i) => `<tr><td><button id="check${i}" data-check="${i}" aria-pressed="${i === selectedCheck && mode !== 'opponent'}">${i + 1} · ${directions[i]}</button></td><td>${r.cell.map((n) => n + 1).join(', ')}</td><td>${r.own} / ${noPeers ? '—' : r.other}</td><td>${r.first ? 'Yes' : 'No'}</td></tr>`).join('')}</tbody></table></div>`
        : ''}
 <p class="muted">${c.rate} position ${plural(c.rate, 'sample')} per second. ${c.rate === 1 ? 'Locations are less precise at this rate. ' : ''}These are origins, never landing points.</p>
 <details><summary>Data quality and cell counts</summary><p>Excluded home · ${exclusions(c.excluded)}. ${comparisonQuality}</p>
 <table><thead><tr><th>Cell</th><th>Home</th><th>${mode === 'opponent' ? 'Opponent' : 'Peers'}</th></tr></thead><tbody>${allCells.map((k) => `<tr><td>${k}</td><td>${actual[k] || 0}</td><td>${noPeers ? '—' : otherMap[k] || 0}</td></tr>`).join('')}</tbody></table></details>
 </div></div>
 <section id="plan"><div class="row"><div><div class="eyebrow">Coach practice card</div><h2>${planTitle}</h2></div>
 ${alternativeCount
        ? `<label class="push screen-only">Repetitions <select id="count">${[1, 2, 3, 4, 5, 6].map((n) => option(n, String(n), reps)).join('')}</select></label>
 <button id="clear">Clear edits</button>`
        : ''}<button id="print" class="primary">${printButton}</button></div>
 ${alternativeCount
        ? `<p class="screen-only">${alternativeCount === 1 ? 'Only one observed alternative qualifies. ' : ''}Approve starting cells seen in at least two rounds. Auto fills the least-used approved area. Check each location in practice.</p>
 <div class="row choices">${targets.map((cell) => `<label><input id="c${key(cell)}" data-cell="${key(cell)}" type="checkbox" ${allowed.has(key(cell)) ? 'checked' : ''}>${key(cell)} · ${cell[2]} uses</label>`).join('')}</div>
 ${assigned.length
            ? `<div class="tabs">${d.plan.map((k, i) => `<div class="note"><small>REP ${i + 1} · ${manual[i] ? 'FIXED' : 'AUTO'}</small><b>${k}</b><select id="rep${i}" aria-label="Repetition ${i + 1}" data-slot="${i}">${option('', 'Auto', manual[i] || '')}${d.choices.map((v) => option(v, 'Set ' + v, manual[i] || '')).join('')}</select></div>`).join('')}</div>
 <p><b>${d.plan.length} ${plural(d.plan.length, 'rep')} across ${new Set(d.plan).size} starting ${new Set(d.plan).size === 1 ? 'cell' : 'cells'}.</b> Repeating an area is allowed.</p>
 <p><b>Hypothetical leading share</b> · ${d.max}/${c.n + reps} (${pct(d.max, c.n + reps)}) versus ${top.own + reps}/${c.n + reps} by repeating ${lead}. ${d.max === top.own + reps ? 'No improvement under this plan.' : ''}</p>
 <p>Best possible maximum with your fixed choices · ${d.bound}. Projected counts · ${Array.from(new Set(d.plan))
                .map((k) => k + ' ' + d.map[k])
                .join(' · ')}.</p>`
            : '<p>No approved alternatives. Print observations or approve a previously used cell if available.</p>'}`
        : '<p>No alternative has two recorded starts. Review the observations before planning a rotation.</p>'}
 <p>Recorded counts stay at ${top.own}/${c.n} in ${lead}. This calculation makes no performance prediction.</p>
 <p class="print-only">${shiftLabel} · ${c.n} usable from ${c.recorded} first ${plural(c.recorded, 'cast')} in ${c.eligible} eligible ${plural(c.eligible, 'round')}. ${noPeers ? rankNote : `Compare ${top.other}/${c.peerN} among peers.`} Use the original grid.</p>
 <div class="print-only write-in"><strong>Practice notes</strong></div></section>
 ${method('Roster numbers distinguish lineups for the same team within this preparation. Older studies without a roster number use their study number. We take the first use in the first 20 seconds before checking location. Shifting by half a cell tests whether another cell leads or the difference changes sign. Ties count as leading. A robust excess requires all nine tests, 20 team observations across three series, 40 peer observations from three other teams and 80% usable on both sides. Practice minimizes the largest final cell count while respecting manual choices.')}`;
}
onStudy('click', (e) => {
    const t = e.target.closest('button');
    if (!t)
        return;
    if (t.id === 'print') {
        window.print();
        return;
    }
    if (t.id === 'showPlan') {
        el('#plan')?.scrollIntoView({ block: 'start' });
        const target = el('#count') ?? el('#print');
        target?.focus({ preventScroll: true });
        return;
    }
    const prior = mode;
    const selected = t.dataset.check;
    if (t.id === 'shift') {
        shifted = !shifted;
        selectedCheck = 0;
    }
    if (selected !== undefined || t.dataset.step) {
        selectedCheck = selected === undefined
            ? (selectedCheck + Number(t.dataset.step) + 9) % 9
            : Number(selected);
        if (mode === 'opponent')
            mode = 'field';
    }
    if (t.id === 'clear') {
        const old = mode;
        const oldShift = shifted;
        const oldCheck = selectedCheck;
        prepare();
        selectedCheck = oldCheck;
        mode = old;
        shifted = oldShift;
    }
    if (t.id === 'reset') {
        if (edited && !confirm('Discard your practice edits and reset to the first study?'))
            return;
        ix = 0;
        prepare();
        saveRoute();
    }
    if (t.dataset.mode)
        mode = t.dataset.mode;
    if (t.id === 'clear' || t.id === 'reset') {
        renderEdit(t);
        return;
    }
    redraw(t);
    if (prior !== mode)
        el('.sheet')?.classList.add('layer-change');
    if (selected !== undefined) {
        el('#preview')?.focus({ preventScroll: true });
        el('#preview')?.scrollIntoView({ block: 'center' });
    }
    if (selected !== undefined || t.dataset.step) {
        announce(`Check ${selectedCheck + 1} of 9. ${checkSummary(cards[ix].checks[selectedCheck])}`);
    }
    else if (t.id === 'shift') {
        announce(shifted ? 'Nine boundary checks open. Select a row to inspect its outline.' : 'Boundary checks closed.');
    }
    else if (prior !== mode) {
        announce(el('.screen-only .caption')?.innerText || '');
    }
});
function renderEdit(t) {
    const assignment = (note) => (note.querySelector('small')?.textContent ?? '') + (note.querySelector('b')?.textContent ?? '');
    const before = Array.from(root.querySelectorAll('.note'), assignment);
    redraw(t);
    const plan = Array.from(root.querySelectorAll('.note'), (note, i) => {
        if (before[i] !== assignment(note) && t.id !== 'study' && t.id !== 'reset')
            note.classList.add('changed');
        return note.querySelector('b')?.textContent;
    });
    announce(`${el('h1')?.textContent} ${el('#plan h2')?.textContent}.${plan.length ? ' Rehearse in order. ' + plan.join(', ') : ''}`);
}
onStudy('change', (e) => {
    const t = e.target;
    if (t.id === 'study') {
        if (edited && !confirm('Discard your practice edits and load another case?')) {
            t.value = String(ix);
            return;
        }
        ix = Number(t.value);
        prepare();
        saveRoute();
    }
    else if (t.id === 'count') {
        const next = Number(t.value);
        if (Object.keys(manual).some((i) => Number(i) >= next) &&
            !confirm('Fewer repetitions will remove fixed choices from the discarded slots. Continue?')) {
            t.value = String(reps);
            return;
        }
        reps = next;
        for (const i in manual)
            if (+i >= reps)
                delete manual[i];
        edited = true;
    }
    else if (t.dataset.cell) {
        const k = t.dataset.cell;
        if (t.checked)
            allowed.add(k);
        else {
            if (Object.values(manual).includes(k) &&
                !confirm('Remove this cell and clear its fixed assignments?')) {
                t.checked = true;
                return;
            }
            allowed.delete(k);
            for (const i in manual)
                if (manual[i] === k)
                    delete manual[i];
        }
        edited = true;
    }
    else if (t.dataset.slot !== undefined) {
        const i = Number(t.dataset.slot);
        if (t.value && allowed.has(t.value))
            manual[i] = t.value;
        else
            delete manual[i];
        edited = true;
    }
    renderEdit(t);
});
void boot();
