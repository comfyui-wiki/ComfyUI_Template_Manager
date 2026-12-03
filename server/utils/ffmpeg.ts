import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

/** Resolved ffmpeg binary: `FFMPEG_PATH` when set, otherwise `ffmpeg` on PATH. */
export function ffmpegBinary(): string {
  return process.env.FFMPEG_PATH?.trim() || 'ffmpeg'
}

/** True when `-encoders` output lists a WebP video encoder (`webp` / `libwebp` / `libwebp_anim`). */
export function encodersOutputHasWebp(output: string): boolean {
  return /(?:^|\n)\s*V[^\n]*\b(?:libwebp(?:_anim)?|webp)\b/i.test(output)
}

export function webpEncoderMissingMessage(bin: string): string {
  return `The ffmpeg binary (${bin}) has no WebP encoder. Set FFMPEG_PATH to a build with libwebp (e.g. Homebrew ffmpeg-full) — this build cannot write animated WebP.`
}

/**
 * Rewrite options removed in ffmpeg 8/9 (`-vsync`) into their modern equivalents, so the
 * shared arg builders can stay usable by both the browser (ffmpeg.wasm, still 5.x) and the
 * native binary. `-vsync 0`/`vfr` -> `-fps_mode passthrough`, `1`/`cfr` -> `cfr`.
 */
export function modernFfmpegArgs(args: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '-vsync') {
      const value = args[++i]
      const mode = value === '1' || value === 'cfr' ? 'cfr' : value === '2' || value === 'vfr' ? 'vfr' : 'passthrough'
      out.push('-fps_mode', mode)
      continue
    }
    if (arg.startsWith('-vsync=')) {
      const value = arg.slice('-vsync='.length)
      out.push('-fps_mode', value === '1' || value === 'cfr' ? 'cfr' : value === '2' || value === 'vfr' ? 'vfr' : 'passthrough')
      continue
    }
    out.push(arg)
  }
  return out
}

type EncoderProbe = (bin: string) => Promise<string>

async function defaultEncoderProbe(bin: string): Promise<string> {
  const { stdout, stderr } = await execFileAsync(bin, ['-hide_banner', '-encoders'], {
    maxBuffer: 2 * 1024 * 1024,
    timeout: 15000,
  })
  return `${stdout || ''}${stderr || ''}`
}

let encoderProbe: EncoderProbe = defaultEncoderProbe
/** Binary path that already passed the WebP encoder check (positive cache only). */
let cachedWebpOkBin: string | null = null

/** Test hook: inject encoder probe output. Pass `null` to restore the real probe. */
export function setEncoderProbeForTests(probe: EncoderProbe | null) {
  encoderProbe = probe || defaultEncoderProbe
  cachedWebpOkBin = null
}

/** Test hook: clear the positive WebP-encoder memo. */
export function resetWebpEncoderCacheForTests() {
  cachedWebpOkBin = null
}

/**
 * Ensures the configured ffmpeg can encode WebP. Probes once per process per binary
 * on success; probe failures are not cached so a later retry can succeed.
 */
export async function assertWebpEncoder(): Promise<void> {
  const bin = ffmpegBinary()
  if (cachedWebpOkBin === bin) return

  let output: string
  try {
    output = await encoderProbe(bin)
  } catch (error) {
    // Do not poison the cache when the binary is missing or the probe fails.
    throw error
  }

  if (!encodersOutputHasWebp(output)) {
    throw new Error(webpEncoderMissingMessage(bin))
  }

  cachedWebpOkBin = bin
}
