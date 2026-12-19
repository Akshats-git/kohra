// Record two actual clients of the local relay. The browser clocks advance one
// frame at a time so a slow software renderer doesn't speed up the reaction.
import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const fps = 24
const output = 'work/kohra-rehearsal.mp4'
execFileSync('ffmpeg', ['-version'])
process.env.KOHRA_REVIEW_ARN = ''
// KOHRA_URL records the deployed stack (CloudFront, API Gateway, Lambda, Verified
// Permissions, Bedrock). Without it, the local relay and Cedar engine are used.
const cloud = process.env.KOHRA_URL
const server = cloud
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4492, strictPort: true } })
const base = cloud ? cloud.replace(/\/?$/, '/') : server.resolvedUrls.local[0]
const frames = await mkdtemp(join(tmpdir(), 'kohra-'))
let browser

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  })
  const driver = await browser.newPage({ viewport: { width: 912, height: 720 } })
  const guide = await browser.newPage({ viewport: { width: 360, height: 720 }, hasTouch: true })
  const clients = [driver, guide]
  for (const page of clients) {
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => console.error(e))
    const start = new Date('2026-12-18T20:00:00+05:30')
    await page.clock.install({ time: start })
    await page.clock.pauseAt(new Date(start.getTime() + 1000))
  }
  await mkdir('work', { recursive: true })
  await driver.goto(base)
  await expect(driver.getByText('Host a drive')).toBeEnabled()
  await driver.evaluate(() => document.fonts.ready)
  await driver.clock.fastForward(150)
  await driver.screenshot({ path: 'work/menu.jpg', quality: 96 })
  await driver.setViewportSize({ width: 1280, height: 860 })
  await driver.getByText('Built on AWS').click()
  await driver.locator('.archScroll').screenshot({ path: 'work/architecture.png' })
  await driver.getByLabel('Close', { exact: true }).click()
  await driver.setViewportSize({ width: 912, height: 720 })
  await driver.getByText('Host a drive').click()
  const code = await driver.locator('.code').innerText()
  await guide.goto(base + '?room=' + code)
  await expect(guide.getByText("You're connected")).toBeVisible()
  await Promise.all(clients.map((p) => p.evaluate(() => document.fonts.ready)))
  const ms = (i) => Math.round((i * 1000) / fps)
  let frame = 0
  async function capture() {
    await Promise.all(
      clients.map((p, index) =>
        p.screenshot({
          path: join(frames, index + '-' + String(frame).padStart(4, '0') + '.jpg'),
          quality: 94,
        }),
      ),
    )
    if (frame % (fps * 4) === 0) console.log('Recorded', frame / fps, 'seconds')
    frame++
  }
  async function step(i) {
    await Promise.all(clients.map((p) => p.clock.fastForward(ms(i + 1) - ms(i))))
  }
  const lobby = 5 * fps
  for (let i = 0; i < lobby; i++) {
    if (i === 2 * fps) {
      await guide.getByText('Test “Slow down”').tap()
      await expect(driver.getByText('Practice call received')).toBeVisible()
    }
    await step(i)
    await capture()
  }

  // First attempt: keep cruising until the truck is visible. Tap the brake
  // after one simulated second, then opt into the same road from the results.
  await driver.getByText('Start drive').click()
  await expect(guide.locator('.map')).toBeVisible()
  let firstSight = -1,
    crash = -1
  for (let i = 0; i < fps * 32; i++) {
    if (firstSight !== -1 && frame === firstSight + fps + 1) await driver.keyboard.press('Space')
    await step(i)
    if (firstSight === -1 && (await driver.getByText('Brake now').isVisible())) firstSight = frame
    if (crash === -1 && (await driver.locator('.report').isVisible())) crash = frame
    await capture()
    if (crash !== -1 && frame >= crash + 4 * fps) break
  }
  await expect(driver.locator('.outcome .bad')).toHaveText('Impact at 47 km/h')
  await expect(driver.locator('.radioLog')).toHaveCount(0)
  await driver.getByRole('button', { name: /Second chance/ }).click()
  await expect(guide.getByText('Second chance')).toBeVisible()
  const retry = frame

  let sawTruck = -1,
    finished = -1
  for (let i = 0; i < fps * 55; i++) {
    // A real Slow down call, a short pedal hold, then brake one simulation
    // second after the first visible truck frame. No game state is injected.
    if (i === 5 * fps) {
      await expect(guide.locator('.forecast')).toContainText('10.7 m clear')
      await guide.getByRole('button', { name: 'Bend right' }).tap()
      await expect(driver.locator('.call')).toHaveText('Bend right')
    }
    if (i === 10 * fps) {
      await expect(guide.locator('.forecast')).toContainText('17.3 m short')
      await guide.getByRole('button', { name: 'Slow down' }).tap()
      await expect(driver.locator('.call')).toHaveText('Slow down')
    }
    if (i === 10.5 * fps) await driver.keyboard.down('Space')
    if (i === 10.5 * fps + 27) await driver.keyboard.up('Space')
    if (sawTruck !== -1 && i === sawTruck + fps + 1) await driver.keyboard.press('Space')
    if (finished !== -1) {
      const offset = i - finished
      if (offset === 4 * fps) {
        const card = guide.waitForEvent('download')
        await guide.getByLabel('Save both recorded drives as a PNG').tap()
        await (await card).saveAs('work/kohra-two-drives.png')
      }
      if (offset === 6 * fps) {
        await guide.getByText('Play on driver’s screen').tap()
        await expect(driver.getByLabel('3D braking replay')).toBeVisible()
        await expect(driver.locator('.filmTop')).toContainText('40 m fog · Two recorded drives')
        await expect(driver.locator('.filmTitle small')).toHaveText([
          '1.00 s delay',
          '1.00 s delay',
        ])
      }
      if (offset === 11 * fps) {
        // The phone tries to publish the driver's result. The policy engine refuses.
        await guide.getByLabel('Cedar room activity').tap()
        await guide.getByText('Try to publish the driver’s result').tap()
        await expect(guide.locator('.decision.denied')).toBeVisible()
      }
      if (offset === 13 * fps) {
        await driver.getByLabel('Back to debrief').click()
        await driver.getByLabel('Cedar room activity').click()
        const dialog = driver.getByRole('dialog')
        for (const policy of ['early-warning', 'driver-telemetry', 'post-drive-comparison']) {
          await expect(dialog).toContainText(policy)
        }
        await expect(dialog.locator('.decision.denied')).toContainText(
          'Navigator tried to publish a result',
        )
        await dialog.screenshot({ path: 'work/cedar.png' })
      }
      if (offset === 17 * fps) {
        await driver.getByLabel('Close activity').click()
        await guide.getByLabel('Close activity').tap()
      }
      if (offset === 18 * fps) {
        for (const page of clients) await page.getByRole('button', { name: 'Stop or hit?' }).click()
        expect(await guide.locator('.guessNumbers').textContent()).toEqual(
          await driver.locator('.guessNumbers').textContent(),
        )
      }
      if (offset === 21 * fps) {
        await guide.getByRole('button', { name: 'Hit', exact: true }).tap()
        await expect(driver.locator('.prediction')).toContainText('Navigator has chosen')
      }
      if (offset === 23 * fps) {
        await driver.getByRole('button', { name: 'Stop', exact: true }).click()
        await expect(guide.locator('.lockedPicks')).toContainText('DriverStop')
        await expect(driver.locator('.lockedPicks')).toContainText('NavigatorHit')
      }
      if (offset === 28 * fps) {
        const verdict = await driver.locator('.guessDetails strong').innerText()
        await expect(guide.locator('.guessDetails strong')).toHaveText(verdict)
        for (const page of clients) await page.getByLabel('Close prediction').click()
      }
    }
    await step(i)
    if (sawTruck === -1 && (await driver.getByText('Brake now').isVisible())) sawTruck = i
    if (finished === -1 && (await driver.locator('.report').isVisible())) {
      finished = i
      await expect(guide.locator('.report')).toBeVisible()
    }
    await capture()
    if (finished !== -1 && i - finished >= fps * 29) break
  }
  for (const page of clients) {
    // The cut quotes this run. Fail if simulation or input changes invalidate the captions.
    await expect(page.locator('.outcome .good')).toContainText('7.1 m clear')
    await expect(page.locator('.alt .bad')).toContainText('47 km/h')
    await expect(page.locator('.radioLog')).toContainText('70 → 50 km/h')
    await expect(page.locator('.radioLog')).toContainText('12.2 s before sight')
  }
  const engine = await driver.locator('#probe-note').textContent()
  const debrief = await driver.locator('.tip label').innerText()
  const voiced = driver.locator('.tip blockquote')
  const line = (await voiced.count()) ? await voiced.innerText() : null
  await writeFile(
    'work/timing.json',
    JSON.stringify({
      fps,
      lobby,
      firstSight,
      crash,
      retry,
      sawTruck,
      finished,
      cloud: !!cloud,
      predictions: true,
      engine,
      debrief,
      line,
    }),
  )
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      ...clients.flatMap((_, i) => [
        '-framerate',
        String(fps),
        '-i',
        join(frames, i + '-%04d.jpg'),
      ]),
      '-filter_complex',
      '[0:v]pad=920:720:0:0:color=0x03080c[left];[left][1:v]hstack,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '17',
      '-movflags',
      '+faststart',
      output,
    ],
    { stdio: 'inherit' },
  )
  console.log('Saved', output)
} finally {
  await browser?.close()
  await server?.close()
  await rm(frames, { recursive: true, force: true })
}
