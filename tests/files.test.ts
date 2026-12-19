import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { serve } from '../server/cloud/files.ts'

const read = async (key: string) => new TextEncoder().encode(key)
const headers = { 'accept-encoding': 'br, gzip, deflate' }

test('regional game delivery serves fresh HTML and compressed, cacheable Vite assets', async () => {
  const home = await serve({ rawPath: '/', headers }, read)
  assert.ok('headers' in home && home.headers)
  assert.equal(home.headers['cache-control'], 'no-store')
  assert.equal(home.headers['content-encoding'], 'gzip')
  assert.equal(gunzipSync(Buffer.from(home.body, 'base64')).toString(), 'index.html')
  const asset = await serve({ rawPath: '/assets/three-webgl_demo.js', headers }, read)
  assert.ok('headers' in asset && asset.headers)
  assert.match(asset.headers['content-type'], /^text\/javascript/)
  assert.match(asset.headers['cache-control'], /immutable/)
  const font = await serve({ rawPath: '/assets/barlow.woff2', headers }, read)
  assert.ok('headers' in font && font.headers)
  assert.equal(font.headers['content-type'], 'font/woff2')
  assert.equal(Buffer.from(font.body, 'base64').toString(), 'assets/barlow.woff2')
})

test('the regional endpoint rejects non-game paths before accessing S3', async () => {
  let calls = 0
  for (const rawPath of [
    '/api/review',
    '/.env',
    '/../index.html',
    '/assets/a.js.map',
    '/assets/%2e%2e/example.js',
    '/outputs.json',
    '/anything.html',
  ]) {
    const result = await serve({ rawPath }, async (key) => {
      calls++
      return read(key)
    })
    assert.equal(result.statusCode, 404)
  }
  assert.equal(calls, 0)
  const missing = await serve({ rawPath: '/assets/gone.js' }, async () => {
    throw Object.assign(new Error('private'), { name: 'AccessDenied' })
  })
  assert.deepEqual(missing, { statusCode: 404, body: 'Not found' })
})
