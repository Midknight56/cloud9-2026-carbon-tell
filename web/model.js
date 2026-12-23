const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
async function loadJson(fetchFn, url) {
    const response = await fetchFn(url);
    if (!response.ok)
        throw Error('Could not load ' + url);
    return response.json();
}
export async function loadIndex(fetchFn) {
    const data = await loadJson(fetchFn, 'public-data/index.json');
    if (!isRecord(data) || !Array.isArray(data.teams) || !Array.isArray(data.maps))
        throw Error('Unexpected data shape');
    return data;
}
export async function loadMaps(fetchFn) {
    const data = await loadJson(fetchFn, 'public-data/maps.json');
    if (!isRecord(data))
        throw Error('Unexpected data shape');
    return data;
}
export async function loadTeam(fetchFn, slug) {
    if (!/^[a-z0-9-]+$/.test(slug))
        throw Error('Invalid team slug');
    const data = await loadJson(fetchFn, 'public-data/teams/' + slug + '.json');
    if (!isRecord(data) || !Array.isArray(data.utility) || !Array.isArray(data.operator))
        throw Error('Unexpected data shape');
    return data;
}
export function title(s) {
    return s.toLowerCase().replace(/(^|[-\s/])([a-z])/g, (_, separator, letter) => (separator === '-' ? ' ' : separator) + letter.toUpperCase());
}
export function teamOptions(index) {
    return index.teams.map((team) => ({
        slug: team.slug,
        label: team.name + (team.circuit === 'GC' && !/\bGC$/.test(team.name) ? ' (GC)' : ''),
        group: team.isCloud9
            ? 'Our teams'
            : team.facedCloud9
                ? 'Teams that faced Cloud9'
                : 'Other teams',
    }));
}
const selectionFields = ['map', 'side', 'agent', 'ability'];
function optionLabel(card, field) {
    return field === 'ability' ? card.abilityName : title(card[field]);
}
export function cardOptions(cards, selected) {
    const result = {};
    for (const field of selectionFields) {
        const choices = new Map();
        for (const card of cards) {
            if (selectionFields.some((other) => other !== field && selected[other] !== undefined && card[other] !== selected[other]))
                continue;
            const value = card[field];
            const existing = choices.get(value);
            if (existing)
                existing.cards++;
            else
                choices.set(value, { value, label: optionLabel(card, field), cards: 1 });
        }
        result[field] = [...choices.values()].sort((a, b) => b.cards - a.cards || a.label.localeCompare(b.label));
    }
    return result;
}
export function pickCards(cards, selected) {
    return cards
        .filter((card) => selectionFields.every((field) => selected[field] === undefined || card[field] === selected[field]))
        .sort((a, b) => b.n - a.n ||
        b.share - a.share ||
        a.team.localeCompare(b.team) ||
        a.map.localeCompare(b.map) ||
        a.agent.localeCompare(b.agent) ||
        a.ability.localeCompare(b.ability));
}
export function cellOf(nx1000, ny1000) {
    return [Math.min(11, Math.floor((12 * nx1000) / 1000)), Math.min(11, Math.floor((12 * ny1000) / 1000))];
}
function cellKey(cell) {
    return cell[0] + ',' + cell[1];
}
function labelFor(cell, names) {
    return names[cell[1] * 12 + cell[0]] ?? null;
}
function roundHalfEven(value) {
    const lower = Math.floor(value);
    const fraction = value - lower;
    if (fraction === 0.5)
        return lower % 2 === 0 ? lower : lower + 1;
    return Math.round(value);
}
const castCellCache = new WeakMap();
// Cast positions are published rounded, card.cells are counted from exact ones.
// A cast on a cell border goes to the side that makes the published counts add up.
function castCells(card) {
    const cached = castCellCache.get(card);
    if (cached)
        return cached;
    const room = new Map(card.cells.map(([x, y, n]) => [cellKey([x, y]), n]));
    const held = new Map();
    const result = new Map();
    const place = (cast, tried) => {
        const [, nx, ny] = cast;
        const near = [[0, 0], [-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]].map(([dx, dy]) => cellKey(cellOf(Math.max(0, nx + dx), Math.max(0, ny + dy))));
        for (const key of new Set(near)) {
            if (tried.has(key) || !room.has(key))
                continue;
            tried.add(key);
            const others = held.get(key) ?? [];
            held.set(key, others);
            let slot = others.length < room.get(key) ? others.length : -1;
            if (slot < 0)
                slot = others.findIndex((other) => place(other, tried));
            if (slot < 0)
                continue;
            others[slot] = cast;
            result.set(cast, key);
            return true;
        }
        return false;
    };
    for (const cast of card.casts) {
        if (!place(cast, new Set()))
            result.set(cast, cellKey(cellOf(cast[1], cast[2])));
    }
    castCellCache.set(card, result);
    return result;
}
export function filterCasts(card, filters) {
    return card.casts.filter(([refIndex, , , ms]) => {
        if (filters.fromMs !== undefined && ms < filters.fromMs)
            return false;
        if (filters.toMs !== undefined && ms >= filters.toMs)
            return false;
        const ref = card.refs[refIndex];
        if (filters.opp !== undefined && ref?.[4] !== filters.opp)
            return false;
        if (filters.patch !== undefined && ref?.[5] !== filters.patch)
            return false;
        return true;
    });
}
export function tallyCasts(card, filters = {}, names = []) {
    const selectedCasts = filterCasts(card, filters);
    const cells = {};
    const series = new Set();
    const rounds = new Set();
    const cellsByCast = castCells(card);
    for (const cast of selectedCasts) {
        const [refIndex] = cast;
        const key = cellsByCast.get(cast);
        cells[key] = (cells[key] ?? 0) + 1;
        rounds.add(refIndex);
        const ref = card.refs[refIndex];
        if (ref)
            series.add(ref[0]);
    }
    const isFiltered = filters.patch !== undefined ||
        filters.opp !== undefined ||
        filters.fromMs !== undefined ||
        filters.toMs !== undefined;
    const publishedTotal = card.cells.reduce((total, [, , n]) => total + n, 0);
    const tallyCells = !isFiltered && publishedTotal === selectedCasts.length
        ? Object.fromEntries(card.cells.map(([x, y, n]) => [cellKey([x, y]), n]))
        : cells;
    const orderedCells = Object.entries(tallyCells)
        .map(([key, n]) => ({ cell: key.split(',').map(Number), n }))
        .sort((a, b) => b.n - a.n || a.cell[1] - b.cell[1] || a.cell[0] - b.cell[0]);
    const leader = orderedCells[0]?.cell ?? null;
    const leaderN = orderedCells[0]?.n ?? 0;
    const share = selectedCasts.length ? leaderN / selectedCasts.length : 0;
    return {
        n: selectedCasts.length,
        series: series.size,
        rounds: rounds.size,
        cells: tallyCells,
        leader,
        leaderN,
        share,
        callout: leader ? labelFor(leader, names) : null,
        alternatives: orderedCells
            .filter(({ cell, n }) => n >= 2 && cellKey(cell) !== (leader && cellKey(leader)))
            .slice(0, 2)
            .map(({ cell, n }) => ({ cell, callout: labelFor(cell, names) ?? '', n })),
    };
}
export function headline(card, tally) {
    if (!tally.n)
        return 'No usable casts for this filter.';
    return `${card.team} most often (${roundHalfEven(100 * tally.share)}%) starts ${title(card.agent)}'s ${card.abilityName} at ${tally.callout ?? ''} on ${title(card.map)} ${card.side}: ${tally.leaderN} of ${tally.n} rounds, ${tally.series} series.`;
}
export function counterLine(card, tally, casts) {
    if (tally.n < 8 || !tally.leader)
        return 'Not enough rounds to call a habit.';
    const leaderKey = cellKey(tally.leader);
    const times = casts
        .filter((cast) => castCells(card).get(cast) === leaderKey)
        .map(([, , , ms]) => ms)
        .sort((a, b) => a - b);
    if (!times.length)
        return 'Not enough rounds to call a habit.';
    const middle = Math.floor(times.length / 2);
    const median = times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
    const seconds = (median / 1000).toFixed(1).replace(/\.0$/, '');
    return `Against ${card.team}: expect ${title(card.agent)}'s ${card.abilityName} from ${tally.callout ?? ''}, ${tally.leaderN} of ${tally.n} rounds. Median start: ${seconds} s into the round.`;
}
export function peerLine(card) {
    return card.peerShare === null
        ? 'No other team used this ability here.'
        : `Other teams use this spot in ${roundHalfEven(100 * card.peerShare)}% of ${card.peerN} casts.`;
}
export function badgeText(card) {
    return card.badge === 'solid'
        ? 'Solid: the lead holds when the grid edge moves half a cell.'
        : 'Fragile: the spot sits on a cell border. Check the neighbour cells.';
}
export function evidenceRows(card, key) {
    return card.casts
        .filter((cast) => castCells(card).get(cast) === key)
        .flatMap(([refIndex, , , ms]) => {
        const ref = card.refs[refIndex];
        return ref
            ? [{ sid: ref[0], number: ref[1], round: ref[2], date: ref[3], opp: ref[4], patch: ref[5], ms }]
            : [];
    })
        .sort((a, b) => a.date.localeCompare(b.date) ||
        a.sid.localeCompare(b.sid) ||
        a.number - b.number ||
        a.round - b.round);
}
export function varyChoices(card, names) {
    const counts = Object.fromEntries(card.cells.map(([x, y, n]) => [cellKey([x, y]), n]));
    const leader = cellKey(card.leader);
    const choices = Object.entries(counts)
        .filter(([key, n]) => key !== leader && n >= 2)
        .map(([key, n]) => ({ key, n, cell: key.split(',').map(Number) }))
        .sort((a, b) => b.n - a.n || a.cell[1] - b.cell[1] || a.cell[0] - b.cell[0])
        .slice(0, 3)
        .map(({ key }) => key);
    const labels = Object.fromEntries(Object.keys(counts).map((key) => {
        const cell = key.split(',').map(Number);
        return [key, labelFor(cell, names) ?? ''];
    }));
    return { counts, choices, labels };
}
export function operatorFor(team, selected) {
    return team.operator.find((profile) => profile.map === selected.map && profile.side === selected.side);
}
export function operatorTimingBars(profile) {
    return [
        { label: '0 to 20 s', n: profile.timing[0] },
        { label: '20 to 40 s', n: profile.timing[1] },
        { label: 'Later', n: profile.timing[2] },
    ];
}
export function operatorLine(profile) {
    return profile.headline;
}
export function featured(index) {
    return index.featured ?? [];
}
export function toHash(state) {
    const entries = ['team', 'lens', 'map', 'side', 'agent', 'ability', 'cell']
        .filter((key) => state[key] !== undefined)
        .map((key) => `${key}=${encodeURIComponent(state[key])}`);
    return '#' + entries.join('&');
}
export function fromHash(text) {
    const params = new URLSearchParams(text.startsWith('#') ? text.slice(1) : text);
    const state = {};
    for (const key of ['team', 'map', 'side', 'agent', 'ability', 'cell']) {
        const value = params.get(key);
        if (value !== null)
            state[key] = value;
    }
    const lens = params.get('lens');
    if (lens === 'utility' || lens === 'operator')
        state.lens = lens;
    return state;
}
