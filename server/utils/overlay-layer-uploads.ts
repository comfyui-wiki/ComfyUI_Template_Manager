import { promises as fs } from 'fs'
import { createError, type MultiPartData } from 'h3'
import type { OverlayVideoLayer } from '~/lib/thumbnail-overlay-video'
import { mediaExtension } from '~/server/utils/compositing-video'

/** Parse the shared `layers` multipart JSON used by convert-webp and convert-webp-split. */
export function parseOverlayLayersJson(raw: string | undefined | null) {
  if (!raw) return null
  try {
    return JSON.parse(raw) as { overlays?: any[] }
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid overlay layers JSON' })
  }
}

/**
 * Write overlay-N / mask-N / border-N uploads into `dir` and return OverlayVideoLayer entries.
 * Shared by the main cover and split-cover native converters.
 */
export async function writeOverlayLayerUploads(
  parts: MultiPartData[] | undefined,
  overlaysIn: any[],
  dir: string
): Promise<OverlayVideoLayer[]> {
  if (!overlaysIn.length) throw createError({ statusCode: 400, statusMessage: 'layers.overlays required' })
  const overlays: OverlayVideoLayer[] = []
  for (const [i, layer] of overlaysIn.entries()) {
    const media = parts?.find(p => p.name === `overlay-${i}` && p.data)
    const mask = parts?.find(p => p.name === `mask-${i}` && p.data)
    if (!media?.data || !mask?.data) {
      throw createError({ statusCode: 400, statusMessage: `Missing overlay or mask for layer ${i}` })
    }
    const mediaName = `overlay-${i}.${mediaExtension(media.type)}`
    const maskName = `mask-${i}.png`
    await fs.writeFile(`${dir}/${mediaName}`, media.data)
    await fs.writeFile(`${dir}/${maskName}`, mask.data)
    let borderName: string | undefined
    const border = parts?.find(p => p.name === `border-${i}` && p.data)
    if (border?.data) {
      borderName = `border-${i}.png`
      await fs.writeFile(`${dir}/${borderName}`, border.data)
    }
    overlays.push({
      name: mediaName,
      video: !!layer.video,
      mask: maskName,
      border: borderName,
      x: Number(layer.x) || 0,
      y: Number(layer.y) || 0,
      w: Number(layer.w) || 1,
      h: Number(layer.h) || 1,
      focusX: Number(layer.focusX) || .5,
      focusY: Number(layer.focusY) || .5,
    })
  }
  return overlays
}
