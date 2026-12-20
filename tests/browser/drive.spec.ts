import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function downloadCard(page: Page) {
  const save = page.getByRole('button', { name: 'Save both recorded drives as a PNG' })
  await expect(save).toBeInViewport()
  const download = page.waitForEvent('download')
  await save.click()
  const file = await download
  expect(file.suggestedFilename()).toBe('kohra-two-drives.png')
  const bytes = await readFile(await file.path())
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1350])
  return bytes
}

test('the play menu fits short and narrow screens and closes overlays with Escape', async ({
  page,
}) => {
  await page.goto('/')
  const play = page.getByRole('navigation', { name: 'Play' })
  await expect(play.getByRole('button', { name: 'Host a drive' })).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
  const title = page.getByRole('heading', { name: 'Kohra' })
  await title.getByRole('img').evaluate((image: HTMLImageElement) => image.decode())
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(play.getByRole('button').first()).toHaveAccessibleName(
      width === 320 ? 'Join room' : 'Host a drive',
    )
    await expect(title).toBeInViewport({ ratio: 1 })
    for (const name of ['Host a drive', 'Join room', 'Drive solo', 'Host daily road trip']) {
      await expect(play.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    }
  }
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  const join = play.getByRole('button', { name: 'Join room' })
  await expect(join).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Room code')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(join).toBeFocused()
  for (const name of ['How to play', 'Join room', 'Host a drive']) {
    await page.getByRole('button', { name }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(play).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(play).toBeVisible()
  }
})

test('solo keyboard, pause, stop, replay and retry', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByText('Built on AWS').click()
  const stack = page.getByRole('dialog', { name: 'Built on AWS' })
  await expect(stack).toContainText('Verified Permissions')
  await expect(stack.getByRole('img')).toHaveAttribute('aria-label', /DynamoDB/)
  await expect(stack).toContainText('local relay')
  await stack.getByLabel('Close', { exact: true }).click()
  await expect(stack).toBeHidden()
  await page.getByText('Drive solo').click()
  await expect(page.locator('.notice')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Paused')).toBeVisible()
  await page.getByText('Resume').click()
  await page.keyboard.down('Space')
  await expect(page.getByText('Accelerate to continue')).toBeVisible()
  await page.keyboard.up('Space')
  await page.keyboard.down('w')
  await expect(page.locator('.speed span')).toHaveText(/^(4[5-9]|5[0-5])$/)
  await page.keyboard.up('w')
  await page.getByText('Brake now').waitFor({ timeout: 58000 })
  await page.keyboard.down('Space')
  await expect(page.getByText('Stopped in time')).toBeVisible()
  await page.keyboard.up('Space')
  await page.getByRole('button', { name: 'Stop or hit?' }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('.guessDetails strong')).toBeVisible()
  await page.getByLabel('Replay prediction').click()
  await expect(page.locator('.guessDetails strong')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.prediction')).toBeHidden()
  await page.getByLabel(/What if ·/).fill('95')
  await expect(page.locator('.alt .bad')).toBeVisible()
  await page.getByLabel('Replay both').click()
  await page.getByLabel('Pause replay').click()
  await page.getByLabel('Replay time').fill('0')
  await expect(page.locator('.transport output')).toHaveText('0.00 s')
  await page.getByLabel('Play replay').click()
  await expect(page.locator('.transport output')).not.toHaveText('0.00 s')
  await page.getByText('Watch in 3D').click()
  await expect(page.getByLabel('3D braking replay')).toBeVisible()
  await page.getByLabel('Replay time').fill('1')
  await expect(page.locator('.transport output')).toHaveText('1.00 s')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.filmView.other')).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(page.locator('.alt .bad')).toBeVisible()
  await page.getByText('New road').click()
  await expect(page.locator('.count')).toBeVisible()
  expect(errors).toEqual([])
})

test('co-op host, code and link join, navigator control and shared crash', async ({
  browser,
  page,
}) => {
  test.setTimeout(170000)
  const resultsSent: number[] = []
  const receipts: number[] = []
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/room')) return
    socket.on('framesent', ({ payload }) => {
      const msg = JSON.parse(String(payload))
      if (msg.type === 'state' && msg.data.phase === 'result') resultsSent.push(msg.seq)
    })
    socket.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(String(payload))
      if (msg.type === 'prediction') receipts.push(msg.seq)
    })
  })
  const requests: unknown[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/review')) requests.push(request.postDataJSON())
  })
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await guest.goto('/')
  await guest.getByText('Join room').tap()
  await guest.getByLabel('Room code').fill('000-000')
  await expect(guest.getByLabel('Room code')).toHaveValue('000000')
  await guest.getByRole('dialog').getByRole('button', { name: 'Join room' }).tap()
  await expect(guest.getByRole('alert')).toContainText('not found')
  await expect(guest.getByLabel('Room code')).toBeFocused()
  await page.goto('/')
  await page.getByText('Host a drive').click()
  await expect(page.locator('.code')).toHaveText(/^\d{6}$/)
  const code = await page.locator('.code').innerText()
  await expect(page.locator('.inviteLink a')).toHaveAttribute(
    'href',
    new RegExp('\\?room=' + code + '$'),
  )
  await guest.keyboard.type(code)
  await expect(guest.getByLabel('Room code')).toHaveValue(code)
  await expect(guest.getByRole('alert')).toBeHidden()
  await guest.getByRole('dialog').getByRole('button', { name: 'Join room' }).tap()
  await expect(guest.getByText("You're connected")).toBeVisible()
  await expect(page.getByText('Navigator linked')).toBeVisible()
  await expect(page.locator('.code')).toHaveCount(0)
  await guest.setViewportSize({ width: 568, height: 320 })
  await expect(guest.getByText('Test “Slow down”')).toBeInViewport({ ratio: 1 })
  await guest.getByText('Test “Slow down”').tap()
  await expect(guest.getByText('Practice call sent')).toBeDisabled()
  await expect(page.getByText('Practice call received')).toBeVisible()
  const third = await browser.newPage({ viewport: { width: 335, height: 620 } })
  const highwayLoads: string[] = []
  third.on('request', (request) => {
    if (request.url().includes('/highway-') || request.url().includes('/three-'))
      highwayLoads.push(request.url())
  })
  await third.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, canvas, args) {
        if (args[0] === 'webgl2') document.documentElement.dataset.webgl = 'requested'
        return Reflect.apply(target, canvas, args)
      },
    })
  })
  await third.goto('/?room=' + code)
  await expect(third.getByRole('alert')).toContainText('already')
  await page.getByText('Start drive').click()
  await expect(page.locator('.notice')).toBeVisible()
  await expect(guest.locator('.forecast')).toContainText('10.7 m clear')
  await expect(page.locator('.call')).toHaveCount(0)
  await guest.getByRole('button', { name: 'Bend right' }).tap()
  await expect(page.locator('.call')).toHaveText('Bend right')
  await expect(guest.locator('.forecast')).toContainText('17.3 m short', { timeout: 30000 })
  await expect(guest.getByText('Slow down', { exact: true })).toBeInViewport({ ratio: 1 })
  await guest.getByText('Slow down', { exact: true }).tap()
  await expect(page.locator('.call')).toContainText('Slow down')
  await guest.close()
  await expect(page.locator('.paired')).toContainText('Rejoin')
  // Hold back a real approach update until after the result arrives.
  let delayed = false
  await third.routeWebSocket(/\/room$/, (phone) => {
    const server = phone.connectToServer()
    let late: string | undefined
    server.onMessage((frame) => {
      const msg = JSON.parse(frame.toString())
      if (msg.type === 'state' && msg.data.phase === 'drive' && !late && !delayed) {
        late = frame.toString()
        return
      }
      phone.send(frame)
      if (msg.type === 'state' && msg.data.phase === 'result' && late) {
        phone.send(late)
        delayed = true
        late = undefined
      }
    })
  })
  await third.goto('/?room=' + code)
  await expect(third.locator('.map')).toBeVisible()
  await expect(page.locator('.paired')).toContainText('Linked')
  await expect(page.getByText('Collision')).toBeVisible({ timeout: 55000 })
  await expect(third.getByText('Collision')).toBeVisible()
  expect(delayed).toBe(true)
  for (const player of [page, third]) {
    await expect(player.locator('.radioLog')).toContainText('Slow down')
    await expect(player.locator('.radioLog')).toContainText('s before sight')
    await expect(player.locator('.radioLog')).toContainText('70 → 70 km/h')
  }
  await page.getByText('Try a 1 s delay in the comparison').click()
  await expect(page.locator('.comparison')).toContainText('Hypothetical brake')
  await expect(page.locator('.alt .good')).toHaveText('6.8 m clear')
  await expect(page.locator('.lane:not(.alt) .bad')).toHaveText('Impact at 70 km/h')
  await expect(third.locator('.comparison')).toContainText('Neither car brakes')
  await page.getByText('Restore no brake input').click()
  await expect(page.locator('.alt .bad')).toHaveText('Impact at 50 km/h')
  await third.getByText('Try a 1 s delay in the comparison').click()
  await third.getByText('Play on driver’s screen').click()
  await expect(page.getByLabel('3D braking replay')).toBeVisible()
  await expect(page.locator('.filmTop')).toContainText('Second car brakes after 1 s')
  await expect(page.locator('.filmView.other')).toContainText('6.8 m clear')
  await expect(page.locator('.collision')).toContainText('70 km/h')
  await third.getByLabel('Cedar room activity').click()
  await expect(third.getByRole('dialog')).toContainText('post-drive-comparison')
  await expect(third.getByRole('dialog')).toContainText('early-warning')
  await third.getByText('Try to publish the driver’s result').click()
  await expect(third.locator('.decision.denied')).toContainText(
    'Navigator tried to publish a result',
  )
  await expect(third.getByText('Request refused by Cedar')).toBeDisabled()
  await third.getByLabel('Close activity').click()
  await page.getByLabel('Back to debrief').click()
  await expect(page.locator('.auditButton.refused')).toBeVisible()
  // Both devices use the same challenge. A locked pick is hidden from the
  // opposite seat until that player makes an independent choice.
  await third.getByRole('button', { name: 'Stop or hit?' }).click()
  await expect(third.locator('.prediction')).toContainText('hypothetical one-second delay')
  await expect(third.getByRole('button', { name: 'Hit', exact: true })).toBeInViewport({ ratio: 1 })
  await third.getByRole('button', { name: 'Hit', exact: true }).click()
  await expect.poll(() => receipts.length).toBe(1)
  expect(resultsSent).toEqual(receipts)
  await expect(page.getByRole('button', { name: 'Your turn' })).toBeVisible()
  await page.getByRole('button', { name: 'Your turn' }).click()
  await expect(page.locator('.lockedPicks')).toHaveCount(0)
  await expect(page.locator('.prediction')).toContainText('Navigator has chosen')
  expect(await page.locator('.guessNumbers').textContent()).toBe(
    await third.locator('.guessNumbers').textContent(),
  )
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('.lockedPicks')).toContainText('NavigatorHit')
  await expect(third.locator('.lockedPicks')).toContainText('DriverStop')
  for (const player of [page, third]) {
    await expect(player.locator('.guessDetails strong')).toBeVisible()
    await player.getByLabel('Close prediction').click()
  }
  expect(await page.locator('.guessDetails strong').textContent()).toEqual(
    await third.locator('.guessDetails strong').textContent(),
  )
  expect(requests).toEqual([{ speed: 70 / 3.6, visibility: 40, reaction: null }])
  await page.getByRole('button', { name: /Second chance/ }).click()
  await expect(third.getByText('Second chance')).toBeVisible()
  await expect(page.locator('.notice')).toBeVisible()
  await page.keyboard.down('Space')
  await expect(page.locator('.speed span')).toHaveText(/^4[0-9]$/)
  await page.keyboard.up('Space')
  await page.getByText('Brake now').waitFor({ timeout: 65000 })
  await page.keyboard.press('Space')
  await expect(page.getByText('Stopped in time')).toBeVisible()
  for (const player of [page, third]) {
    await expect(player.getByRole('button', { name: 'Both drives' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(player.getByRole('button', { name: 'Stop or hit?' })).toBeVisible()
    await expect(player.locator('.brakeTimes')).toContainText('No brake')
    await expect(player.locator('.radioLog')).toHaveCount(0)
    await expect(player.locator('.alt .bad')).toContainText('Impact at 70 km/h')
  }
  await third.setViewportSize({ width: 320, height: 670 })
  await third.evaluate(() => document.fonts.ready)
  const phoneCard = await downloadCard(third)
  await page.getByRole('button', { name: 'What if' }).click()
  await page.getByLabel(/What if ·/).fill('85')
  // The driver has adjusted a hypothetical speed. The two PNGs still match.
  expect(phoneCard.equals(await downloadCard(page))).toBe(true)
  await third.getByText('Play on driver’s screen').click()
  await expect(page.locator('.filmTop')).toContainText('Two recorded drives')
  await expect(page.locator('.other .filmTitle')).toContainText('No brake')
  await page.getByLabel('Back to debrief').click()
  await expect(page.locator('.alt .bad')).toHaveText('Impact at 70 km/h')
  expect(resultsSent).toHaveLength(2)
  expect(requests).toHaveLength(2)
  expect(Object.keys(requests[1] as object).sort()).toEqual(['reaction', 'speed', 'visibility'])
  await page.getByLabel('Main menu').click()
  await expect(third.getByRole('alert')).toContainText('closed')
  expect(highwayLoads).toEqual([])
  await expect(third.locator('html')).not.toHaveAttribute('data-webgl', 'requested')
  await third.getByLabel('Close room').click()
  await expect(third.getByText('Drive solo')).toBeEnabled()
  await expect(third.locator('html')).toHaveAttribute('data-webgl', 'requested')
  expect(highwayLoads.length).toBeGreaterThan(0)
  await third.close()
})

test('replay API accepts a valid run, rejects malformed telemetry and stays offline by default', async ({
  page,
}) => {
  await page.goto('/')
  const results = await page.evaluate(async () => {
    const post = (speed: number) =>
      fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speed, visibility: 40, reaction: 1 }),
      })
    const good = await post(70 / 3.6)
    return [good.status, await good.json(), (await post(-3)).status]
  })
  expect(results).toEqual([200, { source: 'local', lesson: 'entry' }, 400])
})

test('driver can mute, rotate and release overlapping brake inputs', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByLabel('Enable sound').tap()
  await page.getByText('Drive solo').tap()
  await expect(page.locator('.count')).toBeVisible()
  await page.keyboard.down('Space')
  await expect(page.locator('.brake')).toHaveClass(/held/)
  await expect(page.locator('.notice')).toBeVisible()
  await expect(page.locator('.speed span')).toHaveText(/^6[0-8]$/)
  await page.keyboard.up('Space')
  await expect(page.locator('.brake')).not.toHaveClass(/held/)
  await page.getByLabel('Mute').tap()
  await expect(page.getByLabel('Enable sound')).toBeVisible()
  await page.keyboard.down('Space')
  await page.keyboard.down('s')
  await page.keyboard.up('Space')
  const brake = page.locator('.brake')
  await expect(brake).toHaveClass(/held/)
  await page.keyboard.up('s')
  await expect(brake).not.toHaveClass(/held/)
  await page.setViewportSize({ width: 844, height: 390 })
  await brake.tap()
  await expect(brake).not.toHaveClass(/held/)
  await page.locator('.gas').hover()
  await page.mouse.down()
  await expect(page.locator('.gas')).toHaveClass(/held/)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText('Paused')).toBeVisible()
  await page.mouse.up()
  await page.getByText('Resume').tap()
  await expect(page.locator('.gas')).not.toHaveClass(/held/)
  expect(errors).toEqual([])
  await page.close()
})
