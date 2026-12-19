import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { gzipSync } from 'node:zlib'

const client = new S3Client({})
const types: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
  woff: 'font/woff',
  woff2: 'font/woff2',
}

async function readFile(key: string) {
  const response = await client.send(
    new GetObjectCommand({ Bucket: process.env.SITE_BUCKET, Key: key }),
  )
  if (!response.Body) throw new Error('Empty S3 response')
  return response.Body.transformToByteArray()
}

type Request = { rawPath: string; headers?: Record<string, string> }
const missing = { statusCode: 404, body: 'Not found' }

export async function serve(event: Request, read = readFile) {
  const path = event.rawPath === '/' ? '/index.html' : event.rawPath
  if (
    !/^\/(?:index\.html|mark\.svg|dash\.svg|THIRD_PARTY\.txt|assets\/[A-Za-z0-9_-]+\.(?:woff2?|js|css|svg))$/.test(
      path,
    )
  )
    return missing
  const ext = path.slice(path.lastIndexOf('.') + 1)
  const gzip =
    !ext.startsWith('woff') &&
    (event.headers?.['accept-encoding'] ?? '')
      .split(',')
      .some((v) => v.trim().toLowerCase() === 'gzip')
  try {
    const bytes = await read(path.slice(1))
    return {
      statusCode: 200,
      headers: {
        'content-type': types[ext],
        'cache-control': path.startsWith('/assets/')
          ? 'public,max-age=31536000,immutable'
          : ext === 'html'
            ? 'no-store'
            : 'public,max-age=300',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
        vary: 'Accept-Encoding',
        ...(gzip && { 'content-encoding': 'gzip' }),
      },
      isBase64Encoded: true,
      body: Buffer.from(gzip ? gzipSync(bytes, { level: 5 }) : bytes).toString('base64'),
    }
  } catch (e) {
    // With GetObject and no ListBucket, a missing S3 key can return AccessDenied.
    if (e instanceof Error && ['NoSuchKey', 'AccessDenied'].includes(e.name)) return missing
    console.error('Site read failed', e instanceof Error ? e.name : 'unknown')
    return { statusCode: 503, body: 'Temporarily unavailable' }
  }
}

// Lambda supplies a context as argument two. Keep it separate from the injectable reader.
export const handler = (event: Request) => serve(event)
