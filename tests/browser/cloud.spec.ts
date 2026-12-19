import { test, expect } from '@playwright/test'

// Runs only against a deployed stack:  KOHRA_URL=https://<site> npm run test:cloud
// Two browsers play one round through API Gateway, Lambda, DynamoDB
// and Cedar, then a navigator tries to forge the driver's result.
test('a cloud room relays a warning, a result and a refused forgery', async ({ browser, page }) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByText('Host a drive').click()
  await expect(page.locator('.code')).toHaveText(/^\d{6}$/)
  await expect(page.locator('.invite').getByRole('img')).toBeVisible()
  const code = await page.locator('.code').innerText()
  const guide = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const invite = page.locator('.inviteLink a')
  await expect(invite).toHaveAttribute(
    'href',
    process.env.KOHRA_URL!.replace(/\/$/, '') + '/?room=' + code,
  )
  await guide.goto((await invite.getAttribute('href'))!)
  await expect(guide.getByText("You're connected")).toBeVisible()
  await expect(page.getByText('Navigator linked')).toBeVisible()
  await guide.getByText('Test “Slow down”').tap()
  await expect(page.getByText('Practice call received')).toBeVisible()

  await page.getByText('Start drive').click()
  await expect(guide.locator('.forecast')).toContainText('10.7 m clear')
  await expect(page.locator('.call')).toHaveCount(0)
  await guide.getByRole('button', { name: 'Bend right' }).tap()
  await expect(page.locator('.call')).toHaveText('Bend right')
  await expect(guide.locator('.forecast')).toContainText('17.3 m short', { timeout: 30000 })
  await guide.getByText('Slow down', { exact: true }).tap()
  await expect(page.locator('.call')).toContainText('Slow down')
  await page.keyboard.down('Space')
  await expect(page.locator('.speed span')).toHaveText(/^4[0-9]$/)
  await page.keyboard.up('Space')
  await page.getByText('Brake now').waitFor({ timeout: 60000 })
  await page.keyboard.press('Space')
  await expect(page.getByText('Stopped in time')).toBeVisible()
  await expect(guide.getByText('Stopped in time')).toBeVisible()
  await expect(page.locator('.tip label')).toHaveText(/AWS Lambda|Amazon Bedrock/, {
    timeout: 8000,
  })

  await guide.getByLabel('Cedar room activity').tap()
  const log = guide.getByRole('dialog')
  await expect(log).toContainText('AWS Lambda')
  await expect(log).toContainText(/Amazon Verified Permissions|Cedar [0-9]/)
  await expect(log).toContainText('early-warning')
  await expect(log).toContainText('driver-telemetry')
  await guide.getByText('Try to publish the driver’s result').tap()
  await expect(log.locator('.decision.denied')).toContainText('Navigator tried to publish a result')
  await expect(page.locator('.auditButton.refused')).toBeVisible()

  await guide.getByLabel('Close activity').tap()
  await guide.getByRole('button', { name: 'Stop or hit?' }).tap()
  await guide.getByRole('button', { name: 'Hit', exact: true }).tap()
  await page.getByRole('button', { name: 'Your turn' }).click()
  await expect(page.locator('.prediction')).toContainText('Navigator has chosen')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(guide.locator('.lockedPicks')).toContainText('DriverStop')
  await expect(page.locator('.lockedPicks')).toContainText('NavigatorHit')
  await page.getByLabel('Close prediction').click()
  await guide.getByLabel('Close prediction').tap()
  await guide.getByLabel('Cedar room activity').tap()
  await expect(log).toContainText('blind-prediction')
  await guide.getByLabel('Close activity').tap()

  const review = await page.evaluate(async () => {
    const r = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speed: 70 / 3.6, visibility: 40, reaction: 1 }),
    })
    return [r.status, await r.json()]
  })
  expect(review[0]).toBe(200)
  expect(['lambda', 'bedrock']).toContain(review[1].source)
  console.log('Debrief:', JSON.stringify(review[1]))
  await page.getByLabel('Main menu').click()
  await expect(guide.getByRole('alert')).toContainText('closed')
  expect(errors).toEqual([])
})
