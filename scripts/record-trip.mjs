// Capture a diversion, a brake and the seat handoff on one real local trip.
// Only the second leg's highlights go into the film. The first leg is played
// through normally so both players see the actual score.
import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'

const fps = 24
const server = await preview({ preview: { host: '127.0.0.1', port: 4495, strictPort: true } })
const frames = await mkdtemp(join(tmpdir(), 'kohra-trip-'))
let browser
try {
  await mkdir('work', { recursive: true })
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  })
  const driver = await browser.newPage({ viewport: { width: 912, height: 720 } })
  const phone = await browser.newPage({ viewport: { width: 360, height: 720 }, hasTouch: true })
  const pages = [driver, phone]
  for (const page of pages) {
    page.setDefaultTimeout(15000)
    const start = new Date('2026-12-19T20:00:00+05:30')
    await page.clock.install({ time: start })
    await page.clock.pauseAt(new Date(start.getTime() + 1000))
  }
  const base = server.resolvedUrls.local[0]
  await driver.goto(base)
  await driver.getByText('Host a drive').click()
  await phone.goto(base + '?room=' + (await driver.locator('.code').innerText()))
  await driver.getByRole('button', { name: /Road trip/ }).click()
  await driver.getByLabel('Route code').fill('DL44')
  await driver.getByText('Start road trip').click()
  const tick = (ms) => Promise.all(pages.map((p) => p.clock.fastForward(ms)))
  async function advance(count) {
    for (let i = 0; i < count; i++) await tick(100)
  }
  let frame = 0
  const path = (i, f) => join(frames, i + '-' + String(f).padStart(4, '0') + '.jpg')
  async function capture(freeze = false) {
    if (!freeze)
      await tick(Math.round(((frame + 1) * 1000) / fps) - Math.round((frame * 1000) / fps))
    await Promise.all(
      pages.map((p, i) =>
        freeze
          ? copyFile(path(i, frame - 1), path(i, frame))
          : p.screenshot({ path: path(i, frame), quality: 95 }),
      ),
    )
    frame++
    if (frame % 48 === 0) console.log('Captured', frame / fps, 'seconds')
  }
  async function steer() {
    const [verb, name] = (await phone.locator('.secretSign strong').textContent()).split(' ')
    const left = (await driver.locator('.lanePair button').first().textContent()).includes(name)
    await driver.keyboard.press(left === (verb === 'Take') ? 'a' : 'd')
  }
  for (let leg = 0; leg < 2; leg++) {
    await expect(phone.locator('.secretSign')).toBeVisible()
    await tick(3000)
    await advance(12)
    await steer()
    // The phone receives snapshots at 5 Hz. Advance the paused clocks until
    // both screens have reached the second gate before starting the clip.
    const secondGate = driver.locator('.lanePicker').filter({ hasText: 'Gate 2' })
    for (let j = 0; j < 60 && !(await secondGate.isVisible()); j++) await advance(1)
    await expect(secondGate).toBeVisible()
    await advance(2)
    await expect(phone.locator('.clue .between')).toContainText('Gate 2')
    if (leg === 1) {
      await expect(phone.locator('.secretSign strong')).toContainText('Avoid')
      for (let i = 0; i < fps * 5.5; i++) {
        if (i === 18) {
          await phone.locator('.clue button').tap()
          await expect(driver.locator('.call')).toBeVisible()
        }
        if (i === 44) await steer()
        await capture()
      }
      await expect(driver.locator('.laneResult')).toContainText('Correct +1')
    } else {
      await steer()
      await advance(55)
    }
    await phone.getByRole('button', { name: 'Slow down' }).tap()
    await driver.keyboard.down('Space')
    await advance(12)
    await driver.keyboard.up('Space')
    for (let j = 0; j < 160 && !(await driver.getByText('Brake now').isVisible()); j++)
      await advance(1)
    await expect(driver.getByText('Brake now')).toBeVisible()
    if (leg === 0) {
      await advance(9)
      await driver.keyboard.press('Space')
      await advance(42)
    } else {
      for (let i = 0; i < fps * 4.5; i++) {
        if (i === 24) await driver.keyboard.press('Space')
        await capture()
      }
      await advance(4)
    }
    for (const page of pages)
      await expect(page.locator('.tripTitle strong')).toHaveText((leg + 1) * 4 + '/12')
    console.log('Leg', leg + 1, await driver.locator('.tripStop').innerText())
    if (leg === 0) await driver.locator('.ticket .main').click()
  }
  for (let i = 0; i < fps * 4; i++) await capture(i > 0)
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      ...pages.flatMap((_, i) => ['-framerate', String(fps), '-i', join(frames, i + '-%04d.jpg')]),
      '-filter_complex',
      '[0:v]pad=920:720:0:0:color=0x03080c[left];[left][1:v]hstack,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '17',
      '-movflags',
      '+faststart',
      'work/kohra-trip.mp4',
    ],
    { stdio: 'inherit' },
  )
  console.log('Saved work/kohra-trip.mp4')
} finally {
  await browser?.close()
  await server.close()
  await rm(frames, { recursive: true, force: true })
}
