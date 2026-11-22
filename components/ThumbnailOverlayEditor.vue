<template>
  <div class="space-y-4">
    <label
      class="relative flex min-h-20 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-border bg-muted/30 px-4 py-4 text-center transition-colors hover:border-primary/40 hover:bg-muted/50"
      :class="disabled ? 'pointer-events-none opacity-50' : ''"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      <ImagePlus class="pointer-events-none h-5 w-5 text-muted-foreground" />
      <div class="pointer-events-none space-y-0.5">
        <p class="text-sm font-medium">Add images</p>
        <p class="text-xs text-muted-foreground">Drop files here or click to upload. Drag on the canvas to place them; pull the corner to resize.</p>
      </div>
      <input
        ref="overlayInput"
        type="file"
        accept="image/*"
        multiple
        :disabled="disabled"
        class="absolute inset-0 cursor-pointer opacity-0"
        aria-label="Upload overlay images"
        @change="addImages"
      >
    </label>

    <div v-if="!hideSplit" class="space-y-2 rounded-xl border p-3">
      <p class="text-sm font-medium">Split source + overlay</p>
      <div class="flex flex-wrap gap-2">
        <Button type="button" size="sm" :disabled="disabled || !active" @click="splitSelected('horizontal')">Side by side</Button>
        <Button type="button" size="sm" :disabled="disabled || !active" @click="splitSelected('vertical')">Top and bottom</Button>
      </div>
      <label class="block text-xs">Or add a second image / video to split with the source
        <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" :disabled="disabled" @change="splitUpload">
      </label>
      <p class="text-xs text-muted-foreground">The original source fills one panel; the selected overlay fills the other. Crop each panel independently in the split editor.</p>
    </div>

    <div class="flex flex-col items-start gap-3 sm:flex-row">
      <div class="min-w-0 flex-1 space-y-3">
        <div ref="stage" class="relative mx-auto aspect-square w-full max-w-[min(100%,56vh)] overflow-hidden rounded-xl bg-zinc-950 shadow-inner ring-1 ring-border touch-none" @pointermove="move" @pointerup="end" @pointercancel="end">
          <canvas ref="preview" class="absolute inset-0 h-full w-full" />
          <div
            v-for="item in items"
            :key="item.id"
            class="absolute cursor-move"
            :style="{ left: item.x * 100 + '%', top: item.y * 100 + '%', width: item.w * 100 + '%', height: item.h * 100 + '%' }"

            @pointerdown="start($event, item, false)"
          >
            <span
              class="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-offset-0"
              :class="selected === item.id ? 'ring-sky-400' : 'ring-transparent'"
            />
            <button
              v-if="selected === item.id"
              type="button"
              aria-label="Resize overlay"
              class="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-sm border border-sky-500 bg-white text-sky-700 shadow cursor-nwse-resize"
              @pointerdown.stop="start($event, item, true)"
            >
              <svg viewBox="0 0 12 12" class="h-3 w-3" aria-hidden="true">
                <path d="M11 5v6H5" fill="none" stroke="currentColor" stroke-width="1.6" />
                <path d="M7 11 11 7" fill="none" stroke="currentColor" stroke-width="1.6" />
              </svg>
            </button>
          </div>
        </div>

        <div v-if="items.length" class="flex flex-wrap gap-2">
          <button
            v-for="(item, index) in items"
            :key="item.id"
            type="button"
            class="inline-flex max-w-[12rem] items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs transition-colors"
            :class="selected === item.id
              ? 'border-sky-500 bg-sky-500/10 text-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-muted/60'"
            :aria-pressed="selected === item.id"
            @click="selected = item.id"
          >
            <img :src="item.url" alt="" class="h-7 w-7 shrink-0 rounded object-cover bg-zinc-900">
            <span class="min-w-0 truncate">{{ index + 1 }}. {{ item.name }}</span>
          </button>
        </div>
      </div>

      <aside v-if="active" class="w-full shrink-0 space-y-3 rounded-xl border bg-background p-3 sticky top-0 sm:w-52">
        <fieldset :disabled="disabled" class="space-y-2">
          <legend class="text-sm font-medium">Quick layout</legend>
          <div class="grid w-[132px] grid-cols-3 gap-1">
            <button
              v-for="position in positions"
              :key="position.label"
              type="button"
              :aria-label="position.label"
              :title="position.label"
              class="flex h-9 items-center justify-center rounded-md border transition-colors disabled:opacity-50"
              :class="isAt(position.x, position.y)
                ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'"
              @click="place(position.x, position.y)"
            >
              <component :is="position.icon" class="h-3.5 w-3.5" />
            </button>
          </div>
        </fieldset>
        <div class="grid grid-cols-2 gap-1">
          <Button type="button" size="xs" :variant="layoutScope === 'selected' ? 'default' : 'outline'" :disabled="disabled" aria-label="Layout this image" @click="setLayoutScope('selected')">This image</Button>
          <Button type="button" size="xs" :variant="layoutScope === 'all' ? 'default' : 'outline'" :disabled="disabled || items.length < 2" aria-label="Layout all overlays" @click="setLayoutScope('all')">All overlays</Button>
        </div>
        <label class="block space-y-1 text-xs">
          <span class="flex justify-between"><span>Spacing</span><span class="tabular-nums text-muted-foreground">{{ Math.round(stackGap * 100) }}%</span></span>
          <input aria-label="Overlay group spacing" type="range" min="0" max="12" step="1" :value="stackGap * 100" :disabled="disabled || layoutScope !== 'all' || items.length < 2" class="w-full accent-sky-600" @input="setGap(Number(($event.target as HTMLInputElement).value) / 100)">
        </label>
        <label class="block space-y-1 text-xs">
          <span class="flex justify-between"><span>{{ sizeAxis === 'height' ? 'Height' : 'Width' }}</span><span class="tabular-nums text-muted-foreground">{{ Math.round(activeSpan * 100) }}%</span></span>
          <input :aria-label="sizeAxis === 'height' ? 'Overlay height' : 'Overlay width'" type="range" min="4" max="100" :value="activeSpan * 100" :disabled="disabled" class="w-full accent-sky-600" @input="setSpan(Number(($event.target as HTMLInputElement).value) / 100)">
        </label>
        <label class="block space-y-1 text-xs">
          <span class="flex justify-between"><span>White border</span><span class="tabular-nums text-muted-foreground">{{ active.border }} px</span></span>
          <input aria-label="White border width" type="range" min="0" max="24" :value="active.border" :disabled="disabled" class="w-full accent-sky-600" @input="setBorder(Number(($event.target as HTMLInputElement).value))">
        </label>
        <label class="block space-y-1 text-xs">
          <span class="flex justify-between"><span>Corner radius</span><span class="tabular-nums text-muted-foreground">{{ active.radius }} px</span></span>
          <input aria-label="Corner radius" type="range" min="0" max="100" :value="active.radius" :disabled="disabled" class="w-full accent-sky-600" @input="setRadius(Number(($event.target as HTMLInputElement).value))">
        </label>
        <p class="text-[11px] text-muted-foreground">All overlays share the edge, spacing, {{ sizeAxis === 'height' ? 'height' : 'width' }}, border, and corners. Top and bottom rows line up by height; side stacks line up by width. New stills reuse these settings. This image edits only the selected still.</p>
      </aside>
    </div>

    <div v-if="active" class="space-y-4 rounded-xl border bg-background p-4 shadow-sm">
      <label class="block space-y-1.5 text-sm">
        <span class="font-medium">Crop ratio</span>
        <select
          aria-label="Overlay crop ratio"
          :value="active.ratio"
          :disabled="disabled"
          class="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          @change="setRatio(($event.target as HTMLSelectElement).value)"
        >
          <option value="original">Original</option>
          <option value="1">1:1 Square</option>
          <option :value="4 / 3">4:3 Landscape</option>
          <option :value="3 / 4">3:4 Portrait</option>
          <option :value="16 / 9">16:9 Widescreen</option>
          <option :value="9 / 16">9:16 Vertical</option>
        </select>
      </label>

      <div v-if="active.ratio !== 'original'" class="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
        <p class="font-medium">Crop focus</p>
        <label class="block space-y-1">
          <span class="text-xs text-muted-foreground">Horizontal</span>
          <input v-model.number="active.focusX" aria-label="Crop horizontal focus" type="range" min="0" max="1" step="0.01" :disabled="disabled" class="w-full accent-sky-600" @input="changed">
        </label>
        <label class="block space-y-1">
          <span class="text-xs text-muted-foreground">Vertical</span>
          <input v-model.number="active.focusY" aria-label="Crop vertical focus" type="range" min="0" max="1" step="0.01" :disabled="disabled" class="w-full accent-sky-600" @input="changed">
        </label>
      </div>

      <Button type="button" variant="outline" size="sm" :disabled="disabled" class="text-destructive hover:text-destructive" @click="remove">
        <Trash2 class="h-3.5 w-3.5" />
        Remove image
      </Button>
    </div>

    <p v-if="error" role="alert" class="text-sm text-red-600">{{ error }}</p>
    <video v-if="video" ref="media" :src="src" muted playsinline class="hidden" @loadeddata="play" @timeupdate="loop" />
    <img v-else-if="!renderBase" ref="still" :src="src" class="hidden" alt="" />
  </div>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, inject, type Ref, type Component } from 'vue'
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Circle,
  ImagePlus,
  Trash2,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { fitOverlayGroup, overlaySourceCrop, fitOverlayHeight, fitOverlaySize, overlayPosition, overlayStackAxis, layoutOverlaysOnEdge, clampOverlayGap } from '~/lib/thumbnail-overlay-layout'
import { loadOverlayStylePrefs, saveOverlayStylePrefs } from '~/lib/thumbnail-overlay-style'

const props = defineProps<{ src: string; video: boolean; size: number; crop: { x: number; y: number; size: number } | null; start: number; end: number; speed: number; disabled: boolean; resetKey?: number; renderBase?: (ctx: CanvasRenderingContext2D, size: number) => void; hideSplit?: boolean }>()
const emit = defineEmits<{ change: []; split: [file: File, direction: 'horizontal' | 'vertical'] }>()
type Overlay = { file: File; id: number; name: string; image: HTMLImageElement; url: string; x: number; y: number; w: number; h: number; border: number; radius: number; ratio: string; focusX: number; focusY: number }
const sharedItems = inject<Ref<Overlay[]> | null>('thumbnail-overlay-items', null)
const items = sharedItems || ref<Overlay[]>([])
const selected = ref(0)
const remembered = loadOverlayStylePrefs()
const layoutScope = ref<'selected' | 'all'>(remembered.layoutScope)
const stackGap = ref(remembered.gap)
const lastLayout = ref<{ x: number; y: number } | null>(remembered.layout)
const active = computed(() => items.value.find(i => i.id === selected.value) || items.value.at(-1))
const sizeAxis = computed(() => {
  const layout = lastLayout.value
  if (!layout) return 'width' as const
  const grouped = layoutScope.value === 'all' && items.value.length > 1
  if (grouped || (active.value && isAt(layout.x, layout.y))) return overlayStackAxis(layout.x, layout.y)
  return 'width' as const
})
const activeSpan = computed(() => {
  if (!active.value) return remembered.width
  return sizeAxis.value === 'height' ? active.value.h : active.value.w
})
const stage = ref<HTMLElement>()
const preview = ref<HTMLCanvasElement>()
const overlayInput = ref<HTMLInputElement>()
const media = ref<HTMLVideoElement>()
const still = ref<HTMLImageElement>()
const error = ref('')
let nextId = 0, frame = 0, disposed = false, generation = 0
let drag: { id: number; px: number; py: number; x: number; y: number; w: number; h: number; resize: boolean } | null = null
const changed = () => emit('change')
const positions: { label: string; icon: Component; x: number; y: number }[] = [
  { label: 'Top left', icon: ArrowUpLeft, x: 0, y: 0 },
  { label: 'Top center', icon: ArrowUp, x: .5, y: 0 },
  { label: 'Top right', icon: ArrowUpRight, x: 1, y: 0 },
  { label: 'Center left', icon: ArrowLeft, x: 0, y: .5 },
  { label: 'Center', icon: Circle, x: .5, y: .5 },
  { label: 'Center right', icon: ArrowRight, x: 1, y: .5 },
  { label: 'Bottom left', icon: ArrowDownLeft, x: 0, y: 1 },
  { label: 'Bottom center', icon: ArrowDown, x: .5, y: 1 },
  { label: 'Bottom right', icon: ArrowDownRight, x: 1, y: 1 },
]
function splitSelected(direction: 'horizontal' | 'vertical') {
  if (!props.disabled && active.value) emit('split', active.value.file, direction)
}
function splitUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]; input.value = ''
  if (file && !props.disabled) emit('split', file, 'horizontal')
}
function isAt(x: number, y: number) {
  if (layoutScope.value === 'all' && items.value.length > 1 && lastLayout.value) {
    return lastLayout.value.x === x && lastLayout.value.y === y
  }
  if (!active.value) return false
  const placed = overlayPosition(active.value.w, active.value.h, x, y)
  return Math.abs(placed.x - active.value.x) < 0.02 && Math.abs(placed.y - active.value.y) < 0.02
}
function persistPrefs() {
  const item = active.value
  remembered.width = item?.w ?? remembered.width
  remembered.border = item?.border ?? remembered.border
  remembered.radius = item?.radius ?? remembered.radius
  remembered.gap = stackGap.value
  remembered.layoutScope = layoutScope.value
  remembered.layout = lastLayout.value
  saveOverlayStylePrefs(remembered)
}
function styleSnapshot() {
  const item = active.value
  return {
    width: item?.w ?? remembered.width,
    border: item?.border ?? remembered.border,
    radius: item?.radius ?? remembered.radius,
  }
}
function setLayoutScope(scope: 'selected' | 'all') {
  layoutScope.value = scope
  persistPrefs()
}
function applyGroupLayout(horizontal: number, vertical: number) {
  if (overlayStackAxis(horizontal, vertical) === 'height') {
    const span = active.value?.h ?? items.value[0]?.h ?? remembered.width
    equalizeSpan(items.value, 'height', span)
  }
  const fitted = fitOverlayGroup(items.value, horizontal === 0 || horizontal === 1, stackGap.value)
  fitted.forEach((size, index) => Object.assign(items.value[index], size))
  const packed = layoutOverlaysOnEdge(
    items.value.map(item => ({ w: item.w, h: item.h })),
    horizontal,
    vertical,
    stackGap.value
  )
  packed.forEach((pos, index) => {
    items.value[index].x = pos.x
    items.value[index].y = pos.y
  })
  lastLayout.value = { x: horizontal, y: vertical }
}
function place(x: number, y: number) {
  if (props.disabled) return
  lastLayout.value = { x, y }
  if (layoutScope.value === 'all' && items.value.length > 1) applyGroupLayout(x, y)
  else if (active.value) Object.assign(active.value, overlayPosition(active.value.w, active.value.h, x, y))
  persistPrefs()
  changed()
}
function setGap(value: number) {
  stackGap.value = clampOverlayGap(value)
  relayoutIfGrouped()
  persistPrefs()
  changed()
}
function styleTargets() {
  if (layoutScope.value === 'all' && items.value.length > 1) return items.value
  return active.value ? [active.value] : []
}
function resizeItem(item: Overlay, width: number, ratio: number) {
  const cx = item.x + item.w / 2, cy = item.y + item.h / 2
  Object.assign(item, fitOverlaySize(width, ratio))
  item.x = Math.max(0, Math.min(1 - item.w, cx - item.w / 2))
  item.y = Math.max(0, Math.min(1 - item.h, cy - item.h / 2))
}
function equalizeSpan(list: Overlay[], axis: 'width' | 'height', span: number) {
  const ratios = list.map(item => item.w / item.h)
  const apply = (value: number) => {
    list.forEach((item, index) => {
      Object.assign(item, axis === 'height' ? fitOverlayHeight(value, ratios[index]) : fitOverlaySize(value, ratios[index]))
    })
  }
  apply(span)
  const limited = Math.min(...list.map(item => axis === 'height' ? item.h : item.w))
  if (limited < span - 1e-4) apply(limited)
}
function setSpan(span: number) {
  if (props.disabled) return
  const axis = sizeAxis.value
  for (const item of styleTargets()) {
    const ratio = item.w / item.h
    const cx = item.x + item.w / 2, cy = item.y + item.h / 2
    Object.assign(item, axis === 'height' ? fitOverlayHeight(span, ratio) : fitOverlaySize(span, ratio))
    item.x = Math.max(0, Math.min(1 - item.w, cx - item.w / 2))
    item.y = Math.max(0, Math.min(1 - item.h, cy - item.h / 2))
  }
  relayoutIfGrouped()
  persistPrefs()
  changed()
}
function relayoutIfGrouped() {
  if (layoutScope.value === 'all' && lastLayout.value && items.value.length > 1) {
    applyGroupLayout(lastLayout.value.x, lastLayout.value.y)
  }
}
function setRatio(value: string) {
  if (!active.value || props.disabled) return
  active.value.ratio = value
  active.value.focusX = active.value.focusY = .5
  resizeItem(active.value, active.value.w, value === 'original' ? active.value.image.naturalWidth / active.value.image.naturalHeight : Number(value))
  relayoutIfGrouped()
  persistPrefs()
  changed()
}
function setBorder(value: number) {
  if (props.disabled) return
  for (const item of styleTargets()) item.border = value
  persistPrefs()
  changed()
}
function setRadius(value: number) {
  if (props.disabled) return
  for (const item of styleTargets()) item.radius = value
  persistPrefs()
  changed()
}
async function addFiles(files: File[]) {
  error.value = ''
  const version = generation
  const style = styleSnapshot()
  for (const file of files) {
    const url = URL.createObjectURL(file), image = new Image()
    try {
      image.src = url
      await image.decode()
      if (disposed || version !== generation) { URL.revokeObjectURL(url); continue }
      const ratio = image.naturalWidth / image.naturalHeight
      const edge = lastLayout.value ? overlayStackAxis(lastLayout.value.x, lastLayout.value.y) : 'width'
      const sharedHeight = edge === 'height' && items.value.length ? items.value[0].h : null
      const size = sharedHeight != null ? fitOverlayHeight(sharedHeight, ratio) : fitOverlaySize(style.width, ratio)
      const pos = lastLayout.value
        ? overlayPosition(size.w, size.h, lastLayout.value.x, lastLayout.value.y)
        : { x: .1, y: .1 }
      nextId = Math.max(nextId, ...items.value.map(item => item.id))
      items.value.push({ file, id: ++nextId, name: file.name, image, url, ...pos, ...size, border: style.border, radius: style.radius, ratio: 'original', focusX: .5, focusY: .5 })
      selected.value = nextId
      changed()
    } catch { URL.revokeObjectURL(url); error.value = `Could not load ${file.name}` }
  }
  relayoutIfGrouped()
  persistPrefs()
}
async function addImages(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  await addFiles(files)
}
async function onDrop(event: DragEvent) {
  if (props.disabled) return
  const files = Array.from(event.dataTransfer?.files || []).filter(file => file.type.startsWith('image/'))
  if (files.length) await addFiles(files)
}
function remove() {
  if (!active.value || props.disabled) return
  const removedId = active.value.id
  URL.revokeObjectURL(active.value.url)
  items.value = items.value.filter(i => i.id !== removedId)
  selected.value = items.value.at(-1)?.id || 0
  relayoutIfGrouped()
  changed()
}
function start(e: PointerEvent, item: Overlay, resize: boolean) {
  if (props.disabled) return
  e.preventDefault()
  selected.value = item.id
  stage.value?.setPointerCapture(e.pointerId)
  drag = { id: item.id, px: e.clientX, py: e.clientY, x: item.x, y: item.y, w: item.w, h: item.h, resize }
}
function move(e: PointerEvent) {
  if (!drag || !stage.value) return
  const item = items.value.find(i => i.id === drag!.id)!
  lastLayout.value = null
  const width = stage.value.getBoundingClientRect().width
  const dx = (e.clientX - drag.px) / width, dy = (e.clientY - drag.py) / width
  if (drag.resize) {
    const ratio = drag.h / drag.w
    item.w = Math.max(Math.min(.04, 1 - item.x, (1 - item.y) / ratio), Math.min(drag.w + (Math.abs(dx) >= Math.abs(dy) ? dx : dy / ratio), 1 - item.x, (1 - item.y) / ratio))
    item.h = item.w * ratio
  } else {
    item.x = Math.max(0, Math.min(1 - item.w, drag.x + dx))
    item.y = Math.max(0, Math.min(1 - item.h, drag.y + dy))
  }
  changed()
}
function end() { drag = null; persistPrefs() }
function drawOverlays(ctx: CanvasRenderingContext2D, size: number) {
  for (const item of items.value) {
    const snap = (n: number) => Math.round(n * 1e6) / 1e6
    const x = snap(item.x * size), y = snap(item.y * size), w = snap(item.w * size), h = snap(item.h * size)
    const radius = Math.min(item.radius * size / props.size, w / 2, h / 2)
    const border = Math.min(item.border * size / props.size, w / 2, h / 2)
    ctx.save()
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip()
    const crop = overlaySourceCrop(item.image.naturalWidth, item.image.naturalHeight, item.w / item.h, item.focusX, item.focusY)
    ctx.drawImage(item.image, crop.x, crop.y, crop.width, crop.height, x, y, w, h)
    if (border) {
      ctx.strokeStyle = 'white'; ctx.lineWidth = border * 2
      ctx.stroke()
    }
    ctx.restore()
  }
}
function render() {
  const canvas = preview.value
  if (canvas) {
    if (canvas.width !== props.size) canvas.width = canvas.height = props.size
    const ctx = canvas.getContext('2d')!
    const source = props.video ? media.value : still.value
    const w = props.video ? media.value?.videoWidth : still.value?.naturalWidth
    const h = props.video ? media.value?.videoHeight : still.value?.naturalHeight
    ctx.fillStyle = 'black'; ctx.fillRect(0, 0, props.size, props.size)
    if (props.renderBase) props.renderBase(ctx, props.size)
    else if (source && w && h && (!props.video || (media.value?.readyState || 0) >= 2)) {
      if (props.crop) ctx.drawImage(source, props.crop.x * w, props.crop.y * h, props.crop.size * w, props.crop.size * w, 0, 0, props.size, props.size)
      else {
        const scale = props.size / Math.max(w, h)
        ctx.drawImage(source, (props.size - w * scale) / 2, (props.size - h * scale) / 2, w * scale, h * scale)
      }
    }
    drawOverlays(ctx, props.size)
  }
  frame = requestAnimationFrame(render)
}
function play() { if (media.value) { media.value.currentTime = props.start; media.value.playbackRate = props.speed; media.value.play().catch(() => {}) } }
function loop() { if (media.value && media.value.currentTime >= props.end) media.value.currentTime = props.start }
function reset() { if (sharedItems) { generation++; selected.value = 0; drag = null; return }; generation++; items.value.forEach(i => URL.revokeObjectURL(i.url)); items.value = []; selected.value = 0; drag = null }
watch(items, changed, { deep: true })
watch(() => props.resetKey ?? props.src, reset)
watch(() => props.src, () => {
  still.value?.decode?.().catch(() => {})
})
watch(() => [props.start, props.end, props.speed], play)
onMounted(() => {
  frame = requestAnimationFrame(render)
  if (lastLayout.value && overlayStackAxis(lastLayout.value.x, lastLayout.value.y) === 'height') relayoutIfGrouped()
})
onBeforeUnmount(() => { disposed = true; cancelAnimationFrame(frame); reset() })
async function exportPng(): Promise<Blob | null> {
  if (!items.value.length) return null
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = props.size
  drawOverlays(canvas.getContext('2d')!, props.size)
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not render overlay images')), 'image/png'))
}
defineExpose({ drawOverlays, exportPng })
</script>
