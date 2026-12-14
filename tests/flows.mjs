import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
import { checkPractice, checkAccess } from './practice.mjs'
const require = createRequire(import.meta.url)

const historical = Boolean(process.env.STUDY_SOURCE)
const port = Number(process.env.TEST_PORT || 19721)
const url = 'http://127.0.0.1:' + port
const run = spawn(
  process.env.PYTHON_EXE || 'python',
  [
    'serve.py',
    '--port',
    String(port),
    ...(historical ? ['--source', process.env.STUDY_SOURCE] : []),
  ],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
)
const done = new Promise((resolve) => run.once('exit', resolve))
const errors = []
const folder = 'test-results/0.3.1'
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (data) => {
      if (data.toString().includes(url)) {
        clearTimeout(timer)
        resolve()
      }
    })
    run.on('exit', () => {
      clearTimeout(timer)
      reject(Error('Launch failed'))
    })
  })
  assert.equal((await fetch(url + '/serve.py')).status, 404)
  const response = await fetch(url + '/cases')
  assert.match(response.headers.get('cache-control'), /no-store/)
  const cases = await response.json()
  assert.equal(cases.kind, historical ? 'historical' : 'practice')
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (e) => errors.push(historical ? e.name : e.stack))
  page.on('request', (q) => {
    if (!q.url().startsWith(url + '/')) errors.push('remote dependency')
  })
  if (!historical) await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })
  await page.goto(url + '/?case=999999')
  await page.locator('#study').waitFor({ timeout: 8000 })
  const click = async (s) => page.locator(s).click({ timeout: 4000 })
  const select = async (s, v) => page.locator(s).selectOption(String(v), { timeout: 4000 })
  const label = async (s) => (await page.locator(s).innerText()).trim()
  const snap = async (name) => {
    if (!historical) await page.screenshot({ path: folder + '/' + name + '.png', fullPage: true })
  }
  const fit = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      true,
      'Viewport overflow',
    )
  assert.equal(await page.locator('#study').inputValue(), '0')
  assert.equal(await page.locator('#study option').count(), cases.cards.length)
  await fit()
  const checkGeometry = async () => {
    const error = await page.locator('.screen-only .chart').evaluate((chart) => {
      const xy = (node, axis) => {
        const r = node.getBoundingClientRect()
        return axis === 'x' ? r.x + r.width / 2 : r.y + r.height / 2
      }
      const columns = chart.querySelectorAll('.axis.x span'),
        rows = chart.querySelectorAll('.axis.y span')
      const cells = chart.querySelectorAll('.sq')
      if (cells.length !== 144 || rows.length !== 12 || columns.length !== 12) return Infinity
      return Math.max(
        ...Array.from(cells, (cell, i) =>
          Math.max(
            Math.abs(xy(columns[i % 12], 'x') - xy(cell, 'x')),
            Math.abs(xy(rows[Math.floor(i / 12)], 'y') - xy(cell, 'y')),
          ),
        ),
      )
    })
    assert.ok(error < 1, 'Cell labels drift from centers by ' + error + ' pixels')
  }
  await checkGeometry()
  await snap('desktop')
  if (!historical) {
    const checks = await page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return results.violations.map((item) => ({
        rule: item.id,
        hits: item.nodes.length,
        selector: item.nodes[0].target,
        why: item.nodes[0].failureSummary?.slice(0, 175),
      }))
    })
    await fs.writeFile(folder + '/accessibility.json', JSON.stringify(checks, null, 2))
    assert.deepEqual(checks, [], 'Review accessibility.json')
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
  await fit()
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
  for (let i = 0; i < cases.cards.length; i++) {
    await select('#study', i)
    assert.equal(await page.locator('#study').inputValue(), String(i))
    assert.ok(!(await label('main')).match(/undefined|NaN|\[object Object\]/))
    const roster = cases.cards[i].rosterNumber
    const rosterLabel = roster ? 'Roster ' + roster : 'Study ' + (i+1) + ' · roster unnumbered'
    assert.ok((await label('.title p')).includes(rosterLabel))
    if (!historical) {
      assert.ok(roster)
      assert.doesNotMatch(await label('body'), /historical grid|historical coaching/i)
    }
    await fit()
  }
  if (!historical) {
    await select('#study', cases.cards.findIndex((c) => c.map === 'Quarry'))
    assert.equal(await page.locator('#opponent, #field, #count, .note').count(), 0)
    assert.match(await label('#plan'), /Observation card/)
    const stable = cases.cards.findIndex((c) => c.map === 'Orchard')
    await select('#study', stable)
    assert.match(await label('.notes'), /Robust excess/i)
    const fixed = await page.locator('#rep0 option').nth(1).getAttribute('value')
    await select('#rep0', fixed)
    page.once('dialog', (d) => d.dismiss())
    await click('#reset')
    assert.equal(await page.locator('#study').inputValue(), String(stable))
    assert.equal(await page.locator('#rep0').inputValue(), fixed)
    page.once('dialog', (d) => d.accept())
    await click('#reset')
    assert.equal(await page.locator('#study').inputValue(), '0')
    assert.equal(await page.locator('#rep0').inputValue(), '')
  }
  await click('#reset')
  await click('#field')
  await checkGeometry()
  await click('#shift')
  assert.equal(await page.locator('.shifts tbody tr').count(), 9)
  await snap('boundary')
  await click('#opponent')
  await checkGeometry()
  await click('.notes details summary')
  assert.ok((await label('.notes details p')).includes(cases.cards[0].opponent.team))
  await click('#showPlan')
  assert.equal(await page.locator('.note').count(), 4)
  const chosen = await page.locator('#rep0 option').nth(1).getAttribute('value')
  await select('#rep0', chosen)
  assert.equal(await label('.note:first-child b'), chosen)
  page.once('dialog', (dlg) => dlg.dismiss())
  await click('#c' + chosen)
  assert.ok(await page.locator('#c' + chosen).isChecked())
  page.once('dialog', (dlg) => dlg.accept())
  await click('#c' + chosen)
  assert.equal(await page.locator('#rep0').inputValue(), '')
  await select('#count', 6)
  assert.equal(await page.locator('.note').count(), 6)
  const last = await page.locator('#rep5 option').nth(1).getAttribute('value')
  await select('#rep5', last)
  page.once('dialog', (d) => d.dismiss())
  await select('#count', 2)
  assert.equal(await page.locator('#count').inputValue(), '6')
  assert.equal(await page.locator('#rep5').inputValue(), last)
  page.once('dialog', (d) => d.accept())
  await select('#count', 2)
  assert.equal(await page.locator('.note').count(), 2)
  await select('#count', 6)
  assert.equal(await page.locator('#rep5').inputValue(), '')
  await select('#count', 1)
  assert.match(await label('#showPlan'), /Plan 1 rep /i)
  assert.match(await label('#plan'), /1 rep across 1 starting cell\./i)
  await click('#clear')
  assert.equal(await page.locator('.notes details[open]').count(), 1)
  assert.equal(await page.locator('.shifts tbody tr').count(), 9)
  await click('.notes details summary')
  await snap('plan')
  await page.emulateMedia({ media: 'print' })
  assert.equal(await label('.home-print .caption b'), cases.cards[0].team)
  assert.equal(await label('.home-print .lead b'), String(cases.cards[0].checks[0].own))
  assert.equal(await page.locator('.grid.opponent:visible').count(), 0)
  if (!historical)
    await page.pdf({ path: folder + '/handout.pdf', format: 'A4', printBackground: false })
  await page.emulateMedia({ media: 'screen' })
  await click('#reset')
  for (const [width, height] of [
    [980, 780],
    [720, 910],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await fit()
    await checkGeometry()
    if (width === 390) await snap('mobile')
  }
  await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.activeElement !== document.body))
  await select('#study', 1)
  await page.reload()
  await page.waitForFunction(() => document.querySelector('#study')?.value === '1', undefined, {
    timeout: 6000,
  })
  await page.route('**/cases', (route) => route.fulfill({ status: 503, body: 'test' }))
  await page.reload()
  await page.locator('#retry').waitFor({ timeout: 5000 })
  await page.unroute('**/cases')
  await click('#retry')
  await page.locator('#study').waitFor({ timeout: 5000 })
  if (historical) {
    await page.route('**/status', (r) => r.abort('failed'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.getByText('Offline.', { exact: false }).waitFor({ timeout: 8000 })
    assert.equal(await page.locator('#study').count(), 0)
  } else {
      await page.goto(url)
      await page.locator('#study').waitFor({ timeout: 5000 })
      assert.ok(await page.locator('#print').isEnabled())
      // Fail one redraw after validation, with a printable study already on screen.
      await page.locator('#app').evaluate((root) => {
        Object.defineProperty(root, 'innerHTML', {
          configurable: true,
          set() {
            delete this.innerHTML
            throw new Error('Simulated render failure')
          },
        })
      })
      await select('#study', 1)
      await page.locator('#retry').waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#study, #print, #plan, .home-print').count(), 0)
      const missing = structuredClone(cases)
      delete missing.cards[1].checks
      const incomplete = structuredClone(cases)
      incomplete.cards[1].checks[8].cell = null
      const corrupt = [
        c => { c.dates.reverse() },
        c => { c.dates[1] = '2026-09-31' },
        c => { c.opponent.dates.reverse() },
        c => { c.opponent.dates[0] = '2026-02-29' },
        // Totals still fit their source cells. Each strip must also fit
        // inside its two diagonals, for both the home and field ledgers.
        c => { c.checks[1].own++; c.checks[2].own-- },
        c => { c.checks[3].own++; c.checks[4].own-- },
        c => { c.checks[1].other--; c.checks[2].other++ },
        c => { c.checks[3].other--; c.checks[4].other++ },
        // A spare E5 start raises diagonal capacity but adds no corner.
        c => { c.data[3][2]--; c.data.push([4,4,1]); c.checks[6].own++ },
        c => { c.peers[0][2]--; c.peers.push([4,4,1]); c.checks[6].other++ },
        // Both side neighbors would need the same added diagonal start.
        c => {
          c.data[3][2] -= 2
          c.data.push([4,4,1], [3,3,1])
          for (const i of [1,4,6]) c.checks[i].own++
        },
        c => {
          c.peers[0][2] -= 2
          c.peers.push([4,4,1], [3,3,1])
          for (const i of [1,4,6]) c.checks[i].other++
        },
        // Horizontal, vertical and diagonal groups draw from overlapping source cells.
        c => { c.checks[1].own = 9 },
        c => { c.checks[1].other = 9 },
        c => { c.checks[3].own++ },
        c => { c.checks[8].other++ },
        c => { c.opponent.n--; c.opponent.data[0][2]-- },
        c => { c.peerTeams = 52 },
        c => { c.rosterNumber = 0 },
        c => { c.rosterNumber = 1.5 },
        c => { c.checks[0].own-- },
        c => { c.checks[0].other++ },
        c => { c.leader = c.data.find(row => row[2] < c.checks[0].own).slice(0,2) },
        c => { c.checks[8].cell = c.checks[5].cell },
        c => { c.checks[4].shift[0] = 0.5 },
        c => { c.checks[7].sign = c.checks[7].sign === 0 ? -1 : 0 },
        c => { c.lost = !c.lost },
        c => { c.sensitive = !c.sensitive },
        c => { c.robust = !c.robust },
        c => { c.opponent.data[0][2]++ },
        c => { c.excluded.fake = 8 },
        (_, stable) => { stable.series = 2 },
        (_, stable) => { stable.peerTeams = 2 },
        (_, stable) => { stable.peerRecorded += 20; stable.peerExcluded.extra = 20 },
      ].map(change => {
        const broken = structuredClone(cases)
        change(broken.cards[0], broken.cards.find(c => c.map === 'Orchard'))
        return broken
      })
      for (const data of [missing, incomplete, ...corrupt, { ...cases, kind: 'unknown' }]) {
        await page.route('**/cases', (r) => r.fulfill({ json: data }))
        await page.goto(url) // Start at the intact first card.
        await page.locator('#retry').waitFor({ timeout: 5000 })
        assert.equal(await page.locator('#study, #print, #plan, .home-print').count(), 0)
        await page.unroute('**/cases')
      }
      await click('#retry')
      await page.locator('#study').waitFor({ timeout: 5000 })
    // Keep the team, map, patch and entire evidence grid identical. Only
    // the two lineup ordinals distinguish these entries on screen and in print.
    const first = cases.cards[0]
    const second = { ...first, rosterNumber: 2 }
    const legacy = { ...first }
    delete legacy.rosterNumber
    await page.route('**/cases', r => r.fulfill({ json: { ...cases, cards: [first, second, legacy] } }))
    await page.goto(url)
    await page.locator('#study').waitFor({ timeout: 5000 })
    const options = await page.locator('#study option').allTextContents()
    assert.match(options[0], /^Roster 1 /)
    assert.equal(options[1], options[0].replace('Roster 1', 'Roster 2'))
    assert.match(options[2], /^Study 3 · roster unnumbered/)
    await select('#study', 1)
    assert.match(await label('.title p'), /Roster 2/)
    assert.match(await page.locator('.setup-detail').textContent(), /^Roster 2/)
    await page.emulateMedia({ media: 'print' })
    assert.ok(await page.locator('.title p').isVisible())
    assert.match(await label('.title p'), /Roster 2/)
    await page.pdf({ path: folder + '/roster-two.pdf', format: 'A4', printBackground: false })
    await page.emulateMedia({ media: 'screen' })
    await select('#study', 2)
    assert.match(await label('.title p'), /Study 3 · roster unnumbered/)
    await page.unroute('**/cases')
    const single = structuredClone(cases.cards[0])
    single.data = [[...single.leader, single.n]]
    Object.assign(single, {
      peers: [],
      peerN: 0,
      peerExcluded: {},
      peerRecorded: 0,
      peerSeries: 0,
      peerTeams: 0,
      sensitive: null,
      lost: true,
      robust: false,
      alternatives: 0,
      opponent: { team: '', data: [], n: 0, dates: [], excluded: {} },
    })
    single.checks = single.checks.map((row, i) => ({
      ...row,
      sign: null,
      other: 0,
      own: [0, 1, 3, 5].includes(i) ? single.n : 0,
      first: [0, 1, 3, 5].includes(i),
    }))
    await page.route('**/cases', (r) => r.fulfill({ json: { ...cases, cards: [single] } }))
    await page.goto(url)
    await page.locator('#study').waitFor()
    assert.equal(await page.locator('#opponent, #field').count(), 0)
    assert.match(await label('.notes'), /No peer comparison/i)
    assert.match(await label('.notes'), /Another area takes the lead/)
    assert.equal(await page.locator('.note').count(), 0)
    assert.match(await label('#plan'), /No alternative has two/)
    assert.equal(await page.locator('#count, #clear, [data-cell]').count(), 0)
    await click('#showPlan')
    assert.equal(await page.locator('#print:focus').count(), 1)
    await page.emulateMedia({ media: 'print' })
    assert.match(await label('#plan'), /Observation card/i)
    assert.doesNotMatch(await label('#plan'), /0\/0|NaN|undefined/)
    await page.emulateMedia({ media: 'screen' })
    // Move the single observation to A1. The last diagonal crosses both edges.
    single.checks = single.checks.map((c) => ({
      ...c, own: Number(c.first), cell: c.cell.map((value, axis) => value - single.leader[axis]),
    }))
    single.leader = [0, 0]
    single.data = [[0, 0, 1]]
    Object.assign(single, { n: 1, eligible: 1, series: 1, recorded: 1, excluded: {}, lost: true })
    await page.reload()
    await page.locator('#study').waitFor()
    assert.match(await label('.notes'), /single start cannot establish a pattern/)
    assert.match(await label('.notes'), /1 usable origin\b/i)
    assert.doesNotMatch(await label('.notes'), /1 usable origins|1 rounds\b/i)
    assert.equal(await page.locator('#count, #clear, [data-cell],.note').count(), 0)
    await click('#shift')
    await click('#check8')
    const clipped = await page.locator('.boundary').evaluate(edge => {
      const grid = edge.offsetParent.getBoundingClientRect()
      const rect = edge.getBoundingClientRect()
      return Math.max(Math.abs(rect.left-grid.left), Math.abs(rect.bottom-grid.bottom),
        Math.abs(rect.width-grid.width/24), Math.abs(rect.height-grid.height/24))
    })
    assert.ok(clipped < 1.1)
    await page.unroute('**/cases')
  }
  if (!historical) {
    await checkPractice({ page, cases, url, folder, browser })
    await checkAccess({ page, cases, url })
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    cases.kind,
    cases.cards.length,
    'case paths, 5 layouts, 200% desktop text, controls, retry and private file checks',
  )
} finally {
  if (browser) await browser.close()
  run.kill()
  await done
}
