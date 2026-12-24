// Gallery pictures and thumbnail: real screens of the packaged build. Run: node docs/film/gallery.mjs <outDir>
// Needs the packaged zip unzipped to <films>/carbon-tell/build (see film.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD || path.join(REPO, '..', '..', 'cloud9-2026-films', 'carbon-tell', 'build')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
const server = await serve([BUILD], 19842)
const base = 'http://127.0.0.1:19842'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => { const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); return c.newPage() }
const to = async (p, y) => { await p.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, y) }, y); await p.waitForTimeout(250) }
const at = async (p, sel, off = 90) => { const y = await p.locator(sel).first().evaluate((el, o) => el.getBoundingClientRect().top + scrollY - o, off); await to(p, Math.max(0, y)) }
const shot = (p, name) => p.screenshot({ path: path.join(OUT, 'gallery', name) })
const choose = async (p, sel, value) => { await p.selectOption(sel, value); await p.waitForTimeout(500) }

const p = await mk(1920, 1080, 1)
await p.goto(base + '/'); await p.waitForSelector('figure#map-panel svg'); await p.waitForTimeout(500)
await shot(p, '01.png')                                                     // the lead finding
await at(p, 'figure#map-panel', 60); await shot(p, '02.png')                      // map and card
await p.click('button.cell-pick >> nth=1'); await at(p, '#evidence', 120); await shot(p, '03.png')   // rounds behind a cell
await to(p, 0); await choose(p, '#team', 'kru-esports'); await at(p, 'figure#map-panel', 60); await shot(p, '04.png') // scout an opponent
await to(p, 0); await p.click('#more-filters summary'); await at(p, '#more-filters', 200); await shot(p, '05.png')   // filters
await to(p, 0); await choose(p, '#team', 'wadada'); await p.click('#lens-operator'); await p.waitForTimeout(600); await to(p, 0); await to(p, 0); await shot(p, '06.png') // Operator lens
await at(p, '#op-map-fig', 80); await shot(p, '07.png')                     // Operator kill lines
await to(p, 0); await p.click('#self-1'); await p.click('#lens-utility'); await p.waitForTimeout(600); await at(p, '#vary', 140); await shot(p, '08.png')   // Vary it
await p.emulateMedia({ media: 'print' }); await to(p, 0); await shot(p, '09.png'); await p.emulateMedia({ media: 'screen' }) // the printed sheet
await at(p, 'details.method', 80); await p.click('details.method summary'); await at(p, 'details.method', 40); await shot(p, '10.png')   // how to read this
const q = await mk(390, 844, 2)
await q.goto(base + '/'); await q.waitForSelector('figure#map-panel svg'); await q.waitForTimeout(500); await q.screenshot({ path: path.join(OUT, 'gallery', '11.png') })
const t = await mk(1620, 1080, 1)
await t.goto(base + '/'); await t.waitForSelector('figure#map-panel svg'); await t.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const y = document.querySelector('#lead').getBoundingClientRect().top + scrollY - 20; scrollTo(0, y) }); await t.waitForTimeout(400)
await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
await browser.close(); server.close()
console.log('ok')
