/** FFmpeg args that composite video/image overlays onto a square cover (animated WebP). */

export type OverlayVideoBase = { name: string; video: boolean }

export type OverlayVideoLayer = {
  name: string
  video: boolean
  mask: string
  border?: string
  x: number
  y: number
  w: number
  h: number
  focusX?: number
  focusY?: number
}

export type OverlayVideoCoverOptions = {
  base: OverlayVideoBase
  overlays: OverlayVideoLayer[]
  size: number
  duration: number
  quality: number
  start?: number
  speed?: number
  fps?: number
  fit?: 'crop' | 'pad'
  crop?: { x: number; y: number; size: number }
}

function coverCrop(w: number, h: number, focusX: number, focusY: number) {
  const fx = Math.max(0, Math.min(1, focusX))
  const fy = Math.max(0, Math.min(1, focusY))
  return `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:(iw-ow)*${fx}:(ih-oh)*${fy}`
}

/** Append `-i` flags for each overlay: media, mask[, border]. */
export function pushOverlayLayerInputs(args: string[], overlays: OverlayVideoLayer[]) {
  for (const layer of overlays) {
    if (layer.video) args.push('-stream_loop', '-1')
    else args.push('-loop', '1')
    args.push('-i', layer.name)
    args.push('-loop', '1', '-i', layer.mask)
    if (layer.border) args.push('-loop', '1', '-i', layer.border)
  }
}

/**
 * alphamerge + overlay chain used by the main cover and split-cover encoders.
 * `startInputIndex` is the ffmpeg input index of the first overlay media.
 */
export function buildOverlayCompositeFilters(
  overlays: OverlayVideoLayer[],
  options: {
    startInputIndex: number
    startLabel: string
    start: number
    duration: number
    speed: number
    fps: number
  }
) {
  const { start, duration, speed, fps, startLabel } = options
  const filters: string[] = []
  let inputIndex = options.startInputIndex
  let current = startLabel
  overlays.forEach((layer, i) => {
    const mediaIdx = inputIndex++
    const maskIdx = inputIndex++
    const borderIdx = layer.border ? inputIndex++ : -1
    const w = Math.max(1, Math.round(layer.w))
    const h = Math.max(1, Math.round(layer.h))
    const x = Math.round(layer.x)
    const y = Math.round(layer.y)
    const fx = layer.focusX ?? .5
    const fy = layer.focusY ?? .5
    const label = `ov${i}`
    const isLast = i === overlays.length - 1
    filters.push(
      `[${mediaIdx}:v]trim=start=${start}:duration=${duration},setpts=(PTS-STARTPTS)/${speed},${coverCrop(w, h, fx, fy)},setsar=1,fps=${fps}[${label}raw]`
    )
    filters.push(`[${maskIdx}:v]scale=${w}:${h},setsar=1,fps=${fps}[${label}mask]`)
    filters.push(`[${label}raw][${label}mask]alphamerge[${label}a]`)
    const afterMedia = isLast && !layer.border ? 'out' : label
    filters.push(`[${current}][${label}a]overlay=${x}:${y}:format=auto:shortest=1[${afterMedia}]`)
    current = afterMedia
    if (borderIdx >= 0) {
      filters.push(`[${borderIdx}:v]scale=${w}:${h},setsar=1,fps=${fps}[${label}border]`)
      const afterBorder = isLast ? 'out' : `${label}b`
      filters.push(`[${current}][${label}border]overlay=${x}:${y}:format=auto:shortest=1[${afterBorder}]`)
      current = afterBorder
    }
  })
  return filters
}

/**
 * Input order: base, then for each overlay: media, mask[, border].
 * Rounded corners use alphamerge with a pre-rendered mask PNG; optional white border is a second overlay.
 */
export function overlayVideoCoverArgs(options: OverlayVideoCoverOptions) {
  const { base, overlays, size, duration, quality } = options
  const start = options.start ?? 0
  const speed = options.speed ?? 1
  const fps = options.fps ?? 15
  const animated = base.video || overlays.some(layer => layer.video)
  const args = ['-y']

  if (!base.video) args.push('-loop', '1')
  args.push('-i', base.name)
  pushOverlayLayerInputs(args, overlays)

  const filters: string[] = []
  const baseResize = options.fit === 'pad'
    ? `scale=${size}:${size}:force_original_aspect_ratio=decrease,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:black`
    : options.crop
      ? `crop=${options.crop.size}:${options.crop.size}:${options.crop.x}:${options.crop.y},scale=${size}:${size}:flags=lanczos`
      : `scale=${size}:${size}:force_original_aspect_ratio=increase,crop=${size}:${size}`
  filters.push(
    `[0:v]trim=start=${start}:duration=${duration},setpts=(PTS-STARTPTS)/${speed},${baseResize},setsar=1,fps=${fps}[base]`
  )

  if (overlays.length) {
    filters.push(...buildOverlayCompositeFilters(overlays, {
      startInputIndex: 1,
      startLabel: 'base',
      start,
      duration,
      speed,
      fps,
    }))
  } else {
    filters.push('[base]format=yuv420p[out]')
  }

  args.push(
    '-filter_complex', filters.join(';'),
    '-map', '[out]',
    '-t', String(duration / speed),
    '-an',
    '-c:v', 'libwebp',
    '-q:v', String(quality),
    '-loop', '0'
  )
  if (!animated) args.push('-frames:v', '1')
  return [...args, 'out.webp']
}
