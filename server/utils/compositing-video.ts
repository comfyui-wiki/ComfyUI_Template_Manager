import { execFile } from 'child_process'
import { promisify } from 'util'
import { ffmpegBinary } from '~/server/utils/ffmpeg'

const run = promisify(execFile)

/**
 * Matroska containers (`.webm`, `.mkv`) carry timestamps that make ffmpeg's multi-input
 * filters pair frames wrong: `alphamerge` (the rounded-corner mask used for video overlays)
 * freezes after the first frame, so the exported cover looks static. The same clip in an
 * mp4/mov container composites correctly, so matroska inputs are transcoded to h264/mp4
 * before compositing.
 */
const MATROSKA = /\.(webm|mkv)$/i

/** File extension for an uploaded part, from its mime type. */
export function mediaExtension(mime?: string | null): string {
  if (!mime) return 'bin'
  const known: Record<string, string> = {
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'video/x-matroska': 'mkv',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
  }
  if (known[mime]) return known[mime]
  return (mime.split('/')[1] || 'bin').replace(/[^a-z0-9-]/gi, '') || 'bin'
}

export function needsMatroskaNormalization(name: string): boolean {
  return MATROSKA.test(name)
}

/**
 * Returns the name to feed into the filtergraph: the same file unless it is matroska,
 * in which case a normalised `<name>.mp4` is written next to it and returned.
 */
export async function normalizeCompositingVideo(dir: string, name: string): Promise<string> {
  if (!needsMatroskaNormalization(name)) return name
  const out = name.replace(MATROSKA, '.mp4')
  await run(
    ffmpegBinary(),
    ['-y', '-loglevel', 'error', '-i', name, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-an', out],
    { cwd: dir, timeout: 120000, maxBuffer: 4 * 1024 * 1024 }
  )
  return out
}

/** Normalise every video layer in place (image layers are returned untouched). */
export async function normalizeVideoLayers<T extends { name: string; video: boolean }>(
  dir: string,
  layers: T[]
): Promise<T[]> {
  const out: T[] = []
  for (const layer of layers) {
    out.push(layer.video ? { ...layer, name: await normalizeCompositingVideo(dir, layer.name) } : layer)
  }
  return out
}
