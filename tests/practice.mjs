import assert from 'node:assert/strict'
import { checkIllustration } from './illustration.mjs'
import fs from 'node:fs/promises'

// Use the invented response throughout. Never record a restricted screen.
export async function checkAccess({page, cases, url}) {
  assert.equal(cases.kind, 'practice')
  await page.setViewportSize({ width: 1440, height: 950 })
  assert.match((await page.request.get(url + '/status')).headers()['cache-control'], /no-store/)
  for (const status of [404, 503]) {
    await page.route('**/cases', route => route.fulfill({ status }))
    await page.goto(url)
    await page.locator('#retry').waitFor()
    assert.equal(await page.locator('#print').count(), 0)
    await page.unroute('**/cases')
    await page.locator('#retry').click()
    await page.locator('#study').waitFor()
  }
  const fixture = { ...cases, kind: 'historical', report: {} }
  await page.route('**/cases', route => route.fulfill({ json: fixture }))
  await page.route('**/status', route => route.fulfill({ json: { kind: 'historical' } }))
  await page.goto(url)
  await page.locator('#study').waitFor()
  await page.unroute('**/cases')
  await page.unroute('**/status')
  // On a restored page the server can already have withdrawn access.
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await page.locator('.source').filter({ hasText: 'Invented data' }).waitFor()
  const next = await page.context().browser().newPage()
  try {
    await next.clock.install()
    await next.route('**/cases', route => route.fulfill({ json: fixture }))
    let checks = 0
    let hung = false
    await next.route('**/status', route => {
      checks++
      return hung ? route.abort('failed') : route.fulfill({ json: { kind: 'historical' } })
    })
    await next.goto(url)
    await next.locator('#study').waitFor()
    hung = true
    const before = checks
    await next.clock.fastForward(15100)
    await next.getByText('Offline.', {exact:false}).waitFor({ timeout: 7000 })
    assert.ok(checks > before)
    for (const media of ['screen','print']) {
      await next.emulateMedia({ media })
      assert.equal(await next.locator('#study, #print, .proof, .home-print, .queue, #plan').count(), 0)
      assert.equal(await next.locator('#updates').textContent(), '')
    }
  } finally {
    await next.close()
  }
}

async function verifyArt(page, url, art) {
  const data = await page.request.get(url + '/' + art)
  assert.equal(data.status(), 200)
  assert.match(data.headers()['content-type'], /^image\/svg\+xml/)
  let release
  const blocked = new Promise(resolve => { release = resolve })
  let complete
  const arrived = page.waitForRequest('**/' + art, { timeout: 5000 })
  const finished = new Promise(resolve => { complete = resolve })
  await page.route('**/' + art, async route => {
    await blocked
    await route.fulfill({ status: 404 })
    complete()
  })
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('#study').waitFor()
    await page.locator('.method summary').click()
    await page.locator('.method p').first().waitFor()
    await arrived
    release()
    await finished
    await page.locator('#reset').click()
  } finally {
    release()
    await page.unroute('**/' + art)
  }
  await page.waitForLoadState('load')
  assert.ok(await page.locator('#study').isVisible())
  await page.goto(url)
  await page.locator('#study').waitFor()
}

async function checkExpanded(page, folder) {
  const violations = await page.evaluate(async () => {
    const rules = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
    })
    return rules.violations.map(v => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])
  })
  await fs.writeFile(folder + '/expanded-accessibility.json', JSON.stringify(violations, null, 2))
  assert.deepEqual(violations, [])
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  assert.ok(await page.locator('#study').isVisible())
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
}

async function smallScreen({page, url, cases, browser}, exercise) {
  const long = structuredClone(cases)
  long.cards[0].team = 'Name'.repeat(22)
  long.cards[0].map = 'Map'.repeat(24)
  await page.route('**/cases', route => route.fulfill({json:long}))
  await page.setViewportSize({width: 320, height: 640})
  await page.goto(url)
  await page.locator('#study').waitFor()
  assert.ok((await page.locator('.setup-detail').innerText()).includes(long.cards[0].team))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.unroute('**/cases')
  const touch = await browser.newPage({isMobile: true, hasTouch: true, viewport:{width:390, height:844}})
  try {
    await touch.goto(url)
    await touch.locator('#study').waitFor()
    await exercise(touch)
    assert.ok(await touch.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  } finally {
    await touch.close()
  }
}

async function printSheet(page, folder, file) {
  await page.emulateMedia({media:'print'})
  assert.ok(await page.locator('.print-only').first().isVisible())
  assert.equal(await page.locator('button:visible, select:visible, .screen-only:visible').count(),0)
  await page.pdf({path:folder+'/'+file+'.pdf', format:'A4',printBackground:false})
  await page.emulateMedia({media:'screen'})
}

export async function checkPractice(args) {
  const {page, cases, url, folder} = args
  const field = name => page.locator(name)
  const choose = (name, value) => field(name).selectOption(value)
  const click = name => field(name).click()
  const values = () => field('.note b').allTextContents()
  await page.setViewportSize({width:1440, height:950})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await checkIllustration(page, url, folder)
  await verifyArt(page, url, 'copy-leaf.svg')
  assert.equal(cases.cards[0].map, 'Granary')
  assert.deepEqual(await values(),['D3','D3','H4','I10'])
  await field('#field').focus()
  await page.keyboard.press('Enter')
  assert.match(await field('#updates').textContent(), /75 usable origins/)
  await checkPositions(page)
  for (const mode of ['#opponent','#own','#field']) {
    await click(mode)
    await checkPositions(page)
    assert.equal(await field('.screen-only .grid').count(),1)
  }
  await click('#shift')
  assert.match(await field('.shifts').innerText(), /4 of 9 assignments lose the home lead/)
  assert.match(await field('.shifts').innerText(), /0 change the direction/)
  assert.match(await field('.shifts').innerText(), /column 4, row 5/)
  for (const [i, row] of cases.cards[0].checks.entries()) {
    await click('#check'+i)
    assert.equal(await field('#preview:focus').count(),1)
    assert.ok((await field('#preview').innerText()).includes(row.own + ' home, ' + row.other + ' field'))
    const delta = await field('.boundary').evaluate((el, sample) => {
      const bounds = el.offsetParent.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return Math.max(
        Math.abs(box.left - bounds.left - (sample.cell[0]+sample.shift[0]) * bounds.width/12),
        Math.abs(bounds.bottom - box.bottom - (sample.cell[1]+sample.shift[1]) * bounds.height/12))
    },row)
    assert.ok(delta < 1.1,'Shifted outline drift: '+delta)
  }
  await click('#nextCheck')
  assert.match(await field('#preview').innerText(), /Original/)
  await click('#previousCheck')
  assert.match(await field('#preview').innerText(), /9\/9/)
  await click('.notes details summary')
  await click('.method summary')
  await checkExpanded(page,folder)
  await page.screenshot({path:folder+'/overlay.png',fullPage:true})
  await click('#opponent')
  assert.equal(await field('.boundary').count(),0)
  assert.match(await field('.notes').innerText(), /J11 \(6\/25\)/)
  assert.match(await field('.comparison').innerText(), /4\/25/)
  await click('#check3')
  assert.equal(await field('#field').getAttribute('aria-pressed'),'true')
  await click('#showPlan')
  assert.equal(await field('#count:focus').count(),1)
  await click('#cD3')
  assert.deepEqual(await values(),['H4','I10','H4','G8'])
  await click('#cD3')
  const picks = ['D3','G8','H4','I10']
  for (const [i,pick] of picks.entries()) await choose('#rep'+i,pick)
  assert.deepEqual(await values(),picks)
  assert.match(await field('#plan').innerText(),/Best possible maximum with your fixed choices · 15\./)
  assert.match(await field('#plan').innerText(),/15\/31 \(48.4%\) versus 19\/31/)
  await field('#study').focus()
  page.once('dialog',d=>d.dismiss())
  await choose('#study','1')
  assert.deepEqual(await values(),picks)
  assert.equal(await field('#study:focus').count(),1)
  await click('#opponent')
  await printSheet(page,folder,'coach-four')
  await page.screenshot({path:folder+'/coach-four.png',fullPage:true})
  await page.emulateMedia({media:'print'})
  assert.match(await field('.print-key').innerText(),/home leader/)
  assert.equal(await field('.home-print .lead b').innerText(),'15')
  assert.equal(await field('.boundary,.home-print i').count(),0)
  assert.ok(!(await field('#app').innerText()).includes('Ibis'))
  await page.emulateMedia({media:'screen'})
  await click('#clear')
  assert.equal(await field('#opponent').getAttribute('aria-pressed'),'true')
  for(const n of ['1','6']) {
    await choose('#count',n)
    await printSheet(page,folder,'slots-'+n)
  }
  await click('#clear')
  for (const k of picks) await click('#c'+k)
  assert.equal(await field('.note').count(),0)
  assert.match(await field('#plan').innerText(),/No approved alternatives/)
  const checkCard = async (title, action, print) => {
    assert.equal(await field('#plan h2').innerText(), title)
    assert.equal(await field('#showPlan').textContent(), action + ' ↓')
    assert.equal(await field('#print').innerText(), print)
    assert.ok((await field('#updates').textContent()).includes(title))
    assert.ok(await field('#count').isVisible())
    assert.ok(await field('#cD5').isVisible())
    await page.emulateMedia({media:'print'})
    assert.equal(await field('#plan h2').innerText(),title)
    assert.ok(await field('#plan h2').isVisible())
    await page.emulateMedia({media:'screen'})
  }
  await checkCard('Observation card', 'Review observations', 'Print observations')
  await click('#showPlan')
  assert.equal(await field('#count:focus').count(),1)
  await printSheet(page,folder,'no-approvals')
  await click('#cD5')
  assert.match(await field('#plan').innerText(),/No improvement/)
  assert.deepEqual(await values(),Array(4).fill('D5'))
  await checkCard('Repeat D5 only', 'Repeat D5 · 4 reps', 'Print repeat plan')
  await printSheet(page,folder,'repeat-d5')
  // An approved alternative is irrelevant if every slot is fixed to D5.
  await click('#cD3')
  for (let i=0;i<4;i++) await choose('#rep'+i,'D5')
  await checkCard('Repeat D5 only', 'Repeat D5 · 4 reps', 'Print repeat plan')
  await choose('#rep1','D3')
  await checkCard('Rehearse an alternative', 'Plan 4 reps', 'Print card')
  page.once('dialog',d=>d.accept())
  await choose('#study','3')
  assert.match(await field('.notes').innerText(),/16 of 20 usable origins/)
  assert.match(await field('.comparison').innerText(),/0\/45/)
  assert.match(await field('main').innerText(), /The original grid stays fixed/)
  await choose('#study','4')
  await click('#shift')
  assert.doesNotMatch(await field('.shifts').innerText(),/field counts/)
  assert.equal(await field('#showPlan').textContent(), 'Review observations ↓')
  assert.equal(await field('#print').innerText(), 'Print observations')
  await printSheet(page,folder,'observation')
  await smallScreen(args,async touch=>{
    await touch.locator('#field').tap()
    await checkPositions(touch)
    await touch.locator('#shift').tap()
    await touch.locator('#nextCheck').tap()
    assert.match(await touch.locator('#preview').innerText(),/Horizontal/)
    await touch.locator('#showPlan').tap()
    await touch.locator('#cD3').tap()
    assert.deepEqual(await touch.locator('.note b').allTextContents(),['H4','I10','H4','G8'])
  })
}

async function checkPositions(page) {
  const deltas = await page.locator('.screen-only .chart').evaluate(chart=>{
    const measure = () => {
      const x = [...chart.querySelectorAll('.axis.x span')].map(e=>e.getBoundingClientRect())
      const y = [...chart.querySelectorAll('.axis.y span')].map(e=>e.getBoundingClientRect())
      return [...chart.querySelectorAll('.sq')].map((el,i)=>{
        const col=x[i%12], row=y[Math.floor(i/12)]
        const rect=el.getBoundingClientRect()
        const mark=el.querySelector('i')?.getBoundingClientRect()
        const label=el.querySelector('b')
        if (mark && label.textContent && mark.right > label.getBoundingClientRect().left) return 1000+i
        return Math.max(
          Math.abs(rect.left + rect.width/2 - col.left - col.width/2),
          Math.abs(rect.top + rect.height/2 - row.top - row.height/2))
      })
    }
    const values=[]
    for(const ms of [0,100,200]) {
      document.getAnimations().forEach(a=>{a.pause();a.currentTime=ms})
      values.push(Math.max(...measure()))
    }
    document.getAnimations().forEach(a=>a.finish())
    return values
  })
  assert.ok(deltas.every(n=>n<1),'Grid alignment or ring overlap: '+deltas.join(','))
}
