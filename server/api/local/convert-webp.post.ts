import { promises as fs } from 'fs'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { createError, readMultipartFormData } from 'h3'
import { clampPlaybackSpeed, withPlaybackSpeedFilter } from '~/lib/webp-playback-speed'
import { isLocalRepoMode } from '~/server/utils/local-repo'
import { ffmpegBinary } from '~/server/utils/ffmpeg'

const execFileAsync = promisify(execFile)

/** ffmpeg builds without libwebp (Homebrew 9.x on this Mac) cannot write animated WebP. */
function looksLikeMissingWebpEncoder(stderr: string): boolean {
  return /Unknown encoder 'libwebp'|Encoder not found|Error selecting an encoder/i.test(stderr)
}

/**
 * Fallback: ffmpeg decodes/scales/speeds into a PNG sequence, `img2webp` (webp CLI) assembles
 * the animated WebP. Keeps working when ffmpeg was built without libwebp.
 */
async function encodeWithImg2Webp(options: {
  ffmpegArgs: string[]
  outputPath: string
  fps: number
  quality: number
  framesDir: string
}): Promise<void> {
  const { ffmpegArgs, outputPath, fps, quality, framesDir } = options
  await fs.mkdir(framesDir, { recursive: true })
  await execFileAsync(ffmpegBinary(), [...ffmpegArgs, '-an', '-start_number', '0', `${framesDir}/f_%05d.png`], {
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120000,
  })

  const files = (await fs.readdir(framesDir)).filter(f => f.endsWith('.png')).sort()
  if (files.length === 0) throw new Error('ffmpeg produced no frames for the WebP fallback')

  const frameMs = Math.max(20, Math.round(1000 / fps))
  await execFileAsync('img2webp', [
    '-loop', '0', '-d', String(frameMs), '-q', String(quality),
    ...files.map(f => `${framesDir}/${f}`), '-o', outputPath,
  ], { maxBuffer: 32 * 1024 * 1024, timeout: 120000 })
}

export default defineEventHandler(async (event) => {
  if (!isLocalRepoMode()) throw createError({ statusCode: 404, statusMessage: 'Native conversion requires local repo mode' })
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.data)
  if (!file?.data) throw createError({ statusCode: 400, statusMessage: 'Missing video file' })
  const value = (name: string, fallback: string) => parts?.find(p => p.name === name)?.data?.toString() || fallback
  const start = Math.max(0, Number(value('start', '0')) || 0)
  const end = Math.max(start + 0.05, Number(value('end', '3')) || 3)
  const size = Math.max(1, Math.round(Number(value('size', '512')) || 512))
  const fps = Math.max(1, Math.min(60, Math.round(Number(value('fps', '15')) || 15)))
  const quality = Math.max(0, Math.min(100, Math.round(Number(value('quality', '95')) || 95)))
  const speed = clampPlaybackSpeed(Number(value('speed', '1')) || 1)
  const fitMode = value('fitMode', 'crop')
  const cropSize = Math.round(Number(value('cropSize', '0')) || 0)
  const useCrop = fitMode === 'crop' && cropSize > 1
  const cropX = Math.max(0, Math.round(Number(value('cropX', '0')) || 0))
  const cropY = Math.max(0, Math.round(Number(value('cropY', '0')) || 0))
  const overlay = parts?.find(part => part.name === 'overlay' && part.data)
  const tempDir = await fs.mkdtemp('/tmp/comfyui-webp-')
  const inputPath = `${tempDir}/input`
  const outputPath = `${tempDir}/output.webp`
  try {
    await fs.writeFile(inputPath, file.data)
    const overlayPath = `${tempDir}/overlay.png`
    if (overlay) await fs.writeFile(overlayPath, overlay.data)
    const baseFilter = useCrop
      ? `fps=${fps},crop=${cropSize}:${cropSize}:min(${cropX}\\,iw-${cropSize}):min(${cropY}\\,ih-${cropSize}),scale=${size}:${size}:flags=lanczos`
      : `fps=${fps},scale=${size}:${size}:force_original_aspect_ratio=decrease,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=black`
    const filter = withPlaybackSpeedFilter(baseFilter, speed)
    const compositeFilter = `[0:v]${filter}[base];[base][1:v]overlay=0:0:format=auto[out]`

    // Shared head of the ffmpeg invocation; the tail differs between the two encoders.
    const inputs = ['-ss', String(start), '-t', String(end - start), '-i', inputPath,
      ...(overlay ? ['-i', overlayPath] : [])]
    const videoArgs = overlay
      ? ['-filter_complex', compositeFilter, '-map', '[out]']
      : ['-vf', filter]

    try {
      await execFileAsync(ffmpegBinary(), ['-y', ...inputs, ...videoArgs, '-vcodec', 'libwebp', '-lossless', '0',
        '-compression_level', '4', '-q:v', String(quality), '-loop', '0', '-preset', 'default', '-an',
        '-fps_mode', 'passthrough', outputPath], { maxBuffer: 10 * 1024 * 1024 })
    } catch (error: any) {
      const stderr = String(error?.stderr || error?.message || '')
      if (!looksLikeMissingWebpEncoder(stderr)) throw error
      await encodeWithImg2Webp({
        ffmpegArgs: ['-y', ...inputs, ...videoArgs],
        outputPath,
        fps,
        quality,
        framesDir: `${tempDir}/frames`,
      })
    }
    setHeader(event, 'Content-Type', 'image/webp')
    return await fs.readFile(outputPath)
  } catch (error: any) {
    throw createError({ statusCode: 500, statusMessage: `Native FFmpeg conversion failed: ${error?.stderr || error?.message || 'unknown error'}` })
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
  }
})
