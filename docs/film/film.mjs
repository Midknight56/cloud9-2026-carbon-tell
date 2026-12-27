// Carbon Tell film. Run: node docs/film/film.mjs   (needs dist/carbon-tell-<version>.zip built by package_release.py, unzipped to <out>/build)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, openApp, openScene, say, click, moveTo, show, top, zoomTo, zoomOut, sleep, finishFilm } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'carbon-tell')
const BUILD = path.join(OUT, 'build')
const PORT = 19822
const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length
const pace = (html) => words(html) / 2.25 + 1.05   // seconds for one caption: spoken at a calm pace with a pause after

const server = await serve([BUILD, REPO], PORT)
const base = `http://127.0.0.1:${PORT}`
const scene = (query) => `${base}/docs/film/scene.html?s=${query}`   // pictures of the facts, in the app's own colours. The numbers come from the repo's files
const film = await openFilm({ outDir: OUT, key: '#ff9b63' })
const { page } = film
await openScene(film, scene('none'))
await film.start()
await sleep(0.2)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}
/** Choose an option in a select: the pointer goes to it, a ring shows the click, the page gets the real choice. */
async function choose(selector, value) {
  const { x, y } = await moveTo(film, selector, 900)
  await sleep(0.25)
  await page.evaluate(([x, y]) => window.__film.ring(x, y), [x, y])
  await page.selectOption(selector, value)
  await sleep(0.4)
}

await beat('After a loss in 2024, NRG\'s head coach said: "It just kind of felt like <b>they knew everything</b>."', async () => { await openScene(film, scene('story')) })
await beat('For <b>Cloud9 VALORANT coaches</b>, finding such habits means hours of <b>scrubbing through footage by hand</b>. Carbon Tell does it from the match data.', async () => {
  await openApp(film, base + '/', '#lead h1.finding'); await sleep(0.5); await moveTo(film, '#lead h1.finding', 1200, -250, 30)
}, 9.4)
await beat('This one is our own. On Lotus attack, Cloud9 GC starts Fade\'s Haunt at C Lobby in <b>31 rounds of 53</b>.', async () => { await zoomTo(film, '#lead', 1.3, 1100, 0.34, 'left'); await moveTo(film, '#lead h1.finding', 1000, 120, 34) })
await beat('On the map, orange circles are <b>where Cloud9 GC players stood</b>. Dashed blue rings are other teams.', async () => {
  await zoomOut(film, 500); await show(film, 'figure#map-panel', 900, 40); await zoomTo(film, 'figure#map-panel', 1.2, 700, 0.5); await moveTo(film, 'svg rect.leader >> nth=0', 900); await sleep(1.4); await moveTo(film, 'figure#map-panel svg circle >> nth=1', 1000)
})
await beat('Other teams start it there in only <b>12 percent</b> of casts. <b>Solid</b> means: move the grid lines, and the top spot still has <b>24</b>.', async () => {
  await zoomOut(film, 500); await zoomTo(film, '.card-detail .badge', 1.6, 900, 0.4, 'left'); await moveTo(film, '.card-detail .peer-line', 900, 40, 6); await sleep(3.2); await moveTo(film, '.card-detail .badge', 900, 60, 8)
})
await beat('Fade\'s Prowler is marked <b>fragile</b>: move the lines, and only <b>9 of 55</b> rounds are left. So check the cells beside it.', async () => {
  await zoomOut(film, 500); await top(film, 500); await choose('#ability', 'prowler'); await zoomTo(film, '.card-detail .badge', 1.6, 900, 0.4, 'left'); await moveTo(film, '.card-detail .badge', 700, 60, 8)
})
await beat('Pick any cell to see its rounds: <b>date, opponent, game and round</b>.', async () => {
  await zoomOut(film, 400); await choose('#ability', 'haunt'); await show(film, '.cell-section', 700, 300); await click(film, 'button.cell-pick >> nth=1', { ms: 700 }); await show(film, '#evidence', 900, 60); await zoomTo(film, '#evidence', 1.7, 700, 0.62, 'left'); await moveTo(film, '#evidence tbody tr >> nth=1', 700)
}, 7.8)
await beat('Now scout an opponent. Pick any team. Here, <b>KRÜ Esports</b>.', async () => { await zoomOut(film, 500); await top(film, 700); await choose('#team', 'kru-esports'); await show(film, 'figure#map-panel', 800, 60) })
await beat('One line says what to expect: <b>where the player stands, and when</b>.', async () => { await zoomTo(film, 'p.counter', 1.6, 900, 0.42, 'left'); await moveTo(film, 'p.counter', 900, 0, 20) })
await beat('Filter by map, agent and ability, or by the <b>first ten seconds</b> of the round.', async () => {
  await zoomOut(film, 500); await top(film, 700); await click(film, '#more-filters summary', { ms: 800 }); await show(film, '#more-filters', 600, 200)
  await click(film, 'label[for="window-early"]', { ms: 800 }); await sleep(0.5); await show(film, '.card-detail', 800, 170); await moveTo(film, '.filter-note', 800, 0, 6)
}, 8)
await beat('The Operator lens. <b>Wadada</b>, a Game Changers team, held an Operator in 33 of 103 Lotus attack rounds, every time on Chamber.', async () => {
  await top(film, 700); await choose('#team', 'wadada'); await click(film, '#lens-operator', { ms: 700 }); await sleep(0.5); await show(film, '.operator-head', 800, 110); await moveTo(film, '#lens-view h2 >> nth=0', 800, 0, 30)
})
await beat('Orange lines are its Operator kills, <b>from the shooter to the target</b>. Blue lines are Operator kills against it.', async () => { await show(film, '#op-map-fig', 900, 30); await moveTo(film, '#op-map-fig svg', 1000, -190, -40); await sleep(2.6); await moveTo(film, '#op-map-fig svg', 1000, 150, 30) })
await beat('For our own team, <b>Vary it</b> plans the next four starts on other spots, so one spot stands out less.', async () => {
  await zoomOut(film, 500); await top(film, 600); await click(film, '#self-1', { ms: 800 }); await page.waitForSelector('#self-1[aria-pressed="true"]'); await sleep(0.4); await top(film, 500); await click(film, '#lens-utility', { ms: 700 }); await page.waitForSelector('#lens-utility[aria-selected="true"]'); await choose('#agent', 'fade'); await choose('#ability', 'haunt'); await show(film, '#vary', 800, 160); await zoomTo(film, '#vary', 1.35, 800, 0.43, 'left')
}, 9.2)
await beat('One page prints as a <b>scouting sheet</b>: the map, the plan, and the rounds to open on film.', async () => {
  await zoomOut(film, 1); await page.emulateMedia({ media: 'print' }); await page.evaluate(() => { scrollTo(0, 0); document.body.style.zoom = 1.45; document.body.style.padding = '22px 30px' }); await sleep(3.6); await page.evaluate(() => window.__film.scrollTo(document.documentElement.scrollHeight - innerHeight, 1300)); await sleep(2.6)
}, 8.4)
await beat('Public match pages hold the same <b>417 rounds</b>. Winner, side and agents agree <b>in all of them</b>. Three round endings differ.', async () => {
  await page.emulateMedia({ media: 'screen' }); await openScene(film, scene('outside'))
}, 9.7)
await beat('<b>Junie</b> got 13 task files, and 12 of them ask for the test first. <b>PyCharm</b> finds 0 problems now. Then <b>JetBrains Air</b> found a fault in 3 minutes.', async () => { await openScene(film, scene('tools')) }, 10.7)
await beat('This card counts 7 rounds, but its list showed <b>only 6</b>. The list used rounded positions, so one start fell into the next cell.', async () => { await openScene(film, scene('fault')) }, 8.6)
await beat('It was on 166 cards. We wrote a test that failed. With the fix it passes, and <b>all 7 rounds</b> are listed.', async () => { await openScene(film, scene('fault&fixed=1')) }, 8.5)
await beat('Carbon Tell lets a coach read an opponent <b>the way the opponent can read you</b>.', async () => {
  await openApp(film, base + '/', '#lead h1.finding'); await sleep(0.6); await zoomTo(film, 'header.top', 1.4, 1100, 0.12, 'left'); await moveTo(film, 'p.tagline', 1000, 0, 16)
})
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close()
