import { describe, expect, it } from 'vitest'
import { overlayVideoCoverArgs } from '../../lib/thumbnail-overlay-video'
import { overlayDrawMetrics } from '../../lib/thumbnail-overlay-layout'

describe('overlay video cover encoding', () => {
  it('keeps stills-only encodes as a single frame (no animated loop reliance)', () => {
    const args = overlayVideoCoverArgs({
      base: { name: 'base.png', video: false },
      overlays: [{
        name: 'ov0.png', video: false, mask: 'mask0.png',
        x: 40, y: 40, w: 120, h: 80, focusX: .25, focusY: .75,
      }],
      size: 400,
      duration: 2,
      quality: 90,
    })
    expect(args).toContain('-frames:v')
    expect(args[args.indexOf('-frames:v') + 1]).toBe('1')
    expect(args).toContain('-loop')
    expect(args).toContain('0')
    expect(args).toContain('libwebp')
    const filter = args[args.indexOf('-filter_complex') + 1]
    expect(filter).toContain('alphamerge')
    expect(filter).toContain('overlay=40:40')
  })

  it('composites a video overlay with alphamerge at computed x/y and loops the webp', () => {
    const metrics = overlayDrawMetrics({ x: .1, y: .2, w: .35, h: .25, border: 4, radius: 12 }, 350, 350)
    const args = overlayVideoCoverArgs({
      base: { name: 'base.mp4', video: true },
      overlays: [{
        name: 'ov0.mp4',
        video: true,
        mask: 'mask0.png',
        border: 'border0.png',
        x: metrics.x,
        y: metrics.y,
        w: metrics.w,
        h: metrics.h,
        focusX: .5,
        focusY: .5,
      }],
      size: 350,
      duration: 3,
      quality: 95,
      start: 0.5,
      speed: 2,
      fps: 12,
    })
    expect(args.indexOf('ov0.mp4')).toBeGreaterThan(args.indexOf('base.mp4'))
    expect(args).toContain('-stream_loop')
    expect(args).not.toContain('-frames:v')
    const afterCodec = args.slice(args.indexOf('libwebp'))
    expect(afterCodec[afterCodec.indexOf('-loop') + 1]).toBe('0')
    const filter = args[args.indexOf('-filter_complex') + 1]
    expect(filter).toContain('alphamerge')
    expect(filter).toContain(`overlay=${Math.round(metrics.x)}:${Math.round(metrics.y)}`)
    expect(filter).toContain('trim=start=0.5:duration=3')
    expect(filter).toContain('setpts=(PTS-STARTPTS)/2')
    expect(filter).toContain('fps=12')
    expect(args[args.indexOf('-t') + 1]).toBe('1.5')
    expect(args[args.indexOf('-q:v') + 1]).toBe('95')
    expect(args.at(-1)).toBe('out.webp')
  })

  it('loops a still base under a video overlay for the given duration', () => {
    const args = overlayVideoCoverArgs({
      base: { name: 'still.png', video: false },
      overlays: [{ name: 'clip.mp4', video: true, mask: 'mask.png', x: 10, y: 20, w: 100, h: 100 }],
      size: 400,
      duration: 2.5,
      quality: 80,
      fps: 15,
    })
    expect(args[0]).toBe('-y')
    expect(args.slice(1, 4)).toEqual(['-loop', '1', '-i'])
    expect(args).toContain('still.png')
    expect(args).toContain('-stream_loop')
    expect(args).toContain('clip.mp4')
    expect(args).not.toContain('-frames:v')
    const filter = args[args.indexOf('-filter_complex') + 1]
    expect(filter).toContain('[0:v]trim=')
    expect(filter).toContain('alphamerge')
    expect(filter).toContain('overlay=10:20')
  })
})
