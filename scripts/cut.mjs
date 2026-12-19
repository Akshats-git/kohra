// Edit the local two-browser recording. Use its real UI, simulation timings and
// Cedar dialog as the evidence throughout. No cloud or external media calls.
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { score } from './score.mjs'

const video = 'work/kohra-rehearsal.mp4'
const trip = process.argv.includes('--trip')
const output = trip ? 'work/kohra-road-trip.mp4' : 'work/kohra-demo.mp4'
const cover = trip ? 'work/kohra-road-trip-cover.jpg' : 'work/kohra-cover.jpg'
const dir = '.build/film'
mkdirSync(dir, { recursive: true })
const { fps, lobby, firstSight, crash, retry, finished, sawTruck, cloud, line, predictions } =
  JSON.parse(readFileSync('work/timing.json', 'utf8'))
// A recording of the deployed stack gets the AWS chapters and, when present,
// the real CLI answers saved by scripts/aws-proof.mjs.
const proof =
  cloud && existsSync('work/aws-proof.json')
    ? JSON.parse(readFileSync('work/aws-proof.json', 'utf8'))
    : null
const escape = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
if (!(lobby < firstSight && firstSight < crash && crash < retry && sawTruck < finished))
  throw new Error('Run npm run demo:record to capture both drives before cutting the film.')
const second = retry / fps
const result = second + finished / fps
const sight = second + sawTruck / fps
const split = result + 6
const src = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
function font(name, path) {
  const data = src('node_modules/@fontsource' + path + '.woff2', 'font/woff2')
  return `@font-face{font-family:${name};src:url(${data})}`
}
const style = `
${font('Title', '/barlow-condensed/files/barlow-condensed-latin-700-normal')}
${font('Logo', '/barlow-condensed/files/barlow-condensed-latin-800-italic')}
${font('Body', '-variable/manrope/files/manrope-latin-wght-normal')}
${font('Mono', '/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal')}
* {box-sizing:border-box}
body{margin:0;color:#f3f3e9;background:radial-gradient(ellipse at 78% 36%,#1d3a48,#091622 58%,#030a11);font:500 28px Body}
main{width:1600px;height:900px;overflow:hidden;position:relative;}
header,footer{position:absolute;left:160px;right:160px;display:flex;justify-content:space-between;align-items:center;}
header{top:0;height:68px}
footer{bottom:0;height:112px;justify-content:center;font-size:32px;letter-spacing:-.6px;font-weight:660;gap:14px}
.logo{display:flex;align-items:center;font:36px Logo;gap:12px}
.logo img{width:36px}
.tag{font:20px Mono;color:#ffc051;letter-spacing:2px;text-transform:uppercase}
b{font-weight:750;color:#ffca68}
.theatre{width:1284px;height:724px;position:absolute;left:158px;top:66px;border:2px solid #859aab55;box-shadow:0 12px 64px #0008}
.rule{height:4px;width:80px;background:#ffc051;margin-bottom:36px}
article{position:absolute;width:485px;left:106px;top:50%;transform:translateY(-50%)}
h1{font:94px/.97 Title;letter-spacing:-1.7px;margin:26px 0 36px;text-transform:uppercase}
p{line-height:1.46;color:#c2d4dc;margin:0;font-weight:560}
.frame{position:absolute;right:94px;top:90px;width:912px;height:720px;box-shadow:0 24px 80px #02050988;outline:2px solid #65879966}
.accent{color:#95e4d6}
.proof img{position:absolute;right:118px;top:50%;transform:translateY(-50%);max-width:680px;height:810px;width:auto;object-fit:contain;border-radius:28px;box-shadow:0 26px 100px #0006}
.proof article{width:615px}
.proof h1{font-size:90px}
.proof p{font-size:29px}
.proof .tag{color:#95e4d6}
.footnote{position:absolute;left:106px;bottom:42px;font:18px Mono;color:#a8bdc9}
.arch article{width:410px;left:80px}
.arch h1{font-size:84px}
.arch p{font-size:25px}
.arch .diagram{position:absolute;right:52px;top:50%;transform:translateY(-50%);width:1050px;border-radius:22px;box-shadow:0 26px 100px #0007}
.term{position:absolute;right:80px;top:50%;transform:translateY(-50%);width:880px;padding:34px 38px;border-radius:22px;background:#050c12;border:2px solid #2f4757;box-shadow:0 26px 100px #0007;font:21px/1.5 Mono}
.term .cmd{color:#7f98a6}
.term .cmd:before{content:'$ ';color:#ffc051}
.term .out{color:#95e4d6;margin:2px 0 20px 26px}
.term .out:last-child{margin-bottom:0}
`
const logo = src('public/mark.svg', 'image/svg+xml')
const chapters = []
function card(length, tag, title, text, visual, extra = '') {
  const intro = `<article><div class="rule"></div><div class="tag">${tag}</div><h1>${title}</h1><p>${text}</p></article>`
  chapters.push({
    length,
    html: intro + (typeof visual === 'number' ? '<div class="frame"></div>' : visual) + extra,
    start: typeof visual === 'number' ? visual : undefined,
    focus: true,
  })
}
function play(start, end, tag, caption, recording = video) {
  chapters.push({
    recording,
    start,
    length: end - start,
    html: `
    <header><div class="logo"><img src="${logo}">KOHRA</div><div class="tag">${tag}</div></header>
    <div class="theatre"></div><footer><div>${caption}</div></footer>`,
  })
}
card(
  5,
  'Kohra / NH 44 / Towards Delhi',
  'One driver.<br>One second.<br><span class="accent">Two endings.</span>',
  'Can a passenger change the outcome before anyone sees the truck?',
  split + 0.18,
)
card(
  6,
  'A winter co-op game',
  'The ride<br>home.',
  'December. Two students head back to Delhi after exams. The driver has a laptop. The navigator joins by phone.',
  `<img class="frame" src="${src('work/menu.jpg', 'image/jpeg')}">`,
)
play(
  0,
  lobby / fps,
  '01 / Radio check',
  'The navigator tests a warning. <b>Watch it arrive on the laptop.</b>',
)
play(
  firstSight / fps - 2,
  crash / fps,
  '02 / First drive',
  'No call on this drive. At <b>70 km/h</b>, the driver brakes <b>one second</b> after seeing the truck.',
)
play(
  crash / fps,
  second,
  '03 / Collision',
  'Impact at <b>47 km/h.</b> Can the same driver stop with the same brake delay?',
)
// All remaining gameplay runs continuously from the start of the retry.
const lead = chapters.reduce((frames, ch) => frames + Math.round(ch.length * fps), 0) / fps - second
play(
  second,
  second + 4.8,
  '04 / Second chance',
  'Same road. The phone sees the first fog bank ahead. <b>68 m of visibility.</b>',
)
play(
  second + 4.8,
  second + 9.5,
  '05 / The first bank',
  'The navigator calls the bend. At 70 km/h the first forecast leaves <b>10.7 m to spare.</b>',
)
play(
  second + 9.5,
  second + 14,
  '06 / The clearing',
  'As the road clears, bank two puts them <b>17.3 m short.</b> The navigator calls “Slow down.”',
)
play(
  second + 14,
  second + 19,
  '07 / The response',
  'At <b>50 km/h</b> the phone predicts room to stop. Neither player can see the truck.',
)
play(
  second + 19,
  sight,
  '08 / Dense fog',
  'The driver holds speed. <b>Watch the centre of the lane.</b>',
)
play(
  sight,
  result,
  '09 / First sight',
  'Same truck. The driver brakes after <b>one second</b> again.',
)
if (line) {
  play(
    result,
    result + 3,
    '10 / The comparison',
    'They stop <b>7.1 m clear.</b> The warning arrived <b>12.2 seconds</b> before the truck appeared.',
  )
  play(
    result + 3,
    split,
    '10 / Debrief',
    '<b>Amazon Bedrock</b> phrases one line. Every number in it must match the physics.',
  )
} else
  play(
    result,
    split,
    '10 / The comparison',
    'They stop <b>7.1 m clear.</b> The warning arrived <b>12.2 seconds</b> before the truck appeared.',
  )
play(
  split,
  split + 7,
  '11 / Replay together',
  'The navigator starts the 3D replay. <b>Second drive on the left. First drive on the right.</b>',
)
play(
  split + 7,
  split + 11,
  '12 / Inside the relay',
  cloud
    ? 'Every message crosses <b>API Gateway and Lambda.</b> The phone now tries to publish the driver’s result.'
    : 'Can the navigator publish the driver’s result? <b>Watch the phone ask the local relay.</b>',
)
card(
  8,
  cloud ? 'Amazon Verified Permissions / Cedar' : 'AWS open source / Cedar',
  'Who gets<br>control?',
  cloud
    ? 'The navigator may warn before the truck appears and start a replay after the drive. When the phone tried to publish the driver’s result, the policy store refused.'
    : 'The phone could warn and start a replay. When it tried to publish the driver’s result, Cedar denied the request on the local server.',
  `<img src="${src('work/cedar.png', 'image/png')}">`,
)
if (cloud) {
  card(
    8,
    'Built on AWS / ap-south-1',
    'One stack.<br><span class="accent">Every room.</span>',
    'CloudFront and S3 serve the game. API Gateway WebSockets, Lambda and DynamoDB run each room. One CloudFormation template creates all of it.',
    `<img class="diagram" src="${src('work/architecture.png', 'image/png')}">`,
  )
}
if (proof) {
  card(
    7,
    'Live on AWS / ' + proof.at.slice(0, 10),
    'Real<br>calls.',
    'Asked of the deployed stack with the AWS CLI, straight after this recording.',
    `<div class="term">${proof.lines
      .map(
        (l) =>
          `<div class="cmd">${escape(l.command)}</div><div class="out">${escape(l.answer)}</div>`,
      )
      .join('')}</div>`,
  )
}
let vote
if (predictions) {
  vote = chapters.reduce((n, ch) => n + Math.round(ch.length * fps), 0) / fps
  play(
    result + 18,
    result + 23,
    '13 / Stop or hit?',
    'Same fog. A new speed. <b>Would you stop?</b> Each friend gets one private pick.',
  )
  play(
    result + 23,
    result + 28,
    '14 / The reveal',
    '<b>Now both picks are visible.</b> The same braking model settles the question.',
  )
}
card(
  6,
  'After the drive / Save both attempts',
  'Take the<br>drive home.',
  'Either friend can save this comparison on their device. It keeps the two recorded drives and the key call. The room code stays out.',
  `<img src="${src('work/kohra-two-drives.png', 'image/png')}">`,
)
let diversion
if (trip) {
  const footage = 'work/kohra-trip.mp4'
  if (!existsSync(footage)) throw new Error('Run npm run demo:trip before cutting the road trip.')
  diversion = chapters.reduce((n, ch) => n + Math.round(ch.length * fps), 0) / fps
  play(
    0,
    5.5,
    'Road trip / A closed lane',
    'Only the phone knows which sign to <b>avoid.</b> Watch the driver take the other lane.',
    footage,
  )
  play(
    5.5,
    10,
    'Road trip / Further down the road',
    'A truck, a bus or roadworks. <b>Two points for a safe stop.</b>',
    footage,
  )
  play(
    10,
    14,
    'Road trip / Two of three legs',
    '<b>Pass the phone and swap seats.</b> Can they reach Delhi with all 12 points?',
    footage,
  )
  card(
    6,
    'Road trip / Another run on DL44',
    'Think you<br>can <span class="accent">match it?</span>',
    'Either friend can save a postcard. Enter <b>DL44</b> in your own room to face the same six signs and three stops.',
    `<img src="${src('docs/postcard.png', 'image/png')}">`,
  )
}
card(
  6,
  'Kohra / Winter Hacks',
  'Same delay.<br><span class="accent">Two endings.</span>',
  'After the call, the driver slowed to 50 km/h and stopped 7.1 m clear. At the original 70 km/h, the car hit the truck at 47 km/h.',
  split + 0.6,
  `<div class="footnote">${proof ? 'Play at ' + escape(proof.site) + ' · ' : ''}Scripted browser playthrough · Simplified physics · No real-world speed advice</div>`,
)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  for (const [i, chapter] of chapters.entries()) {
    await page.setContent(
      `<style>${style}</style><main class="${chapter.html.includes('class="diagram"') || chapter.html.includes('class="term"') ? 'arch' : chapter.html.includes('data:image/png') ? 'proof' : ''}">${chapter.html}</main>`,
    )
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll('footer, article, .proof img, .footnote')).some((el) => {
        const bounds = el.getBoundingClientRect()
        return (
          bounds.left < 0 ||
          bounds.top < 0 ||
          bounds.right > 1600 ||
          bounds.bottom > 900 ||
          el.scrollWidth > el.clientWidth + 1
        )
      }),
    )
    if (overflow) throw new Error('Off-screen content in chapter ' + i)
    await page.screenshot({ path: `${dir}/card${i}.png` })
  }
} finally {
  await browser.close()
}

const ffmpeg = (args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  })
// A seek between frames can leave the overlay starting one frame late.
// Align each input to zero, then sample the actual first frame of each cut.
const starts = []
let total = 0
for (const [i, { start, length, focus, recording }] of chapters.entries()) {
  const count = Math.round(length * fps)
  const input = ['-loop', '1', '-framerate', String(fps), '-i', `${dir}/card${i}.png`]
  if (start !== undefined) {
    starts.push({ frame: total, focus })
    input.push(
      '-ss',
      String(start),
      '-i',
      recording ?? video,
      '-filter_complex',
      focus
        ? '[1:v]setpts=PTS-STARTPTS,crop=912:720:0:0[v];[0:v][v]overlay=594:90'
        : '[1:v]setpts=PTS-STARTPTS[v];[0:v][v]overlay=160:68',
    )
  }
  ffmpeg([
    ...input,
    '-frames:v',
    String(count),
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    `${dir}/part${i}.mp4`,
  ])
  total += count
}
writeFileSync(dir + '/list.txt', chapters.map((_, i) => "file 'part" + i + ".mp4'").join('\n'))
const rate = 44100
writeFileSync(
  dir + '/audio.raw',
  score(total / fps, rate, {
    retry: lead + second,
    vote,
    diversion,
    warning: lead + second + 10,
    crash: lead + crash / fps - 0.95,
    sight: lead + sight,
    stop: lead + result - 0.95,
    impact: lead + split + 2.27,
  }),
)
ffmpeg([
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  dir + '/list.txt',
  '-f',
  'f32le',
  '-ar',
  String(rate),
  '-ac',
  '1',
  '-i',
  dir + '/audio.raw',
  '-c:v',
  'copy',
  '-af',
  'loudnorm=I=-17:TP=-2:LRA=8',
  '-ar',
  '48000',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-movflags',
  '+faststart',
  output,
])
// Check the footage rectangle for detail rather than relying on the title
// or border, which are still visible when a source clip is missing.
const width = 320,
  height = 180
const sample = execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-xerror',
    '-i',
    output,
    '-an',
    '-vf',
    `select='${starts.map((s) => 'eq(n,' + s.frame + ')').join('+')}',scale=${width}:${height}`,
    '-fps_mode',
    'passthrough',
    '-pix_fmt',
    'gray',
    '-f',
    'rawvideo',
    '-',
  ],
  { maxBuffer: width * height * (starts.length + 1) },
)
if (sample.length !== width * height * starts.length)
  throw new Error('Missing a chapter in the demo')
for (const [i, { frame, focus }] of starts.entries()) {
  let brightest = 0
  for (let y = 22; y < 158; y++)
    for (let x = focus ? 125 : 37; x < (focus ? 297 : 283); x++) {
      brightest = Math.max(brightest, sample[(i * height + y) * width + x])
    }
  if (brightest < 95) throw new Error('Empty footage at frame ' + frame)
}
ffmpeg(['-ss', '3.95', '-i', output, '-frames:v', '1', '-q:v', '2', cover])
console.log('Checked', starts.length, 'video cuts. Saved', output, 'and', cover)
