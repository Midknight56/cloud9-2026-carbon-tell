import assert from 'node:assert/strict'
import { allocate } from '../web/allocation.js'

let checks = 0
// The optimizer works after eligibility screening. Inputs 0 and 1
// exercise the arithmetic independent of the UI's 2-round rule.
for (let a = 0; a < 8; a++)
  for (let b = 0; b < 8; b++)
    for (let c = 0; c < 8; c++) {
      for (let mask = 1; mask <= 7; mask++)
        for (let n = 1; n <= 6; n++) {
          const choices = ['A', 'B', 'C'].filter((_, i) => mask & (1 << i))
          let best = Infinity
          let flat = Infinity
          for (let x = 0; x <= n; x++)
            for (let y = 0; y <= n - x; y++) {
              const z = n - x - y
              if ((x && !(mask & 1)) || (y && !(mask & 2)) || (z && !(mask & 4))) continue
              best = Math.min(best, Math.max(a + x, b + y, c + z))
              flat = Math.min(flat, (a + x) ** 2 + (b + y) ** 2 + (c + z) ** 2)
            }
          const result = allocate({ A: a, B: b, C: c }, choices, n, {})
          assert.equal(result.max, best)
          assert.equal(result.bound, best)
          // The flattest history of all plans: no other plan leaves the spots used more evenly.
          assert.equal(Object.values(result.map).reduce((sum, k) => sum + k * k, 0), flat)
          assert.equal(result.plan.length, n)
          assert.ok(result.plan.every((k) => choices.includes(k)))
          checks++
        }
    }
assert.equal(checks, 21504)
const counts = { A: 8, B: 2, C: 2 }
assert.deepEqual(allocate(counts, ['B', 'C'], 4, {}).map, { A: 8, B: 4, C: 4 })
assert.deepEqual(allocate(counts, ['B', 'C'], 4, { 3: 'B' }).plan, ['C', 'B', 'C', 'B'])
assert.throws(() => allocate(counts, ['B', 'C'], 4, { 1: 'A' }), RangeError)
assert.deepEqual(counts, { A: 8, B: 2, C: 2 })
console.log('Verified', checks, 'allocations plus fixed, excluded and unchanged history checks')
