// Pictures of every main screen on the real public data. Silent: headless, muted. Run: node tests/evidence.mjs
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
const version = JSON.parse(await fs.readFile('package.json', 'utf8')).version
const folder = `docs/evidence/${version}`
const port = Number(process.env.TEST_PORT || 19743)
const url = `http://127.0.0.1:${port}`
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
// The server writes one log line per call. Read them, or the pipe fills up and the server stops.
run.stderr.resume()
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (d) => { if (String(d).includes(url)) { clearTimeout(timer); resolve() } })
    run.on('exit', () => { clearTimeout(timer); reject(Error('Launch failed')) })
  })
  browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
  const shot = async (page, name, options = {}) => { await page.waitForTimeout(400); await page.screenshot({ path: `${folder}/${name}.png`, ...options }) }
  const open = async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    page.on('pageerror', (e) => { throw e })
    await page.goto(url)
    await page.waitForSelector('figure#map-panel svg')
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720]]) {
    const page = await open(width, height)
    await shot(page, `main-screen-${width}`)
    if (width === 1920) await shot(page, 'main-screen-1920-full', { fullPage: true })
    await page.close()
  }
  const phone = await open(390, 844)
  await shot(phone, 'main-screen-390', { fullPage: true })
  await phone.close()

  const page = await open(1920, 1080)
  await page.selectOption('#team', { index: 5 })
  await page.waitForSelector('p.counter')
  await shot(page, 'opponent-1920')
  await page.click('#self-1')
  await page.waitForSelector('#vary')
  await page.locator('#vary').scrollIntoViewIfNeeded()
  await shot(page, 'own-habits-vary-1920')
  await page.click('#lens-operator')
  await page.waitForSelector('#op-map-fig svg')
  await page.evaluate(() => scrollTo(0, 0))
  await shot(page, 'operator-1920')
  await shot(page, 'operator-1920-full', { fullPage: true })
  await page.locator('details.method summary').click()
  await page.locator('details.method').scrollIntoViewIfNeeded()
  await shot(page, 'how-to-read-1920')
  await page.emulateMedia({ media: 'print' })
  await shot(page, 'print-sheet', { fullPage: true })
  await page.close()
  console.log(`Evidence pictures written to ${folder}`)
} finally {
  await browser?.close()
  run.kill()
}
