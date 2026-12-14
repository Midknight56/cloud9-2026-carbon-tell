import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import { checkIllustration } from './illustration.mjs'

const origin = 'http://127.0.0.1:' + process.argv[2]
const out = process.argv[3]
const browser = await chromium.launch({headless:true, args:['--disable-gpu']})
try {
  const page = await browser.newPage({viewport:{width:1440,height:950}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    if (!route.request().url().startsWith(origin+'/')) {
      errors.push('Unexpected network dependency')
      return route.abort()
    }
    return route.continue()
  })
  const study = page.locator('#study')
  const data = await (await page.request.get(origin+'/cases')).json()
  assert.equal(data.kind,'practice')
  const artwork = await page.request.get(origin+'/copy-leaf.svg')
  assert.equal(artwork.status(),200)
  assert.match(artwork.headers()['content-type'],/^image\/svg\+xml/)
  for (const [i, card] of data.cards.entries()) {
    await page.goto(origin+'/?case='+i)
    await study.waitFor({timeout:5000})
    assert.equal(await study.inputValue(), String(i))
    assert.ok((await page.locator('main').innerText()).includes(card.map))
    assert.match(await page.locator('.source').innerText(), /invented data/i)
    assert.ok(Number.isSafeInteger(card.rosterNumber))
    assert.ok((await page.locator('.title p').innerText()).includes('Roster '+card.rosterNumber))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1))
  }
  const artFolder = out+'/extracted-art'
  await fs.mkdir(artFolder,{recursive:true})
  await checkIllustration(page,origin,artFolder)
  await page.locator('#reset').click()
  await page.locator('#field').click()
  await page.locator('#shift').click()
  assert.equal(await page.locator('.shifts tbody tr').count(),9)
  await page.locator('#opponent').click()
  for (const [i,name] of ['D3','G8','H4','I10'].entries()) {
    await page.locator('#rep'+i).selectOption(name)
  }
  assert.deepEqual(await page.locator('.note b').allTextContents(),['D3','G8','H4','I10'])
  await page.emulateMedia({media:'print'})
  assert.equal(await page.locator('button:visible, select:visible').count(),0)
  await page.pdf({path:out+'/extracted.pdf',format:'A4', printBackground:false})
  await page.emulateMedia({media:'screen'})
  await page.locator('#clear').click()
  for (const k of ['D3','H4','G8','I10']) await page.locator('#c'+k).uncheck()
  assert.equal(await page.locator('#plan h2').innerText(),'Observation card')
  await page.locator('#cD5').check()
  assert.equal(await page.locator('#plan h2').innerText(),'Repeat D5 only')
  await page.route('**/cases', route => route.fulfill({status:503}))
  await page.reload()
  await page.locator('#retry').waitFor({timeout:5000})
  assert.equal(await page.locator('#print').count(),0)
  await page.unroute('**/cases')
  await page.locator('#retry').click()
  await study.waitFor({timeout:5000})
  assert.deepEqual(errors,[])
  console.log(data.cards.length+' extracted presets, illustration, print and recovery passed')
} finally {
  await browser.close()
}
