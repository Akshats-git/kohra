import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'

test('two players call signs, change lanes, swap seats and rematch', async ({
  page: driver,
  browser,
}) => {
  test.setTimeout(210000)
  const guide = await browser.newPage({ viewport: { width: 360, height: 720 }, hasTouch: true })
  const errors: string[] = []
  for (const p of [driver, guide]) {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  }
  const save = async (p: Page, name: string) => {
    if (process.env.KOHRA_STILLS)
      await p.screenshot({ path: '.build/trip-' + name + '.jpg', quality: 95 })
  }
  const step = async (n: number) => {
    for (let j = 0; j < n; j++) await driver.clock.fastForward(100)
  }
  await driver.clock.install({ time: new Date('2026-12-19T20:00:00+05:30') })
  await driver.clock.pauseAt(new Date('2026-12-19T20:00:01+05:30'))
  await driver.goto('/')
  await driver.getByRole('button', { name: /Host daily road trip/ }).click()
  const daily = await driver.locator('.dailyRoute b').textContent()
  expect(daily).toMatch(/^[A-Z]{2}[0-9]{2}$/)
  await expect(driver.getByRole('dialog')).toContainText('Daily road trip · ' + daily)
  const code = await driver.locator('.code').innerText()
  await guide.goto('/?room=' + code)
  await expect(guide.getByText("You're connected")).toBeVisible()
  await expect(driver.getByRole('button', { name: /Road trip/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(driver.getByLabel('Route code')).toHaveValue(daily!)
  await driver.getByLabel('Route code').fill('DL4')
  await expect(driver.getByText('Start road trip')).toBeDisabled()
  await driver.getByLabel('Route code').fill('dl44')
  await driver.clock.fastForward(250)
  await save(driver, 'lobby')
  await driver.getByText('Start road trip').click()
  let challenge = ''
  const screens = [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
    { width: 390, height: 844 },
  ]
  for (let leg = 0; leg < 3; leg++) {
    await expect(guide.locator('.secretSign')).toBeVisible()
    await driver.clock.fastForward(3000)
    await step(3)
    if (leg === 0) {
      await driver.keyboard.press('Escape')
      await expect(guide.getByText('Paused by driver')).toBeVisible()
      await driver.getByText('Resume').click()
      for (const size of screens) {
        await guide.setViewportSize(size)
        await save(guide, 'phone' + size.width)
        await expect(guide.getByText('Slow down', { exact: true })).toBeInViewport()
        await driver.setViewportSize(size)
        await step(1)
        await expect(driver.locator('.wheel')).toHaveCount(0)
        await expect(driver.locator('.lanePair button').first()).toBeInViewport({ ratio: 1 })
        await expect(driver.locator('.lanePair button').last()).toBeInViewport({ ratio: 1 })
        await save(driver, 'car' + size.width)
      }
      await guide.setViewportSize({ width: 360, height: 720 })
      await driver.setViewportSize({ width: 912, height: 720 })
    }
    for (let gate = 0; gate < 2; gate++) {
      await expect(guide.locator('.clue .between')).toContainText('Gate ' + (gate + 1))
      const call = await guide.locator('.secretSign strong').innerText()
      const [instruction, name] = call.split(' ')
      const choices = driver.locator('.lanePair button')
      await expect(choices).toHaveCount(2)
      const take = instruction.toLowerCase() === 'take'
      const left =
        (await choices.first().innerText()).toLowerCase().includes(name.toLowerCase()) === take
      if (!gate) {
        await guide.locator('.clue button').tap()
        await expect(driver.locator('.call')).toHaveText(new RegExp(call, 'i'))
        await driver.keyboard.press(left ? 'a' : 'd')
      } else {
        await choices.nth(left ? 0 : 1).click()
      }
      await expect(choices.nth(left ? 0 : 1)).toHaveAttribute('aria-pressed', 'true')
      await step(9)
      await save(driver, leg + '-gate' + gate)
      await save(guide, leg + '-clue' + gate)
      for (let j = 0; j < 55 && (await driver.locator('.lanePicker').isVisible()); j++)
        await step(1)
      await expect(driver.locator('.laneResult')).toContainText('Correct +1')
      await save(driver, leg + '-win' + gate)
      if (!gate) {
        await step(24)
      }
    }
    await driver.keyboard.down('Space')
    await step(12)
    await driver.keyboard.up('Space')
    await save(guide, leg + '-fog')
    for (let j = 0; j < 165 && !(await driver.getByText('Brake now').isVisible()); j++)
      await step(1)
    await expect(driver.getByText('Brake now')).toBeVisible()
    await step(6)
    await driver.keyboard.press('Space')
    await step(15)
    await save(driver, leg + '-hazard')
    await step(25)
    await expect(driver.locator('.ticket')).toBeVisible()
    await expect(guide.locator('.ticket')).toBeVisible()
    await expect(driver.locator('.tripTable .stamped')).toHaveCount(leg + 1)
    await expect(guide.locator('.tripTable')).toHaveText(
      (await driver.locator('.tripTable').textContent())!,
    )
    await expect(driver.locator('.tripTitle strong')).toHaveText((leg + 1) * 4 + '/12')
    await save(driver, leg + '-ticket')
    await save(guide, leg + '-ticket-mobile')
    if (leg === 2) {
      await expect(driver.locator('.routePlace')).toContainText(
        process.env.KOHRA_URL ? /First finish today|#1 of/ : 'First finish today',
      )
      await expect(guide.locator('.routePlace')).toContainText('Best 12/12')
      await expect(driver.locator('.tripNext .main')).toContainText('Replay DL44')
      const cards = await Promise.all(
        [driver, guide].map(async (page) => {
          await expect(page.locator('.ticketCode')).toHaveText('Route · DL44')
          const file = page.waitForEvent('download')
          await page.getByText('Save postcard').click()
          const card = await file
          expect(card.suggestedFilename()).toBe('kohra-DL44.png')
          if (process.env.KOHRA_STILLS && page === guide) await card.saveAs('work/kohra-DL44.png')
          const bytes = await readFile(await card.path())
          expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1350])
          return bytes
        }),
      )
      expect(cards[0].equals(cards[1])).toBe(true)
      // Intercept native share without opening an external app.
      await guide.evaluate(() => {
        Object.defineProperty(navigator, 'share', {
          value: async (data: ShareData) => {
            document.body.dataset.challenge = data.url
          },
        })
      })
      await guide.getByRole('button', { name: 'Share route challenge' }).tap()
      challenge = (await guide.locator('body').getAttribute('data-challenge'))!
      expect(challenge).toBe(new URL('/?route=DL44&target=12', driver.url()).href)
    }
    await driver.locator('.ticket .main').click()
  }
  await expect(driver.getByText('Leg 1 · Murthal')).toBeVisible()
  await expect(guide.locator('.secretSign')).toBeVisible()
  await guide.getByRole('button', { name: 'Leave room' }).tap()
  await expect(driver.getByText(/Reconnect the phone/)).toBeVisible()
  await expect(driver.getByText('Resume')).toBeDisabled()
  await guide.goto('/?room=' + code)
  await expect(guide.getByText('Paused by driver')).toBeVisible()
  await driver.getByText('Resume').click()
  await step(2)
  await expect(guide.locator('.clue button')).toBeEnabled()
  expect(errors).toEqual([])
  await guide.close()
  await driver.goto(challenge)
  await expect(driver.getByText('Match 12/12', { exact: false })).toBeVisible()
  await driver.getByRole('button', { name: 'Host DL44' }).click()
  await expect(driver.getByRole('dialog')).toContainText('Match 12/12 · DL44')
  await expect(driver.locator('.code')).toHaveText(/^\d{6}$/)
  const fresh = await driver.locator('.code').innerText()
  const friend = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await friend.goto('/?room=' + fresh)
  await expect(driver.getByLabel('Route code')).toHaveValue('DL44')
  await expect(driver.getByText('Start road trip')).toBeEnabled()
  await friend.close()
  expect(errors).toEqual([])
})
