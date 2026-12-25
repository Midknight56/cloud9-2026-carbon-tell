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
    if (s === 'kay/o')
        return 'KAY/O';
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
/** Each menu follows the menus before it: map, side, agent, ability. So another agent on this map is one pick away. */
export function cardOptions(cards, selected) {
    const result = {};
    for (const [place, field] of selectionFields.entries()) {
        const before = selectionFields.slice(0, place);
        const choices = new Map();
        for (const card of cards) {
            if (before.some((other) => selected[other] !== undefined && card[other] !== selected[other]))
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
export function roundHalfEven(value) {
    const lower = Math.floor(value);
    const fraction = value - lower;
    if (fraction === 0.5)
        return lower % 2 === 0 ? lower : lower + 1;
    return Math.round(value);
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
    for (const [refIndex, nx1000, ny1000] of selectedCasts) {
        const cell = cellOf(nx1000, ny1000);
        const key = cellKey(cell);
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
        return 'No round matches these filters.';
    return `${card.team} most often (${roundHalfEven(100 * tally.share)}%) starts ${title(card.agent)}'s ${card.abilityName} at ${tally.callout ?? ''} on ${title(card.map)} ${card.side}: ${tally.leaderN} of ${tally.n} rounds, ${tally.series} series.`;
}
export function counterLine(card, tally, casts) {
    if (tally.n < 8 || !tally.leader)
        return 'Not enough rounds to call a habit.';
    const leaderKey = cellKey(tally.leader);
    const times = casts
        .filter(([, nx1000, ny1000]) => cellKey(cellOf(nx1000, ny1000)) === leaderKey)
        .map(([, , , ms]) => ms)
        .sort((a, b) => a - b);
    if (!times.length)
        return 'Not enough rounds to call a habit.';
    const middle = Math.floor(times.length / 2);
    const median = times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
    const seconds = (median / 1000).toFixed(1).replace(/\.0$/, '');
    return `Against ${card.team}: expect ${title(card.agent)}'s ${card.abilityName} from ${tally.callout ?? ''}, ${tally.leaderN} of ${tally.n} rounds. Median start: ${seconds} s after the barriers open.`;
}
export function peerLine(card) {
    if (card.peerN === 1 && card.peerShare !== null)
        return `Another team used this ability here once, from ${card.peerShare ? 'this spot too' : 'another spot'}.`;
    return card.peerShare === null
        ? 'No other team used this ability here.'
        : `Of ${card.peerN.toLocaleString('en-US')} casts by other teams, ${roundHalfEven(100 * card.peerShare)}% start here.`;
}
/** How many rounds the top spot keeps, at the lowest, when the grid lines move. A plain "it holds" would hide that 31 rounds can become 24. */
export function badgeText(card) {
    const left = `${Math.round(card.shiftFloor * card.n).toLocaleString('en-US')} of ${card.n.toLocaleString('en-US')} rounds when the grid lines move half a cell.`;
    return card.badge === 'solid' ? `Solid: still ${left}` : `Fragile: only ${left} Check the cells beside it too.`;
}
export function evidenceRows(card, key, filters = {}) {
    return filterCasts(card, filters)
        .filter(([, nx1000, ny1000]) => cellKey(cellOf(nx1000, ny1000)) === key)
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
/** Names for the used cells of a map. Two cells can share one callout: then each name says which of them it is, so a coach can tell the buttons apart. */
export function cellLabels(keys, names) {
    const groups = new Map();
    for (const key of keys) {
        const cell = key.split(',').map(Number);
        const name = labelFor(cell, names) ?? '';
        groups.set(name, [...(groups.get(name) ?? []), cell]);
    }
    const labels = {};
    for (const [name, cells] of groups) {
        // The map is drawn turned: a higher first number is higher on the screen, a higher second number is further right (cellRect).
        const [[ax], second] = cells.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
        const words = !second ? [name]
            : cells.length > 2 ? cells.map((_, i) => `${name} (${i + 1})`)
                : ax !== second[0] ? [`${name} (upper)`, `${name} (lower)`] : [`${name} (left)`, `${name} (right)`];
        cells.forEach((cell, i) => { labels[cellKey(cell)] = words[i]; });
    }
    return labels;
}
/** Says what the number behind a name means, when a map has one. */
export function labelNote(labels) {
    return Object.values(labels).some((name) => / \(\d+\)$/.test(name)) ? ' Cells that share a name carry a number, counted from the top.' : '';
}
export function varyChoices(card, names) {
    const counts = Object.fromEntries(card.cells.map(([x, y, n]) => [cellKey([x, y]), n]));
    const labels = Object.fromEntries(Object.keys(counts).map((key) => {
        const cell = key.split(',').map(Number);
        return [key, labelFor(cell, names) ?? ''];
    }));
    // A coach calls a spot by its name. So each name comes once, with its most used cell, and never the leading name.
    // A start at the spawn says little, so no plan sends a player there.
    const taken = new Set([labels[cellKey(card.leader)]]);
    const choices = Object.entries(counts)
        .filter(([, n]) => n >= 2)
        .map(([key, n]) => ({ key, n, cell: key.split(',').map(Number) }))
        .sort((a, b) => b.n - a.n || a.cell[1] - b.cell[1] || a.cell[0] - b.cell[0])
        .filter(({ key }) => !labels[key].endsWith(' Spawn') && !taken.has(labels[key]) && taken.add(labels[key]))
        .map(({ key }) => key);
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
/** The counts of the data report in plain words, in the order in which a reader asks for them. */
const reportWords = [
    ['target series', 'Series in the data'],
    ['excluded series: excluded session or known map issue', 'Series left out, because the recording restarted or the map data has a known fault'],
    ['excluded series: reversal needs review', 'Series left out, because the feed withdrew an event that it had sent'],
    ['processed series', 'Series used'],
    ['overtime', 'Overtime rounds left out'],
    ['roster or side', 'Rounds left out, because a player or a side was missing'],
    ['short opening', 'Rounds left out, because they ended within 20 seconds'],
    ['unconfirmed game', 'Rounds left out, because the game has no confirmed end'],
    ['accepted', 'Rounds used'],
];
/** A count of zero is not listed. A reason without words here keeps its own name, so nothing is hidden. */
export function reportLines(report) {
    const known = new Set(reportWords.map(([name]) => name));
    const rest = Object.entries(report).filter(([name]) => !known.has(name)).sort(([a], [b]) => a.localeCompare(b));
    return [...reportWords.map(([name, words]) => [words, report[name] ?? 0]), ...rest].filter(([, count]) => count > 0);
}
