// Carbon Tell film. Run: node docs/film/film.mjs   (needs dist/carbon-tell-<version>.zip built by package_release.py, unzipped to <out>/build)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, say, click, moveTo, show, top, sleep, finishFilm } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'carbon-tell')
const BUILD = path.join(OUT, 'build')
const PORT = 19822
const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length
const pace = (html) => words(html) / 2.2 + 1.1

const log = fs.readFileSync(path.join(REPO, 'docs/JETBRAINS-LOG.md'), 'utf8').split('\n').filter((l) => l.startsWith('| 2026'))
const webstorm = [...fs.readFileSync(path.join(REPO, 'docs/film/inspections.txt'), 'utf8').matchAll(/Problems found: (\d+)/g)][1][1]
const hunt = fs.readFileSync(path.join(REPO, 'docs/AIR-FAULT-HUNT.md'), 'utf8').split('\n').findIndex((l) => l.startsWith('## The fault it fixed')) + 1   // the fault and the failing test, not the wide table above them
const tasks = log.filter((l) => l.includes('| Junie task (')).length
const reviews = log.filter((l) => l.includes('| Junie review (') && !/read only the loose fault report|nothing to read/.test(l)).length   // a run that read no code does not count

const server = await serve([BUILD, REPO], PORT)
const base = `http://127.0.0.1:${PORT}`
const viewer = (file, extra = '') => `${base}/docs/film/viewer.html?file=${encodeURIComponent(file)}${extra}`
const film = await openFilm({ outDir: OUT })
const { page } = film
await film.start()
await page.goto(base + '/')
await page.waitForSelector('#lead h1.finding')
await page.waitForSelector('figure#map-panel svg')
await sleep(0.6)

async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
/** Choose an option in a select: the pointer goes to it, a ring shows the click, the page gets the real choice. */
async function choose(selector, value) {
  const { x, y } = await moveTo(film, selector, 1000)
  await sleep(0.25)
  await page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await page.selectOption(selector, value)
  await sleep(0.5)
}

await beat('Carbon Tell is for <b>Cloud9 VALORANT coaches</b>. This is a real habit of Cloud9 GC on Lotus.', async () => { await moveTo(film, '#lead h1.finding', 1200, -250, 30); await sleep(2.6); await show(film, 'figure#map-panel', 1200, 60) })
await beat('The contest brief says coaches lose countless hours <b>scrubbing through footage by hand</b>.', async () => { await moveTo(film, 'svg rect.leader >> nth=0', 1200) })
await beat('Carbon Tell shows <b>where a team starts each ability</b>, so you can read an opponent, then read yourself.', async () => { await moveTo(film, 'figure#map-panel svg', 1200, -150, 100) })
await beat('Cloud9 GC starts Fade\'s Haunt at C Lobby on Lotus attack: <b>31 rounds out of 53</b>.', async () => { await moveTo(film, 'svg rect.leader >> nth=0', 1300) })
await beat('The map is drawn from real match positions. Orange circles are Cloud9 GC. Dashed blue rings are every other team.', async () => { await moveTo(film, 'figure#map-panel svg circle >> nth=4', 1200); await sleep(2.2); await moveTo(film, 'figure#map-panel svg circle >> nth=1', 1200) })
await beat('Other teams start this ability there in only <b>12 percent</b> of casts. That is the habit.', async () => { await moveTo(film, 'p:has-text("Other teams use this spot")', 1200) })
await beat('Solid means the lead holds when the grid edge moves half a cell.', async () => { await moveTo(film, 'p:has-text("the lead holds when the grid edge")', 1200) })
await beat('Pick any cell to see its rounds: date, opponent, game and round.', async () => {
  await click(film, 'button.cell-pick >> nth=1', { ms: 1100 }); await show(film, '#evidence', 1100, 100); await moveTo(film, '#evidence tbody tr >> nth=1', 1000)
})
await beat('Now scout an opponent. Pick any team. Here, <b>KRÜ Esports</b>.', async () => { await top(film, 900); await choose('#team', 'kru-esports'); await show(film, 'figure#map-panel', 900, 60) })
await beat('The counter line is built from numbers only: where to expect the ability, and when.', async () => { await show(film, 'p.counter', 1000, 220); await moveTo(film, 'p.counter', 1000) })
await beat('Filter by map, agent and ability, or by the first ten seconds of the round.', async () => {
  await top(film, 900); await click(film, '#more-filters summary', { ms: 1000 }); await show(film, '#more-filters', 900, 260)
  await click(film, 'label[for="window-early"]', { ms: 900 }); await sleep(1.4); await click(film, 'label[for="window-all"]', { ms: 700 })
}, 9.4)
await beat('The Operator lens. <b>Wadada</b>, a Game Changers team, held an Operator in 33 of 103 Lotus attack rounds, every time on Chamber.', async () => {
  await top(film, 800); await choose('#team', 'wadada'); await click(film, '#lens-operator', { ms: 900 })
})
await beat('The map draws every Operator kill. A line runs from the shooter to the target.', async () => { await show(film, '#op-map-fig', 1100, 80); await moveTo(film, '#op-map-fig svg', 1200, 40, 40) })
await beat('For our own team, <b>Vary it</b> spreads the next four starts over spots already used.', async () => {
  await top(film, 700); await click(film, '#self-1', { ms: 1000 }); await click(film, '#lens-utility', { ms: 800 }); await show(film, '#vary', 1000, 120)
})
await beat('One page prints as a scouting sheet.', async () => {
  await sleep(0.8); await page.emulateMedia({ media: 'print' }); await page.evaluate(() => scrollTo(0, 0)); await sleep(3.4)
  await page.emulateMedia({ media: 'screen' }); await top(film, 700)
}, 6.4)
await beat('We checked <b>417 rounds</b> against public match pages. Winners, sides and agents matched, and 16 of 16 team kill totals. Three round endings differ, and are listed.', async () => {
  await page.goto(viewer('docs/OUTSIDE-CHECK.md', '&from=1&to=24&what=' + encodeURIComponent('public match pages, written by others')))
}, 13)
await beat('<b>Junie</b>, JetBrains\' coding agent, wrote the pieces from task files. The log marks fixes done by hand.', async () => {
  await page.goto(viewer('docs/tasks/03-scout.md', '&from=1&to=22&what=' + encodeURIComponent('one task file')))
}, 7.4)
await beat(`Every run is in the log: <b>${tasks} tasks</b> and ${reviews} reviews.`, async () => {
  await page.goto(viewer('docs/JETBRAINS-LOG.md', '&from=1&to=26&what=' + encodeURIComponent('the tool log')))
}, 4.8)
await beat('The repo\'s own rules for the agent sit in the repo.', async () => {
  await page.goto(viewer('.junie/guidelines.md', '&from=1&to=22&what=' + encodeURIComponent('rules for the agent')))
}, 4.6)
await beat('<b>JetBrains Air</b> hunted for a fault our tests had missed. It found one, and fixed it.', async () => {
  await page.goto(viewer('docs/AIR-FAULT-HUNT.md', `&from=${hunt}&to=${hunt + 21}` + '&what=' + encodeURIComponent('the fault hunt')))
}, 6.6)
await beat(`PyCharm found no problems in the analysis code. WebStorm listed ${webstorm} notes, most about template text.`, async () => {
  await page.goto(viewer('docs/film/inspections.txt', '&what=' + encodeURIComponent('JetBrains code checks')))
}, 6.8)
await beat('Carbon Tell lets a coach read an opponent the way the opponent can read you.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#lead h1.finding'); await sleep(0.4)
}, 7)
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close()
