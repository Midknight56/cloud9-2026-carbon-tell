// Browser flow on the real public data. Silent: headless, muted. Run: node tests/flows.mjs
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

// Safari on a Mac gives a list no inner space and lets it be 18 pixels high. Only a set height counts there. This puts that rule on the page.
function likeSafariOnMac() {
  const rule = new CSSStyleSheet()
  rule.replaceSync('select { min-height: 18px !important; padding: 0 !important; line-height: normal !important }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, rule]
}
function listHeights() {
  return [...document.querySelectorAll('select')].filter((list) => list.checkVisibility()).map((list) => `${list.id || 'list'} ${Math.round(list.getBoundingClientRect().height)}`)
}
/** Runs in the page. Lists the main numbers ("25 of 48") that a line break parts in two. */
function tornNumbers(selector) {
  const torn = []
  for (const box of document.querySelectorAll(selector)) {
    if (!box.checkVisibility()) continue
    const letters = []
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let text = walk.nextNode(); text; text = walk.nextNode()) for (let i = 0; i < text.data.length; i += 1) letters.push([text, i])
    const line = letters.map(([text, i]) => text.data[i]).join('')
    const top = ([text, i]) => {
      const range = document.createRange()
      range.setStart(text, i)
      range.setEnd(text, i + 1)
      return range.getBoundingClientRect().top
    }
    for (const found of line.matchAll(/\d[\d,]*%? of \d[\d,]*/gu)) {
      if (Math.abs(top(letters[found.index]) - top(letters[found.index + found[0].length - 1])) > 9) torn.push(found[0].trim())
    }
  }
  return torn
}

/** Runs in the page. Opens every fold, then lists the words and dates that a narrow column cuts in two. */
function cutWords() {
  for (const fold of document.querySelectorAll('details')) fold.open = true
  const cut = new Set()
  const walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT)
  for (let text = walk.nextNode(); text; text = walk.nextNode()) {
    if (text.parentElement.closest('select, svg') || !text.parentElement.checkVisibility()) continue
    for (const word of text.data.matchAll(/\d{4}-\d\d-\d\d|[^\s/-]{2,}/gu)) {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      const tops = [...range.getClientRects()].map((box) => box.top)
      if (Math.max(...tops) - Math.min(...tops) > 5) cut.add(word[0])
    }
  }
  return [...cut]
}

/** The height of the paper inside the 14 mm margins, and of the tallest of all sheets the tool can print on it. */
async function tallestSheet(page, width, height) {
  const px = (mm) => Math.floor((mm - 28) * 96 / 25.4)
  const before = page.viewportSize()
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: px(width), height: 1000 })
  const tallest = await page.evaluate(async () => {
    const [{ renderSheet }, { initialState }] = await Promise.all([import('/view-sheet.js'), import('/state.js')])
    const read = async (file) => (await fetch(`/public-data/${file}`)).json()
    const [index, maps] = await Promise.all([read('index.json'), read('maps.json')])
    const sheet = document.querySelector('#sheet')
    const kept = sheet.innerHTML
    const result = { sheets: 0, height: 0, name: '' }
    const measure = (state, context, name) => {
      // The map always takes the same space, so an empty picture stands in for it
      sheet.innerHTML = renderSheet(state, context).replace(/<svg [\s\S]*?<\/svg>/, '<svg viewBox="0 0 520 520"></svg>').replace(/^<section[^>]*>|<\/section>$/g, '')
      const { height } = sheet.getBoundingClientRect()
      result.sheets++
      if (height > result.height) Object.assign(result, { height, name })
    }
    for (const entry of index.teams) {
      const team = await read(`teams/${entry.file ?? `${entry.slug}.json`}`)
      const context = { index, maps, team, pickedCards: team.utility, isCloud9: Boolean(entry.isCloud9) }
      const state = initialState(index, entry.slug)
      team.utility.forEach((card, number) => measure({ ...state, card: number }, context, `${entry.name} ${card.agent} ${card.ability} ${card.map} ${card.side}`))
      for (const profile of team.operator) measure({ ...state, lens: 'operator', map: profile.map, side: profile.side }, context, `${entry.name} Operator ${profile.map} ${profile.side}`)
    }
    sheet.innerHTML = kept
    return result
  })
  await page.setViewportSize(before)
  await page.emulateMedia({ media: null })
  return { ...tallest, paper: px(height) }
}

/** A sheet must print on one page, on A4 and on Letter paper, with no blank page after it. */
async function onePage(page, what) {
  await page.emulateMedia({ media: null })
  for (const format of ['A4', 'Letter']) {
    const file = (await page.pdf({ format })).toString('latin1')
    assert.equal(file.match(/\/Type\s*\/Page\b/g)?.length, 1, `${what}: number of pages on ${format} paper`)
  }
}

const require = createRequire(import.meta.url)
const axeSource = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8')
const port = Number(process.env.TEST_PORT || 19741)
const url = `http://127.0.0.1:${port}`
const folder = 'test-results/0.5.0'
const banned = /invented|practice data|sample|demo data/i
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
// The server writes one log line per call. Read them, or the pipe fills up and the server stops.
run.stderr.resume()
const errors = []
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (d) => { if (String(d).includes(url)) { clearTimeout(timer); resolve() } })
    run.on('exit', () => { clearTimeout(timer); reject(Error('Launch failed')) })
  })
  assert.equal((await fetch(url + '/serve.py')).status, 404)
  assert.equal((await fetch(url + '/analysis/reader.py')).status, 404)
  const index = await fetch(url + '/public-data/index.json')
  assert.equal(index.status, 200)
  assert.match(index.headers.get('cache-control'), /no-store/)
  // The page links to the data notice. The server gives it as plain text, so the browser shows it and saves no file.
  const notice = await fetch(url + '/public-data/DATA-NOTICE.md')
  assert.equal(notice.status, 200, 'the data notice opens')
  assert.equal(notice.headers.get('content-type'), 'text/plain; charset=utf-8')

  browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  // Happy path 1: the default screen is a real finding on a real map
  await page.goto(url)
  await page.waitForSelector('#lead h1.finding')
  assert.match(await page.textContent('h1.finding'), /^.+ most often \(\d+%\) starts .+ at .+ on .+: \d+ of \d+ rounds, \d+ series\.$/)
  await page.waitForSelector('figure#map-panel svg')
  assert.ok(await page.locator('figure#map-panel svg circle').count() >= 1)
  const names = await page.locator('[id]').evaluateAll((parts) => parts.map((part) => part.id))
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), [], 'no name is used for two parts of the page')
  // Safari's engine draws a menu by the colour scheme of the page. Without this one it put our light text on a white box.
  assert.deepEqual(await page.locator('select').evaluateAll((menus) => menus.filter((menu) => getComputedStyle(menu).colorScheme !== 'dark').map((menu) => menu.id)), [], 'every menu uses the dark colour scheme')
  const mac = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await mac.goto(url)
  await mac.waitForSelector('#lead h1.finding')
  await mac.evaluate(() => { for (const part of document.querySelectorAll('details')) part.open = true })
  const heights = await mac.evaluate(listHeights)
  await mac.evaluate(likeSafariOnMac)
  assert.deepEqual(await mac.evaluate(listHeights), heights, 'each list keeps its height in Safari on a Mac')
  // Safari gives no focus to a button that a mouse presses. This does the same. The part that gets the focus next shows no frame then, and a key brings the frame back.
  await mac.evaluate(() => document.addEventListener('mousedown', (event) => event.preventDefault(), true))
  const frame = () => mac.evaluate(() => `${document.activeElement.id} ${getComputedStyle(document.activeElement).outlineStyle}`)
  await mac.click('#lens-operator')
  assert.equal(await frame(), 'lens-operator none', 'a mouse press leaves no frame in Safari')
  await mac.keyboard.press('Enter')
  assert.equal(await frame(), 'lens-operator solid', 'a key brings the frame back')
  await mac.close()
  assert.equal(await page.locator('figure#map-panel svg > title').textContent(), 'Lotus Attack', 'the hover text of the map writes its names like the other maps')
  assert.match(await page.getAttribute('figure#map-panel svg', 'aria-label'), /^Lotus attack utility starts for /, 'the spoken map label starts with a capital')
  assert.ok(await page.locator('#evidence tbody tr').count() >= 1)
  assert.match(await page.textContent('details.method'), /because the feed withdrew an event that it had sent: 12/, 'the page says in plain words why series are left out')
  assert.doesNotMatch(await page.textContent('body'), banned)
  assert.ok(requests.every((u) => u.startsWith(url)), 'no request leaves the local server')

  // The Operator look (0.5.0): carbon panels on a rust poster, bundled fonts, a poster number, a dark tile map, in both lenses
  const bodyText = await page.evaluate(() => getComputedStyle(document.querySelector('.card-detail')).backgroundColor)
  assert.equal(bodyText, 'rgb(18, 13, 10)', 'the utility card is carbon black')
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(201, 70, 26)', 'the page is the rust poster')
  assert.match(await page.textContent('.poster-num'), /^\d+%$/)
  const fontsLoaded = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family) })
  assert.ok(fontsLoaded.includes('Anton') && fontsLoaded.includes('Inter'), `bundled fonts load: ${fontsLoaded}`)
  assert.equal(await page.locator('header.top #lens-utility').count(), 1, 'the lens tabs sit in the top bar')
  assert.equal(await page.locator('header.top #print').count(), 1)
  assert.equal(await page.locator('.stat-tiles .stat').count(), 3)
  assert.match(await page.getAttribute('figure#map-panel svg > rect', 'fill'), /#120d0a/i, 'the map floor is dark')
  const teamList = (await (await fetch(`${url}/public-data/index.json`)).json()).teams
  const teamFiles = await Promise.all(teamList.map(async (team) => (await fetch(`${url}/public-data/teams/${team.slug}.json`)).json()))
  const namesIn = (key) => [...new Set(teamFiles.flatMap((file) => file.utility.map((card) => `${card[key]} (12)`)))]
  const menuWords = [[], ...['map', 'side', 'agent', 'abilityName'].map(namesIn)]
  const heads = await page.$$eval('.card-filters .picker > span, .more-filter-grid .picker > span', (labels) => labels.map((label) => label.textContent))
  assert.deepEqual(heads, ['Map', 'Side', 'Agent', 'Ability', 'Patch', 'Opponent'])
  const menus = await page.$$eval('#map, #side, #agent, #ability, #patch, #opp', (all) => all.map((menu) => [menu.title, ...[...menu.options].filter((option) => option.value).map((option) => option.textContent)]))
  for (const [i, unit] of ['cards', 'cards', 'cards', 'cards', 'rounds', 'rounds'].entries()) {
    assert.equal(menus[i][0], `The number in brackets counts the ${unit}`, 'each menu says what its numbers count')
    for (const text of menus[i].slice(1)) assert.match(text, / \(\d+\)$/)
  }
  for (const [width, height] of [[1920, 1080], [1536, 730], [1500, 720], [1366, 768], [1280, 720]]) {
    const desk = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await desk.goto(url)
    await desk.waitForSelector('figure#map-panel svg')
    const over = await desk.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 0, `width ${width} overflows by ${over}px`)
    await desk.evaluate(() => document.fonts.ready)
    const row = await desk.$$eval('#team, .self-picks button, .card-filters select', (parts) => parts.map((part) => part.getBoundingClientRect().toJSON()))
    assert.ok(row.slice(0, 3).every((box) => Math.abs(box.bottom - row[0].bottom) < 2), `width ${width}: the team menu and the two habit buttons stand in one row`)
    assert.ok(row.slice(1, 3).every((box) => box.height < 50), `width ${width}: the words of a habit button fit on one line`)
    if (width >= 1500) assert.ok(row[3].left - row[2].right < 20, `width ${width}: no empty column between the habit buttons and the map menu`)
    const cut = await desk.$$eval('#team, .card-filters select', (menus, words) => menus.flatMap((menu, index) => {
      const style = getComputedStyle(menu), pen = document.createElement('canvas').getContext('2d')
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const room = menu.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 22 // 22 px for the arrow
      return [...menu.options].map((option) => option.textContent.trim()).concat(words[index]).filter((text) => pen.measureText(text).width > room)
    }), menuWords)
    assert.deepEqual(cut, [], `width ${width}: every team, map, side, agent and ability name fits in its menu`)
    await desk.screenshot({ path: `${folder}/desktop-${width}.png` })
    await desk.click('#lens-operator')
    await desk.waitForSelector('#op-map-fig svg')
    assert.ok((await desk.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, `operator lens overflows at ${width}`)
    assert.equal(await desk.evaluate(() => getComputedStyle(document.querySelector('.operator-detail')).backgroundColor), 'rgb(18, 13, 10)', 'the Operator lens uses the same look')
    assert.match(await desk.textContent('.operator-head .poster-num'), /^\d+%$/)
    await desk.screenshot({ path: `${folder}/operator-${width}.png` })
    await desk.close()
  }

  // Happy path 2: scout an opponent. The counter line is built from numbers.
  const options = await page.$$eval('#team option', (o) => o.map((x) => ({ value: x.value, label: x.textContent })))
  const startingSlug = await page.locator('#team').inputValue()
  const opponent = options.find((o) => o.value && o.value !== startingSlug && !/cloud9/i.test(o.label))
  const opponentFile = await (await fetch(`${url}/public-data/teams/${opponent.value}.json`)).json()
  const timeOrigin = await page.evaluate(() => performance.timeOrigin)
  await page.evaluate((slug) => {
    location.hash = new URLSearchParams({ team: slug, lens: 'utility' }).toString()
  }, opponent.value)
  await page.waitForFunction((slug) => document.querySelector('#team')?.value === slug, opponent.value)
  assert.equal(await page.evaluate(() => performance.timeOrigin), timeOrigin, 'share link does not reload the page')
  assert.equal(await page.locator('#team').inputValue(), opponent.value)
  assert.match(await page.textContent('.card-detail h2'), new RegExp(opponentFile.team.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))

  // The newest choice wins, also when the file of an older choice comes in late
  const slowTeam = options.find((o) => o.value && o.value !== startingSlug && o.value !== opponent.value)
  let slowFileSent = false
  await page.route(`**/public-data/teams/${slowTeam.value}.json`, async (route) => {
    await new Promise((done) => setTimeout(done, 700))
    await route.continue()
    slowFileSent = true
  })
  await page.evaluate((slug) => { location.hash = new URLSearchParams({ team: slug, lens: 'utility' }).toString() }, slowTeam.value)
  await page.selectOption('#team', startingSlug)
  await page.waitForTimeout(1100)
  assert.equal(slowFileSent, true, 'the late file was sent')
  assert.equal(await page.locator('#team').inputValue(), startingSlug, 'a late team file does not replace a newer choice')
  await page.unroute(`**/public-data/teams/${slowTeam.value}.json`)
  // A click made while a pasted link still loads stays
  const slowLink = options.find((o) => o.value && ![startingSlug, opponent.value, slowTeam.value].includes(o.value))
  await page.route(`**/public-data/teams/${slowLink.value}.json`, async (route) => { await new Promise((done) => setTimeout(done, 700)); await route.continue() })
  await page.evaluate((slug) => { location.hash = new URLSearchParams({ team: slug, lens: 'utility' }).toString() }, slowLink.value)
  await page.click('#lens-operator')
  await page.waitForTimeout(1100)
  assert.equal(await page.locator('#team').inputValue(), startingSlug, 'a click made while a link loads keeps the team on screen')
  assert.equal(await page.locator('#op-map-fig, #lens-operator[aria-pressed="true"], #lens-operator[aria-selected="true"]').count() > 0, true, 'and keeps the view that was picked')
  await page.click('#lens-utility')
  await page.unroute(`**/public-data/teams/${slowLink.value}.json`)

  await page.selectOption('#team', opponent.value)
  await page.waitForSelector('p.counter')
  assert.match(await page.textContent('p.counter'), /^Against .+: expect .+ from .+, \d+ of \d+ rounds\. Median start: [\d.]+ s after the barriers open\.$/)
  assert.equal(await page.locator('#vary').count(), 0, 'Vary it is for our own teams only')

  // Happy path 3: our own habits show Vary it; a click on the map picks a cell
  await page.click('#self-0')
  await page.waitForSelector('#vary')
  for (const menu of ['#map', '#side', '#agent']) assert.ok(await page.locator(`${menu} option`).count() > 2, `${menu}: another choice is one pick away`)
  assert.equal(await page.locator('#vary .note').count(), 4)
  assert.match(await page.textContent('#vary'), /With these four starts, the top spot falls from \d+ of \d+ \(\d+%\) to \d+ of \d+ \(\d+%\)\. Check each spot in practice, and mix the order\./)
  assert.match(await page.textContent('#vary .note'), /^START 1 · PLANNED/)
  assert.match(await page.textContent('figure#map-panel figcaption'), /A circle is where the player stood, not where the ability landed\./)
  assert.match(await page.textContent('details.method'), /after the barriers open/, 'the page says when its clock starts')
  const box = await page.locator('figure#map-panel svg').boundingBox()
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
  assert.match(await page.textContent('#evidence h3, #evidence h2'), /Rounds behind/)

  // Filters narrow the list and the headline follows the filter
  await page.click('#more-filters summary')
  await page.check('#window-early')
  await page.locator('h2', { hasText: /most often|No round matches/ }).first().waitFor()
  await page.check('#window-all')
  // The opponent list follows the patch, so a pair of filters never ends in an empty card
  const patch = await page.$eval('#patch option:nth-child(2)', (option) => option.value)
  await page.selectOption('#patch', patch)
  assert.match(await page.textContent('.filter-note'), new RegExp(`Filter on: patch ${patch.replace('.', '\\.')}\\.`))
  for (const opponentName of await page.$$eval('#opp option', (options) => options.map((option) => option.value).filter(Boolean))) {
    await page.selectOption('#opp', opponentName)
    assert.doesNotMatch(await page.textContent('.card-detail h2'), /No round matches/, `${patch} against ${opponentName} has rounds`)
  }
  await page.click('#clear-filters')
  assert.deepEqual(await page.$$eval('#patch, #opp', (menus) => menus.map((menu) => menu.value)), ['', ''])
  assert.equal(await page.locator('.filter-note').count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'more-filters-title', 'the keyboard focus moves to the filters, because the button is gone')
  // A link can still ask for an empty pair: the card says so and shows no old number
  const empty = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await empty.goto(url + '/#team=cloud9-gc&lens=utility&map=lotus&side=attack&agent=fade&ability=haunt&patch=12.11&opp=SEN+Otters')
  await empty.waitForSelector('.filter-note')
  assert.equal(await empty.textContent('.card-detail h2'), 'No round matches these filters.')
  assert.doesNotMatch(await empty.textContent('.card-detail'), /Solid|Other teams|We recorded|Vary it|uses/)
  await empty.close()
  // Two spots with one name are two buttons that a coach can tell apart
  const twins = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await twins.goto(url + '/#team=cloud9&lens=utility&map=lotus&side=attack&agent=omen&ability=dark-cover')
  await twins.waitForSelector('.cell-pick')
  const spots = await twins.$$eval('.cell-pick', (buttons) => buttons.map((button) => button.textContent.replace(/ · .*/, '')))
  assert.ok(spots.length > 8)
  assert.deepEqual(spots.filter((spot, i) => spots.indexOf(spot) !== i), [], 'no two map cells have the same name')
  await twins.close()

  // Operator lens
  await page.click('#lens-operator')
  await page.waitForSelector('#op-map-fig svg')
  await page.locator('h2', { hasText: /Operator/ }).first().waitFor()
  assert.match(await page.locator('.operator-rounds > p').innerText(), /An Operator that a player picks up during a round counts here too\./, 'the list says why there can be more kill rounds than rounds with an Operator')
  await page.uncheck('#op-against')
  await page.check('#op-against')
  const sheet = await page.evaluate(() => document.querySelector('#sheet').textContent)
  assert.match(sheet, /Carbon Tell scouting sheet/)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#sheet')).display !== 'none'), true)
  assert.equal(await page.evaluate(() => document.querySelector('#lead').checkVisibility({ visibilityProperty: true })), false)
  // On paper each kill keeps its arrow head, and the kills against the team are dashed
  const arrows = await page.evaluate(() => [...document.querySelectorAll('#sheet svg line[marker-end]')].map((line) => {
    const name = line.getAttribute('marker-end').slice('url(#'.length, -1)
    const heads = document.querySelectorAll(`marker[id="${name}"]`)
    return { heads: heads.length, onSheet: Boolean(heads[0]?.closest('#sheet')), dashed: getComputedStyle(line).strokeDasharray !== 'none', against: name.includes('against') }
  }))
  assert.ok(arrows.length > 0 && arrows.every(({ heads, onSheet, dashed, against }) => heads === 1 && onSheet && dashed === against), `arrows on paper: ${JSON.stringify(arrows.slice(0, 3))}`)
  await page.emulateMedia({ media: 'screen' })
  await onePage(page, 'Operator sheet')
  await page.click('#lens-utility')
  // On paper the floor of the map is white, and the box round the chosen spot stays empty, so the count inside it can be read
  await page.emulateMedia({ media: 'print' })
  const paper = await page.evaluate(() => {
    const fills = (what) => [...document.querySelectorAll('#sheet svg ' + what)].map((part) => getComputedStyle(part).fill)
    return { floor: fills('> rect:first-of-type'), boxes: fills('rect[fill="none"]'), counts: fills('.cell-count') }
  })
  assert.deepEqual(paper.floor, ['rgb(255, 255, 255)'])
  assert.ok(paper.boxes.length >= 1 && paper.boxes.every((fill) => fill === 'none'), `the box round the chosen spot prints as ${paper.boxes.join(', ')}`)
  assert.ok(paper.counts.length >= 1 && paper.counts.every((fill) => fill === 'rgb(255, 255, 255)'), `the counts on the black circles print as ${paper.counts.join(', ')}`)
  await page.emulateMedia({ media: 'screen' })
  await onePage(page, 'utility sheet')
  for (const [paper, width, height] of [['Letter', 215.9, 279.4], ['A4', 210, 297]]) {
    const tallest = await tallestSheet(page, width, height)
    assert.ok(tallest.sheets > 5000 && tallest.height <= tallest.paper, `${paper}: ${tallest.name} is ${Math.round(tallest.height)} high on paper of ${tallest.paper}, ${tallest.sheets} sheets`)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `${folder}/desktop.png`, fullPage: true })

  // Bad path 1: a broken hash does not break the page
  await page.goto(url + '/#team=nobody&lens=zzz&map=nowhere&side=up&agent=x&ability=y&cell=99,99')
  await page.waitForSelector('#lead h1.finding')
  assert.match(await page.textContent('h1.finding'), /most often/)
  // Bad path 2: the data cannot load
  const broken = await browser.newPage()
  await broken.route('**/public-data/index.json', (route) => route.fulfill({ status: 500, body: 'no' }))
  await broken.goto(url)
  await broken.waitForSelector('[role="alert"], button#reload')
  assert.match(await broken.textContent('body'), /could not be loaded/i)
  await broken.close()
  // Bad path 3: a team with too few rounds says so
  await page.goto(url + '/#team=cloud9')
  await page.waitForSelector('#lead h1.finding')

  // Phones: nothing leaves the screen. On every screen each word and date stays whole.
  const cut = []
  for (const width of [320, 360, 390, 412, 600, 768, 1024, 1280, 1366, 1440, 1920]) {
    const phone = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' })
    await phone.goto(url)
    await phone.waitForSelector('figure#map-panel svg')
    await phone.evaluate(() => document.fonts.ready)
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(overflow <= 0, `width ${width} overflows by ${overflow}px`)
    const small = await phone.evaluate(() => [...document.querySelectorAll('button, select')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43).map((e) => e.id || e.className))
    assert.deepEqual(small, [], `controls under 44px at ${width}: ${small}`)
    if (width === 390) await phone.screenshot({ path: `${folder}/mobile.png`, fullPage: true })
    for (const lens of ['utility', 'operator']) {
      if (lens === 'operator') await phone.click('#lens-operator')
      const words = await phone.evaluate(cutWords)
      if (words.length) cut.push(`${lens} ${width}: ${words.join(' ')}`)
      const torn = await phone.evaluate(tornNumbers, 'h1, h2, .finding-pick, .card-headline, .peer-line')
      if (torn.length) cut.push(`${lens} ${width}: number parted: ${torn.join(', ')}`)
    }
    await phone.close()
  }
  assert.deepEqual(cut, [], 'no word is cut in two and no count is parted')

  // An iPhone zooms in on a box with small letters and stays zoomed. The page stops that there, and only there. The letters keep their size when a phone lies on its side.
  for (const [name, userAgent] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'], ['other', undefined]]) {
    const hand = await browser.newPage({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce', ...(userAgent ? { userAgent } : {}) })
    await hand.goto(url)
    await hand.waitForSelector('figure#map-panel svg')
    const page = await hand.evaluate(() => ({ view: document.querySelector('meta[name="viewport"]').content, letters: getComputedStyle(document.documentElement).textSizeAdjust }))
    assert.equal(page.view.includes('maximum-scale=1'), name === 'iPhone', `${name}: ${page.view}`)
    assert.equal(page.letters, '100%', `${name}: the browser may change the size of the letters`)
    await hand.close()
  }

  // The finding is a poster on the first visit. With another team on the screen it is one small line, so the picked team leads.
  for (const [width, height] of [[411, 629], [1440, 950]]) {
    const view = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await view.goto(url)
    await view.waitForSelector('figure#map-panel svg')
    await view.evaluate(() => document.fonts.ready)
    const look = () => view.evaluate(() => ({ lead: Math.round(document.querySelector('#lead').getBoundingClientRect().height), type: parseFloat(getComputedStyle(document.querySelector('.finding')).fontSize), poster: Boolean(document.querySelector('.poster-num')), picks: document.querySelectorAll('.finding-pick').length, card: parseFloat(getComputedStyle(document.querySelector('.card-detail h2')).fontSize) }))
    const first = await look()
    assert.ok(first.poster && first.picks === 3, `the first visit at ${width} shows the poster and three more findings`)
    await view.evaluate(() => scrollBy(0, document.querySelector('#team').getBoundingClientRect().top - 100))
    const menuTop = () => view.$eval('#team', (menu) => Math.round(menu.getBoundingClientRect().top))
    const before = await menuTop()
    await view.selectOption('#team', 'sentinels')
    await view.waitForFunction(() => document.querySelector('.card-detail h2')?.textContent.includes('Sentinels'))
    const small = await look()
    assert.ok(!small.poster && small.picks === 0 && small.lead < first.lead / 2 && small.type < small.card, `at ${width} the picked team leads: ${JSON.stringify([first, small])}`)
    const moved = await menuTop() - before
    assert.ok(Math.abs(moved) <= 1 || await view.evaluate(() => scrollY) === 0, `at ${width} the team menu stays under the finger (moved ${moved})`)
    await view.goto('about:blank')
    await view.goto(url)
    await view.waitForSelector('#finding-1')
    await view.locator('#finding-1').press('Enter')
    await view.waitForFunction(() => !document.querySelector('#finding-1'))
    assert.equal(await view.evaluate(() => document.activeElement.id), 'team', 'the keyboard goes on at the team menu')
    await view.close()
  }

  // A link to one Operator map opens that map, an active filter is never hidden, the small finding line leads back to the poster,
  // and on a phone the answer comes straight after the map, with nothing wider than the screen.
  const link = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await link.goto(`${url}/#team=sentinels&lens=operator&map=haven&side=defence`)
  await link.waitForSelector('#op-map-fig svg')
  await link.evaluate(() => document.fonts.ready)
  assert.deepEqual(await link.evaluate(() => [document.querySelector('#op-map').value, document.querySelector('#op-side').value]), ['haven', 'defence'], 'the link opens its own map and side')
  assert.deepEqual(await link.evaluate(() => { const column = document.querySelector('.operator-detail-column').getBoundingClientRect(); return [...document.querySelectorAll('.operator-detail-column > *, .operator-detail-column table')].filter((part) => part.getBoundingClientRect().right > column.right + 1).map((part) => part.className || part.tagName) }), [], 'no part of the Operator page is wider than its column')
  const wideTables = []
  for (const width of [360, 375, 390, 412, 430]) {
    await link.setViewportSize({ width, height: 844 })
    const [table, room] = await link.evaluate(() => { const list = document.querySelector('.operator-rounds table'); return [list.scrollWidth, list.parentElement.clientWidth] })
    if (table > room) wideTables.push(`${width}: ${table} in ${room}`)
  }
  assert.deepEqual(wideTables, [], 'the table of Operator rounds fits a phone')
  await link.setViewportSize({ width: 390, height: 844 })
  await link.goto('about:blank')
  await link.goto(`${url}/#team=cloud9-gc&patch=13.02`)
  await link.waitForSelector('figure#map-panel svg')
  assert.ok(await link.locator('#more-filters').evaluate((box) => box.open), 'the box with an active filter is open')
  await link.goto('about:blank')
  await link.goto(`${url}/#team=sentinels`)
  await link.waitForSelector('figure#map-panel svg')
  const [mapEnd, answer, cells] = await link.evaluate(() => [document.querySelector('#map-panel').getBoundingClientRect().bottom, document.querySelector('.card-detail').getBoundingClientRect().top, document.querySelector('.cell-section').getBoundingClientRect().top])
  assert.ok(answer > mapEnd && answer < cells, `the answer stands between the map and its cells: ${[mapEnd, answer, cells]}`)
  await link.locator('#finding-0').click()
  await link.waitForSelector('#finding-1')
  assert.match(await link.locator('.card-detail h2').innerText(), /Cloud9 GC/i)
  await link.close()

  // A tap shows what it changed. On a phone the findings and the filters stand above the map, and on every screen the card list stands below it.
  const unseen = []
  for (const [width, height] of [[360, 640], [411, 629], [741, 275], [1366, 768], [1440, 950]]) {
    const hand = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await hand.goto(url)
    await hand.waitForSelector('figure#map-panel svg')
    await hand.evaluate(() => document.fonts.ready)
    const tap = async (button, map, said) => {
      await hand.locator(button).click()
      await hand.locator('#updates', { hasText: said }).waitFor({ state: 'attached' })
      const { top, page } = await hand.evaluate((name) => ({ top: Math.round(document.querySelector(name).getBoundingClientRect().top), page: Math.round(scrollY) }), map)
      if (top < 0 || top >= height) unseen.push(`${width} by ${height}, ${button}: the map starts at ${top}`)
      return page
    }
    const moved = [await tap('#lens-operator', '#op-map-fig', 'Operator lens'), await tap('#lens-utility', '#map-panel', 'Utility lens'), await tap('#finding-1', '#map-panel', 'Opened')]
    if (width === 411) {
      await hand.evaluate(() => scrollTo(0, 0))
      await tap('#lens-utility', '#map-panel', 'Utility lens')
      await hand.evaluate(() => scrollTo(0, 0))
      await tap('#lens-operator', '#op-map-fig', 'Operator lens')
      const team = await hand.$eval('#team', (menu) => Math.round(menu.getBoundingClientRect().top))
      assert.ok(team >= 0 && team < height, `the team name stays in sight above the Operator map (top ${team})`)
      await tap('#lens-utility', '#map-panel', 'Utility lens')
    }
    if (width >= 1366) assert.deepEqual(moved, [0, 0, 0], `at ${width} by ${height} the map is in sight already, so the page stays where it is`)
    await hand.selectOption('#ability', '')
    await hand.selectOption('#agent', '')
    await tap('#card-3', '#map-panel', 'Selected a utility card')
    await hand.close()
  }
  assert.deepEqual(unseen, [], 'the map that a tap changes comes into sight')

  // Map labels: inside the map, not cut, not on top of each other (every map of Cloud9, both lenses, two widths)
  const cloud9 = await (await fetch(url + '/public-data/teams/cloud9.json')).json()
  const labelMaps = [...new Set(cloud9.utility.map((c) => c.map))]
  assert.ok(labelMaps.length >= 8, 'Cloud9 has cards on several maps')
  const labelFaults = () => (root) => {
    const svg = document.querySelector(root)
    if (!svg) return ['no map: ' + root]
    const size = svg.viewBox.baseVal.width
    const texts = [...svg.querySelectorAll('text:not(.cell-count)')].map((e) => ({ t: e.textContent.trim(), b: e.getBBox() }))
    const out = []
    for (const l of texts) if (l.b.x < 0 || l.b.y < 0 || l.b.x + l.b.width > size || l.b.y + l.b.height > size) out.push('cut: ' + l.t)
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i].b, b = texts[j].b
      if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) out.push('overlap: ' + texts[i].t + ' / ' + texts[j].t)
    }
    if (!texts.length) out.push('no labels')
    return out
  }
  for (const width of [1440, 390]) {
    const lp = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    for (const map of labelMaps) {
      const card = cloud9.utility.filter((c) => c.map === map).sort((a, b) => b.n - a.n)[0]
      await lp.goto('about:blank')
      await lp.goto(`${url}/#team=cloud9&lens=utility&map=${map}&side=${card.side}&agent=${card.agent}&ability=${card.ability}`)
      await lp.waitForSelector('figure#map-panel svg')
      const f1 = await lp.evaluate(labelFaults(), 'figure#map-panel svg')
      assert.deepEqual(f1, [], `utility map labels on ${map} at ${width}px: ${f1.join(' | ')}`)
      const prof = cloud9.operator.find((p) => p.map === map)
      if (prof) {
        await lp.goto('about:blank')
        await lp.goto(`${url}/#team=cloud9&lens=operator&map=${map}&side=${prof.side}`)
        await lp.waitForSelector('#op-map-fig svg')
        const f2 = await lp.evaluate(labelFaults(), '#op-map-fig svg')
        assert.deepEqual(f2, [], `operator map labels on ${map} at ${width}px: ${f2.join(' | ')}`)
      }
    }
    await lp.close()
  }

  // Every team in the index has a loadable file with a plain ASCII slug
  const indexFile = await (await fetch(url + '/public-data/index.json')).json()
  for (const team of indexFile.teams) {
    assert.match(team.slug, /^[a-z0-9-]+$/, `slug of ${team.name}`)
    const res = await fetch(`${url}/public-data/teams/${team.slug}.json`)
    assert.equal(res.status, 200, `team file of ${team.name}`)
    await res.arrayBuffer()
  }

  // Accessibility
  await page.goto(url)
  await page.waitForSelector('figure#map-panel svg')
  await page.evaluate(axeSource)
  const axe = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }))
  await fs.writeFile(`${folder}/accessibility.json`, JSON.stringify(axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 1))
  assert.deepEqual(axe.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id), [])
  assert.deepEqual(errors, [])
  console.log('Carbon Tell flows passed: default finding, scout an opponent, our own habits and Vary it, map click, filters, Operator lens, print sheet, broken hash, data failure, four phone widths, accessibility')
} finally {
  await browser?.close()
  run.kill()
}
