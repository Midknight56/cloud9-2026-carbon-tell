// Gallery pictures and thumbnail: real screens of the packaged build. Run: node docs/film/gallery.mjs <outDir>
// Needs the packaged zip unzipped to <films>/carbon-tell/build (see film.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve, closeShot, phoneShot } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD || path.join(REPO, '..', '..', 'cloud9-2026-films', 'carbon-tell', 'build')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
const server = await serve([BUILD, REPO], 19842)
const base = 'http://127.0.0.1:19842'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => { const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); return c.newPage() }
const file = (name) => path.join(OUT, 'gallery', name)
const to = async (p, y) => { await p.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, y) }, y); await p.waitForTimeout(250) }
const shot = (p, name) => p.screenshot({ path: file(name) })
const choose = async (p, sel, value) => { await p.selectOption(sel, value); await p.waitForTimeout(500) }

const p = await mk(1440, 810, 2)
await p.goto(base + '/'); await p.waitForSelector('figure#map-panel svg'); await p.waitForTimeout(500)
await shot(p, '01.png')                                                                            // the first screen: the lead finding
await closeShot(p, file('02.png'), ['.card-detail', 'figure#map-panel'])                           // the card and its map
await p.click('button.cell-pick >> nth=1'); await p.waitForTimeout(300); await closeShot(p, file('03.png'), ['#evidence'], { least: 0, ratio: 5 / 4 })   // rounds behind a cell
await to(p, 0); await choose(p, '#team', 'kru-esports'); await closeShot(p, file('04.png'), ['.card-detail', 'figure#map-panel'])            // scout an opponent
await to(p, 0); await p.click('#more-filters summary'); await p.click('label[for="window-early"]'); await p.waitForTimeout(300); await closeShot(p, file('05.png'), ['#more-filters', '#team', '.filter-note'], { down: true })   // filters
await to(p, 0); await choose(p, '#team', 'wadada'); await p.click('#lens-operator'); await p.waitForTimeout(600); await to(p, 0); await shot(p, '06.png')   // Operator lens
await closeShot(p, file('07.png'), ['#op-map-fig'], { least: 0, ratio: 1.06 })                              // Operator kill lines
await to(p, 0); await p.click('#self-1'); await p.click('#lens-utility'); await p.waitForTimeout(600); await choose(p, '#agent', 'fade'); await choose(p, '#ability', 'haunt'); await closeShot(p, file('08.png'), ['#vary'], { least: 0, ratio: 5 / 4 })   // Vary it
await p.emulateMedia({ media: 'print' }); await p.setViewportSize({ width: 860, height: 1000 }); await to(p, 0); await p.evaluate(() => { document.body.style.padding = '26px 34px' }); const paper = (await p.screenshot({ fullPage: true })).toString('base64')
await p.evaluate(() => { document.body.style.padding = '' }); await p.emulateMedia({ media: 'screen' }); await p.setViewportSize({ width: 1440, height: 810 })
const wall = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 }); await wall.goto(base + '/docs/film/scene.html?s=none')
await wall.evaluate(async (src) => { const sheet = new Image(); sheet.src = 'data:image/png;base64,' + src; await sheet.decode(); sheet.style.cssText = 'position:absolute;top:20px;left:50%;height:770px;transform:translateX(-50%);box-shadow:0 18px 60px #000b'; document.body.replaceChildren(sheet) }, paper)
await wall.screenshot({ path: file('09.png') }); await wall.close()   // the whole printed sheet
await p.click('details.method summary'); await p.waitForTimeout(300); await closeShot(p, file('10.png'), ['details.method'], { least: 1000 })   // how to read this
const s = await mk(1440, 810, 4 / 3)
await phoneShot(s, file('11.png'), base + '/docs/film/scene.html?s=none', base + '/', [
  async (f) => { await f.waitForSelector('#lead h1.finding') },
  async (f) => { await f.waitForSelector('figure#map-panel svg'); await f.evaluate(() => document.querySelector('.card-detail').scrollIntoView()) },
  async (f) => { await f.waitForSelector('figure#map-panel svg'); await f.evaluate(() => document.querySelector('figure#map-panel').scrollIntoView()) },
])
// pictures of the facts, from the film's own scenes: the fault before and after, the outside check, the tools
for (const [name, query] of [['12.png', 'fault&fixed=1'], ['13.png', 'outside'], ['14.png', 'tools']]) {
  await s.goto(base + '/docs/film/scene.html?s=' + query + '&still=1'); await s.waitForTimeout(3200); await shot(s, name)
}
// thumbnail: 3:2, the product on the finding
const t = await mk(1620, 1080, 1)
await t.goto(base + '/'); await t.waitForSelector('figure#map-panel svg'); await t.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const y = document.querySelector('#lead').getBoundingClientRect().top + scrollY - 20; scrollTo(0, y) }); await t.waitForTimeout(400)
await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
await browser.close(); server.close()
console.log('ok')
