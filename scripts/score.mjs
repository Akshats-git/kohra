// Original instrumental bed for the film. Generate mono float PCM so making a
// new cut requires neither a music download nor a real-time audio device.
export function score(seconds, rate, beats) {
  const samples = new Float32Array(Math.ceil(seconds * rate))
  const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12)
  const tau = 2 * Math.PI
  function voice(start, length, freq, level, attack, decay, bright = 0) {
    const offset = Math.round(start * rate)
    const count = Math.min(samples.length - offset, Math.round(length * rate))
    for (let i = 0; i < count; i++) {
      const t = i / rate
      const phase = tau * freq * t
      const env = Math.min(1, t / attack, (length - t) / 0.5) * Math.exp(-decay * t)
      samples[offset + i] +=
        level * env * (Math.sin(phase) + bright * Math.sin(phase * 2.003) * Math.exp(-2 * t))
    }
  }
  const chords = [
    [38, 57, 62, 64, 65],
    [34, 53, 57, 60, 62],
    [41, 55, 57, 60, 65],
    [36, 55, 60, 62, 64],
  ]
  // Low bowed tones and a glassy five-note figure. Leave a gap at first sight.
  for (let bar = 0; bar * 4 < seconds; bar++) {
    const start = bar * 4
    const [root, ...chord] = chords[bar % chords.length]
    const level = Math.abs(start - beats.sight) < 3 ? 0.32 : 1
    voice(start, 5, frequency(root), 0.119 * level, 0.55, 0.24, 0.5)
    for (const note of chord) {
      voice(start, 6, frequency(note), 0.028 * level, 1.2, 0.25, 0.12)
      voice(start, 6, frequency(note) + 0.64, 0.023 * level, 1.4, 0.27)
    }
    ;[1, 3, 0, 2, 1].forEach((index, i) => {
      const time = start + [0, 0.75, 1.5, 2.75, 3.25][i]
      if (time > beats.sight - 0.5 && time < beats.sight + 2) return
      const hz = frequency(chord[index] + (i % 2 ? 12 : 0))
      voice(time, 2.3, hz, 0.086 * level, 0.008, 2.2, 0.36)
      voice(time + 0.375, 2, hz, 0.021 * level, 0.012, 2.4, 0.14)
    })
  }
  for (const [time, hz] of [
    [beats.warning, 770],
    [beats.sight, 185],
    [beats.stop, 570],
  ]) {
    voice(time, 0.7, hz, 0.19, 0.004, 7, 0.23)
  }
  // Tyres across the divider. A filtered noise sweep crosses the camera
  // 3.4 and 10.05 seconds into the scripted drive, after its 3 s countdown.
  let seed = 44
  for (const [offset, pitch] of [
    [6.4, 645],
    [13.05, 445],
  ]) {
    let low = 0,
      high = 0
    const start = Math.round((beats.retry + offset - 1.5) * rate)
    for (let i = 0; i < rate * 3; i++) {
      const t = i / rate - 1.5
      const envelope = Math.max(0, 1 / (1 + 10 * t * t) - 1 / 23.5)
      const centre = pitch * (1 - 0.1 * Math.tanh(t * 5))
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = seed / 2147483648 - 1
      low += ((noise - low) * tau * centre * 0.48) / rate
      high += ((noise - high) * tau * centre * 2.3) / rate
      samples[start + i] += 0.24 * envelope * (high - low)
    }
  }
  if (beats.diversion !== undefined) {
    for (const [offset, note] of [
      [0.75, 770],
      [1.85, 520],
      [4.15, 910],
      [5.5, 185],
      [9.2, 570],
      [10, 440],
      [10.16, 554.37],
      [10.32, 659.25],
    ]) {
      voice(beats.diversion + offset, 0.57, note, 0.13, 0.01, 4)
    }
  }
  if (beats.vote !== undefined) {
    voice(beats.vote + 3, 0.25, 440, 0.11, 0.01, 3)
    voice(beats.vote + 5, 0.25, 554.37, 0.11, 0.01, 3)
    voice(beats.vote + 7.1, 0.8, 659.25, 0.12, 0.01, 2)
  }
  for (const time of [beats.crash, beats.impact]) {
    voice(time, 1.8, 57, 0.26, 0.009, 3, 0.65)
    voice(time, 0.83, 96, 0.16, 0.01, 6, 0.22)
  }
  for (let i = 0; i < samples.length; i++)
    samples[i] *= Math.min(1, i / rate / 0.3, (seconds - i / rate) / 2.2)
  return Buffer.from(samples.buffer)
}
