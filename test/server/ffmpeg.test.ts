import { afterEach, describe, expect, it } from 'vitest'
import {
  assertWebpEncoder,
  encodersOutputHasWebp,
  ffmpegBinary,
  resetWebpEncoderCacheForTests,
  setEncoderProbeForTests,
  webpEncoderMissingMessage,
} from '../../server/utils/ffmpeg'

const SAMPLE_WITH_WEBP = `
Encoders:
 V..... libx264              libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10
 V..... libwebp              libwebp WebP image
 V..... libwebp_anim         libwebp animated WebP image
`

const SAMPLE_WITHOUT_WEBP = `
Encoders:
 V..... libx264              libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10
 V..... png                  PNG (Portable Network Graphics) image
`

describe('ffmpegBinary', () => {
  const prev = process.env.FFMPEG_PATH

  afterEach(() => {
    if (prev === undefined) delete process.env.FFMPEG_PATH
    else process.env.FFMPEG_PATH = prev
  })

  it('defaults to ffmpeg on PATH', () => {
    delete process.env.FFMPEG_PATH
    expect(ffmpegBinary()).toBe('ffmpeg')
  })

  it('uses FFMPEG_PATH when set (trimmed)', () => {
    process.env.FFMPEG_PATH = '  /custom/ffmpeg  '
    expect(ffmpegBinary()).toBe('/custom/ffmpeg')
  })

  it('falls back when FFMPEG_PATH is blank', () => {
    process.env.FFMPEG_PATH = '   '
    expect(ffmpegBinary()).toBe('ffmpeg')
  })
})

describe('encodersOutputHasWebp', () => {
  it('detects libwebp / libwebp_anim encoder lines', () => {
    expect(encodersOutputHasWebp(SAMPLE_WITH_WEBP)).toBe(true)
    expect(encodersOutputHasWebp(' V..... webp                 WebP\n')).toBe(true)
  })

  it('rejects builds with no webp encoder', () => {
    expect(encodersOutputHasWebp(SAMPLE_WITHOUT_WEBP)).toBe(false)
    expect(encodersOutputHasWebp('')).toBe(false)
  })
})

describe('assertWebpEncoder', () => {
  afterEach(() => {
    setEncoderProbeForTests(null)
    resetWebpEncoderCacheForTests()
    delete process.env.FFMPEG_PATH
  })

  it('passes when the probe lists a webp encoder and caches the positive result', async () => {
    let calls = 0
    setEncoderProbeForTests(async () => {
      calls += 1
      return SAMPLE_WITH_WEBP
    })
    await assertWebpEncoder()
    await assertWebpEncoder()
    expect(calls).toBe(1)
  })

  it('throws an actionable message when webp is missing', async () => {
    process.env.FFMPEG_PATH = '/opt/no-webp/ffmpeg'
    setEncoderProbeForTests(async () => SAMPLE_WITHOUT_WEBP)
    await expect(assertWebpEncoder()).rejects.toThrow(webpEncoderMissingMessage('/opt/no-webp/ffmpeg'))
  })

  it('does not permanently poison the cache on probe failure', async () => {
    let calls = 0
    setEncoderProbeForTests(async () => {
      calls += 1
      if (calls === 1) throw new Error('ENOENT')
      return SAMPLE_WITH_WEBP
    })
    await expect(assertWebpEncoder()).rejects.toThrow('ENOENT')
    await assertWebpEncoder()
    expect(calls).toBe(2)
  })
})
