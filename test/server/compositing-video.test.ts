import { describe, expect, it } from 'vitest'
import {
  mediaExtension,
  needsMatroskaNormalization,
} from '../../server/utils/compositing-video'

describe('mediaExtension', () => {
  it('maps the mime types the editors accept', () => {
    expect(mediaExtension('image/png')).toBe('png')
    expect(mediaExtension('image/jpeg')).toBe('jpg')
    expect(mediaExtension('image/webp')).toBe('webp')
    expect(mediaExtension('video/mp4')).toBe('mp4')
    expect(mediaExtension('video/quicktime')).toBe('mov')
    expect(mediaExtension('video/webm')).toBe('webm')
  })

  it('falls back to a sanitised subtype', () => {
    expect(mediaExtension('video/x-matroska')).toBe('mkv')
    expect(mediaExtension('video/x-msvideo')).toBe('x-msvideo')
    expect(mediaExtension(undefined)).toBe('bin')
    expect(mediaExtension(null)).toBe('bin')
  })
})

describe('needsMatroskaNormalization', () => {
  it('flags webm and mkv only', () => {
    expect(needsMatroskaNormalization('overlay-0.webm')).toBe(true)
    expect(needsMatroskaNormalization('overlay-0.mkv')).toBe(true)
    expect(needsMatroskaNormalization('overlay-0.WEBM')).toBe(true)
    expect(needsMatroskaNormalization('overlay-0.mp4')).toBe(false)
    expect(needsMatroskaNormalization('overlay-0.mov')).toBe(false)
    expect(needsMatroskaNormalization('mask-0.png')).toBe(false)
  })
})
