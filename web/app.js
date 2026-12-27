import { cardOptions, featured, loadIndex, loadMaps, loadTeam, pickCards, teamOptions, title, } from './model.js';
import { mapCellFromEvent, renderUtility } from './view-utility.js';
import { renderOperator } from './view-operator.js';
import { keepWhole } from './parts.js';
import { renderMethod, renderSheet } from './view-sheet.js';
import { initialState, stateFromHash, stateToHash } from './state.js';
const root = document.querySelector('#app');
const updates = document.querySelector('#updates');
// Safari on an iPhone can zoom in when a finger opens a box with small letters, and the page then stays zoomed. This stops it there. Two fingers still zoom.
if (/iPhone.+Version\//.test(navigator.userAgent))
    document.querySelector('meta[name="viewport"]').content += ', maximum-scale=1';
const teamCache = new Map();
let indexData;
let mapData;
let currentTeam;
let state = initialState({ featured: [] });
let dataLoaded = false;
let teamLoadCounter = 0;
const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
function announce(message) {
    updates.textContent = message;
}
function showLoading() {
    root.innerHTML = '<p class="empty" role="status">Loading the scouting data…</p>';
}
function showLoadError() {
    root.innerHTML = '<section class="load-error" role="alert"><p>The data could not be loaded. Reload the page.</p><button id="reload">Reload</button></section>';
}
function fetchTeam(slug) {
    const cached = teamCache.get(slug);
    if (cached)
        return Promise.resolve(cached);
    return loadTeam(fetch, slug).then((team) => {
        teamCache.set(slug, team);
        return team;
    });
}
function selectedCards() {
    if (!currentTeam)
        return [];
    return pickCards(currentTeam.utility, {
        ...(state.map ? { map: state.map } : {}),
        ...(state.side ? { side: state.side } : {}),
        ...(state.agent ? { agent: state.agent } : {}),
        ...(state.ability ? { ability: state.ability } : {}),
    });
}
function ensureSelection(team, requested) {
    // An Operator link names a map and a side. Its agent and ability belong to the other lens
    if (requested.lens === 'operator' && team.operator.some((profile) => profile.map === requested.map && profile.side === requested.side)) {
        return { ...requested, agent: null, ability: null, card: 0, cell: null, manual: {} };
    }
    const matched = pickCards(team.utility, {
        ...(requested.map ? { map: requested.map } : {}),
        ...(requested.side ? { side: requested.side } : {}),
        ...(requested.agent ? { agent: requested.agent } : {}),
        ...(requested.ability ? { ability: requested.ability } : {}),
    });
    if (matched.length) {
        return { ...requested, card: requested.card !== null && requested.card < matched.length ? requested.card : 0 };
    }
    const first = pickCards(team.utility, {})[0];
    return {
        ...requested,
        map: first?.map ?? null,
        side: first?.side ?? null,
        agent: first?.agent ?? null,
        ability: first?.ability ?? null,
        card: first ? 0 : null,
        cell: null,
        manual: {},
    };
}
function normalizeOperatorSelection() {
    if (state.lens !== 'operator' || !currentTeam.operator.length)
        return false;
    if (currentTeam.operator.some((profile) => profile.map === state.map && profile.side === state.side))
        return false;
    const profile = [...currentTeam.operator].sort((a, b) => b.withOperator - a.withOperator || b.rounds - a.rounds || a.map.localeCompare(b.map) || a.side.localeCompare(b.side))[0];
    state = { ...state, map: profile.map, side: profile.side, agent: null, ability: null, card: 0, cell: null, manual: {} };
    return true;
}
function currentTeamEntry() {
    return indexData.teams.find((team) => team.slug === state.slug);
}
function groupedTeams() {
    const options = teamOptions(indexData);
    const groups = new Map();
    for (const entry of options) {
        const group = groups.get(entry.group) ?? [];
        group.push(entry);
        groups.set(entry.group, group);
    }
    return [...groups.entries()].map(([groupName, entries]) => `<optgroup label="${esc(groupName)}">${entries.map((entry) => `<option value="${esc(entry.slug)}" ${entry.slug === state.slug ? 'selected' : ''}>${esc(entry.label)}</option>`).join('')}</optgroup>`).join('');
}
function selectField(id, label, emptyLabel, options, value) {
    return `<label class="picker" for="${id}"><span>${label}</span><select id="${id}" title="The number in brackets counts the cards"><option value="">${emptyLabel}</option>${options.map((option) => `<option value="${esc(option.value)}" ${option.value === value ? 'selected' : ''}>${esc(option.label)} (${esc(option.cards)})</option>`).join('')}</select></label>`;
}
/** The rounds behind each choice of one filter. The other filter counts too, so no pair of choices ends in an empty card. */
function roundCounts(cards, field) {
    const counts = new Map();
    for (const card of cards) {
        for (const ref of card.refs) {
            const value = field === 'patch' ? ref[5] : ref[4];
            const other = field === 'patch' ? state.opp : state.patch;
            if (other && other !== (field === 'patch' ? ref[4] : ref[5]))
                continue;
            const rounds = counts.get(value) ?? new Set();
            rounds.add(`${ref[0]}:${ref[1]}:${ref[2]}`);
            counts.set(value, rounds);
        }
    }
    return [...counts.entries()].map(([value, rounds]) => ({ value, n: rounds.size }))
        .sort((a, b) => b.n - a.n || a.value.localeCompare(b.value));
}
function moreFilterSelect(id, label, current, items) {
    const any = id === 'patch' ? 'Any patch' : 'Any opponent';
    return `<label class="picker" for="${id}"><span>${label}</span><select id="${id}" title="The number in brackets counts the rounds"><option value="">${any}</option>${items.map(({ value, n }) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(value)} (${n})</option>`).join('')}</select></label>`;
}
function render(source) {
    const operatorSelectionChanged = normalizeOperatorSelection();
    if (operatorSelectionChanged) {
        history.replaceState(null, '', `${location.pathname}${location.search}${stateToHash(state)}`);
    }
    const focusId = source?.id || document.activeElement?.id;
    const focusTag = source?.tagName;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const detailsState = new Map(Array.from(root.querySelectorAll('details'), (item) => [item.id, item.open]));
    const team = currentTeamEntry();
    const available = selectedCards();
    const selection = {
        ...(state.map ? { map: state.map } : {}),
        ...(state.side ? { side: state.side } : {}),
        ...(state.agent ? { agent: state.agent } : {}),
        ...(state.ability ? { ability: state.ability } : {}),
    };
    const options = cardOptions(currentTeam.utility, selection);
    const cloud9Teams = indexData.teams.filter((entry) => entry.isCloud9);
    const viewContext = {
        team: currentTeam,
        maps: mapData,
        pickedCards: available,
        isCloud9: Boolean(team?.isCloud9),
    };
    const view = state.lens === 'utility'
        ? renderUtility(state, viewContext)
        : renderOperator(state, viewContext);
    const leadHeadline = featured(indexData)[0]?.headline ?? '';
    const leadPercent = /\((\d+)%\)/.exec(leadHeadline)?.[1] ?? '';
    // With another team on the screen the poster becomes one line. The controls under it stay where they are.
    const small = state.slug !== featured(indexData)[0]?.slug;
    const controlsTop = () => root.querySelector('.controls')?.getBoundingClientRect().top;
    const topBefore = controlsTop();
    root.innerHTML = `<header class="top">
      <div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3L35 11.5V28.5L20 37L5 28.5V11.5Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M12 24L20 12L28 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg> <span>Carbon Tell</span></div>
      <p class="tagline">See what your next opponent will read about you. Then read them the same way.</p>
      <div class="lens-tabs" id="lens" role="tablist" aria-label="Scouting lens">
        <button id="lens-utility" role="tab" data-lens="utility" aria-selected="${state.lens === 'utility'}">Utility</button>
        <button id="lens-operator" role="tab" data-lens="operator" aria-selected="${state.lens === 'operator'}">Operator</button>
      </div>
      <button id="print" class="print-button">Print this page as a sheet</button>
      <p class="data-line">${esc(indexData.counts.rounds.toLocaleString('en-US'))} rounds · ${esc(indexData.counts.series.toLocaleString('en-US'))} series · ${esc(indexData.counts.teams.toLocaleString('en-US'))} teams</p>
    </header>
    <section id="lead" class="lead${small ? ' is-small' : ''}" aria-labelledby="finding-heading">
      ${leadPercent && !small ? `<div class="poster-num" aria-hidden="true"><b>${esc(leadPercent)}</b><i>%</i></div>` : ''}
      <div class="lead-body">
      <p class="lead-label">A finding from the data</p>
      <h1 id="finding-heading" class="finding">${small ? `<button id="finding-0" class="finding-back" data-i="0">${keepWhole(esc(leadHeadline))}</button>` : keepWhole(esc(leadHeadline))}</h1>
      ${small ? '' : `<div class="finding-picks">${featured(indexData).slice(1, 4).map((item, index) => `<button class="finding-pick" id="finding-${index + 1}" data-i="${index + 1}">${keepWhole(esc(item.headline))}</button>`).join('')}</div>`}
      </div>
    </section>
    <section class="controls" aria-label="Scouting controls">
      <div class="team-controls">
        <label class="picker" for="team"><span>Team</span><select id="team">${groupedTeams()}</select></label>
        <div class="self-picks" aria-label="Our team habits">${cloud9Teams.map((entry, index) => `<button id="self-${index}" data-self="${esc(entry.slug)}" aria-pressed="${entry.slug === state.slug}">Our habits: ${esc(entry.name)}</button>`).join('')}</div>
      </div>
      ${state.lens === 'utility' ? `<div class="card-filters">
        ${selectField('map', 'Map', 'Any map', options.map, state.map)}
        ${selectField('side', 'Side', 'Any side', options.side.map((item) => ({ ...item, label: title(item.label) })), state.side)}
        ${selectField('agent', 'Agent', 'Any agent', options.agent, state.agent)}
        ${selectField('ability', 'Ability', 'Any ability', options.ability, state.ability)}
      </div>
      <details id="more-filters" class="more-filters">
        <summary id="more-filters-title">More filters</summary>
        <div class="more-filter-grid">
          ${moreFilterSelect('patch', 'Patch', state.patch, roundCounts(available, 'patch'))}
          ${moreFilterSelect('opp', 'Opponent', state.opp, roundCounts(available, 'opp'))}
          <fieldset id="window" class="window-picker"><legend>Round window</legend>
            <label for="window-all"><input id="window-all" type="radio" name="window" value="all" ${state.window === 'all' ? 'checked' : ''}> Whole 20 s</label>
            <label for="window-early"><input id="window-early" type="radio" name="window" value="early" ${state.window === 'early' ? 'checked' : ''}> First 10 s</label>
            <label for="window-late"><input id="window-late" type="radio" name="window" value="late" ${state.window === 'late' ? 'checked' : ''}> 10 to 20 s</label>
          </fieldset>
        </div>
      </details>` : ''}
    </section>
    <div id="lens-view">${view}</div>
    ${renderSheet(state, { ...viewContext, index: indexData })}
    ${renderMethod({ index: indexData })}`;
    for (const detail of root.querySelectorAll('details')) {
        detail.open = detailsState.get(detail.id) ?? (detail.id === 'more-filters' && Boolean(state.patch || state.opp || state.window !== 'all'));
    }
    if (focusId) {
        const target = focusId === 'map' && focusTag === 'FIGURE'
            ? root.querySelector('figure#map-panel')
            : document.getElementById(focusId) ?? (focusId.startsWith('finding-') ? document.getElementById('team') : null);
        target?.focus({ preventScroll: true });
    }
    window.scrollTo(scrollX, scrollY);
    const topAfter = controlsTop();
    if (topBefore !== undefined && topAfter !== undefined)
        window.scrollTo(scrollX, window.scrollY + topAfter - topBefore);
}
function saveChange(message, source) {
    history.replaceState(null, '', `${location.pathname}${location.search}${stateToHash(state)}`);
    announce(message);
    render(source);
}
/** A tap can change a map that is out of sight: on a phone it starts below the filters, and the card list stands below it. Bring it up then. */
function showView(withTeam = false) {
    const view = document.getElementById('lens-view');
    const controls = document.querySelector('.controls');
    if (!view || !controls)
        return;
    const map = view.querySelector('.map-sheet') ?? view;
    const { top } = map.getBoundingClientRect();
    if (top >= 0 && top < innerHeight * 0.9)
        return;
    // After a change of lens the team menu stays in sight, when the map still starts on the same screen.
    const room = top - controls.getBoundingClientRect().top;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const start = withTeam && room < innerHeight * 0.9 ? controls : view;
    start.scrollIntoView({ block: 'start', behavior });
}
function firstCardState(team, slug, current) {
    const card = pickCards(team.utility, {})[0];
    return {
        ...current,
        slug,
        map: card?.map ?? null,
        side: card?.side ?? null,
        agent: card?.agent ?? null,
        ability: card?.ability ?? null,
        patch: null,
        opp: null,
        window: 'all',
        cell: null,
        card: card ? 0 : null,
        more: false,
        manual: {},
    };
}
async function chooseTeam(slug, source, message) {
    state = { ...state, slug, map: null, side: null, agent: null, ability: null, patch: null, opp: null, cell: null, card: null, window: 'all', more: false, manual: {} };
    history.replaceState(null, '', `${location.pathname}${location.search}${stateToHash(state)}`);
    announce('Loading team scouting data…');
    const request = ++teamLoadCounter;
    try {
        const team = await fetchTeam(slug);
        if (request !== teamLoadCounter)
            return;
        currentTeam = team;
        state = firstCardState(team, slug, state);
        saveChange(message, source);
    }
    catch {
        if (request === teamLoadCounter)
            showLoadError();
    }
}
async function openFeatured(index, source) {
    const item = featured(indexData)[index];
    if (!item)
        return;
    const next = {
        ...state,
        slug: item.slug,
        lens: 'utility',
        map: item.map,
        side: item.side,
        agent: item.agent,
        ability: item.ability,
        patch: null,
        opp: null,
        window: 'all',
        cell: null,
        card: 0,
        more: false,
        manual: {},
    };
    const request = ++teamLoadCounter;
    try {
        const team = await fetchTeam(item.slug);
        if (request !== teamLoadCounter)
            return;
        currentTeam = team;
        state = ensureSelection(team, next);
        saveChange(`Opened ${item.team}: ${item.headline}`, source);
        showView();
    }
    catch {
        if (request === teamLoadCounter)
            showLoadError();
    }
}
function changeCardFilter(field, value, source) {
    const next = { ...state, [field]: value || null, card: 0, cell: null, manual: {} };
    if (field === 'map') {
        next.side = null;
        next.agent = null;
        next.ability = null;
    }
    else if (field === 'side') {
        next.agent = null;
        next.ability = null;
    }
    else if (field === 'agent') {
        next.ability = null;
    }
    const matches = pickCards(currentTeam.utility, {
        ...(next.map ? { map: next.map } : {}),
        ...(next.side ? { side: next.side } : {}),
        ...(next.agent ? { agent: next.agent } : {}),
        ...(next.ability ? { ability: next.ability } : {}),
    });
    state = { ...next, card: matches.length ? 0 : null };
    saveChange(`Showing ${matches.length} utility ${matches.length === 1 ? 'card' : 'cards'}.`, source);
}
// Safari gives no focus to a button that a mouse or a finger presses. The part that gets the focus next then shows a frame, as if a key
// had moved there. So after such a press the frames wait for the next key.
for (const sign of ['pointerdown', 'keydown']) {
    addEventListener(sign, () => document.documentElement.toggleAttribute('data-hand', sign === 'pointerdown'), true);
}
root.addEventListener('click', (event) => {
    const target = event.target;
    const button = target.closest('button');
    if (button) {
        if (button.id === 'reload') {
            location.reload();
            return;
        }
        if (button.id === 'print') {
            window.print();
            return;
        }
        if (button.dataset.i !== undefined) {
            void openFeatured(Number(button.dataset.i), button);
            return;
        }
        if (button.dataset.self) {
            void chooseTeam(button.dataset.self, button, `Showing ${button.textContent?.trim()}.`);
            return;
        }
        if (button.dataset.lens) {
            state = { ...state, lens: button.dataset.lens };
            saveChange(`Showing the ${title(state.lens)} lens.`, button);
            showView(true);
            return;
        }
        if (button.dataset.card !== undefined) {
            state = { ...state, card: Number(button.dataset.card), cell: null, manual: {} };
            saveChange('Selected a utility card.', button);
            showView();
            return;
        }
        if (button.id === 'clear-filters') {
            state = { ...state, patch: null, opp: null, window: 'all' };
            saveChange('Showing all rounds.', button);
            root.querySelector('#more-filters').open = true;
            document.getElementById('more-filters-title')?.focus({ preventScroll: true });
            return;
        }
        if (button.id === 'more') {
            state = { ...state, more: !state.more };
            saveChange(state.more ? 'Showing all utility cards.' : 'Showing the first 12 utility cards.', button);
            return;
        }
        if (button.dataset.cell) {
            state = { ...state, cell: button.dataset.cell };
            saveChange(`Evidence selected for ${button.textContent?.trim()}.`, button);
            return;
        }
    }
    const svg = target.closest('svg[data-map-interactive]');
    if (svg) {
        const cell = mapCellFromEvent(event, svg);
        state = { ...state, cell };
        saveChange(`Map cell ${cell} selected.`, root.querySelector('figure#map-panel') ?? undefined);
    }
});
root.addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'team') {
        const select = target;
        void chooseTeam(select.value, select, `Showing ${select.selectedOptions[0]?.textContent ?? 'team'} scouting data.`);
    }
    else if (target.id === 'map' || target.id === 'side' || target.id === 'agent' || target.id === 'ability') {
        changeCardFilter(target.id, target.value, target);
    }
    else if (target.id === 'patch' || target.id === 'opp') {
        state = { ...state, [target.id]: target.value || null };
        saveChange(`${target.id === 'patch' ? 'Patch' : 'Opponent'} filter updated.`, target);
    }
    else if (target.name === 'window') {
        state = { ...state, window: target.value };
        saveChange(`Round window set to ${target.value === 'all' ? 'Whole 20 s' : target.value === 'early' ? 'First 10 s' : '10 to 20 s'}.`, target);
    }
    else if (target.id === 'peers') {
        const checkbox = target;
        state = { ...state, peers: checkbox.checked };
        saveChange(checkbox.checked ? 'Other teams are shown on the map.' : 'Other teams are hidden from the map.', target);
    }
    else if (target.id === 'op-map') {
        const candidates = currentTeam.operator.filter((profile) => profile.map === target.value);
        const profile = candidates.find((candidate) => candidate.side === state.side) ??
            [...candidates].sort((a, b) => b.rounds - a.rounds)[0];
        if (profile) {
            state = { ...state, map: profile.map, side: profile.side, agent: null, ability: null, card: 0, cell: null, manual: {} };
            saveChange(`Showing ${title(profile.map)} ${title(profile.side)} Operator profiles.`, target);
        }
    }
    else if (target.id === 'op-side') {
        const profile = currentTeam.operator.find((candidate) => candidate.map === state.map && candidate.side === target.value);
        if (profile) {
            state = { ...state, map: profile.map, side: profile.side, agent: null, ability: null, card: 0, cell: null, manual: {} };
            saveChange(`Showing ${title(profile.map)} ${title(profile.side)} Operator profiles.`, target);
        }
    }
    else if (target.id === 'op-own' || target.id === 'op-against') {
        const checkbox = target;
        state = { ...state, [target.id === 'op-own' ? 'opOwn' : 'opAgainst']: checkbox.checked };
        saveChange(checkbox.checked ? 'Operator kill lines are shown.' : 'Operator kill lines are hidden.', target);
    }
    else if (/^rep[0-3]$/.test(target.id)) {
        const index = Number(target.id.slice(3));
        const manual = { ...state.manual };
        if (target.value)
            manual[index] = target.value;
        else
            delete manual[index];
        state = { ...state, manual };
        saveChange(`Repetition ${index + 1} set to ${target.value ? 'a fixed spot' : 'automatic planning'}.`, target);
    }
});
async function loadHashState() {
    const request = ++teamLoadCounter;
    const before = state;
    const fallback = initialState(indexData);
    const requested = stateFromHash(location.hash, fallback, indexData.teams.map((team) => team.slug));
    if (!requested.slug)
        requested.slug = indexData.teams[0]?.slug ?? null;
    if (!requested.slug) {
        if (request === teamLoadCounter)
            showLoadError();
        return;
    }
    try {
        const team = await fetchTeam(requested.slug);
        // A click made while the link loads is newer than the link.
        if (request !== teamLoadCounter || state !== before)
            return;
        currentTeam = team;
        state = ensureSelection(team, requested);
        render();
        announce('Scouting data loaded.');
    }
    catch {
        if (request === teamLoadCounter)
            showLoadError();
    }
}
window.addEventListener('hashchange', () => {
    if (!dataLoaded || location.hash === stateToHash(state))
        return;
    void loadHashState();
});
async function boot() {
    showLoading();
    try {
        indexData = await loadIndex(fetch);
        mapData = await loadMaps(fetch);
        dataLoaded = true;
        await loadHashState();
    }
    catch {
        showLoadError();
    }
}
void boot();
