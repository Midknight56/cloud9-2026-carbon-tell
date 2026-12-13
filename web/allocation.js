/** Distribute a fixed number of repetitions over an ordered list of approved cells. */
export function allocate(counts, choices, reps, manual) {
    const map = { ...counts };
    if (!Number.isInteger(reps) || reps < 1 || reps > 6)
        throw RangeError('Repetitions must be 1 to 6');
    if (choices.some((k) => !Number.isSafeInteger(map[k])) ||
        new Set(choices).size !== choices.length)
        throw RangeError('Invalid alternatives');
    const plan = Array.from({ length: reps }, (_, i) => manual[i] || '');
    for (const [slot, k] of Object.entries(manual)) {
        const i = Number(slot);
        if (!choices.includes(k) || !Number.isInteger(i) || i < 0 || i >= reps)
            throw RangeError('Invalid fixed choice');
        map[k]++;
    }
    let bound = Math.max(...Object.values(map));
    const left = plan.filter((k) => !k).length;
    if (choices.length) {
        while (choices.reduce((a, k) => a + Math.max(0, bound - map[k]), 0) < left)
            bound++;
        plan.forEach((v, i) => {
            if (!v) {
                const target = choices.reduce((a, b) => (map[a] <= map[b] ? a : b));
                map[target]++;
                plan[i] = target;
            }
        });
    }
    return { map, plan, choices, bound, max: Math.max(...Object.values(map)) };
}
