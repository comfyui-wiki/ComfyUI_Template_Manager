import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import Editor from '../../components/ThumbnailOverlayEditor.vue'
import { OVERLAY_STYLE_STORAGE_KEY } from '../../lib/thumbnail-overlay-style'

const ctx = { save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), roundRect: vi.fn(), clip: vi.fn(), drawImage: vi.fn(), stroke: vi.fn() }
let wrapper: ReturnType<typeof mount>
beforeEach(() => {
  localStorage.removeItem(OVERLAY_STYLE_STORAGE_KEY)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('Image', class { naturalWidth = 400; naturalHeight = 200; src = ''; decode = () => Promise.resolve() })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as any)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['png'], { type: 'image/png' })))
  wrapper = mount(Editor, { props: { src: 'base.png', video: false, size: 500, crop: null, start: 0, end: 3, speed: 1, disabled: false } })
})
afterEach(() => {
  wrapper.unmount()
  localStorage.removeItem(OVERLAY_STYLE_STORAGE_KEY)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
async function upload(files = [new File(['a'], 'one.png'), new File(['b'], 'two.png')]) {
  const input = wrapper.get('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  await input.trigger('change'); await flushPromises()
}
function draw() { (wrapper.vm as any).drawOverlays(ctx, 500) }
describe('thumbnail overlay editor', () => {
  it('keeps overlays when the composition editor changes', async () => {
    wrapper.unmount()
    const shared = ref<any[]>([])
    const props = { src: '', video: false, size: 500, crop: null, start: 0, end: 3, speed: 1, disabled: false }
    wrapper = mount(Editor, { props, global: { provide: { 'thumbnail-overlay-items': shared } } })
    await upload()
    const other = mount(Editor, { props: { ...props, src: 'sequence.png' }, global: { provide: { 'thumbnail-overlay-items': shared } } })
    expect(other.text()).toContain('one.png')
    expect(other.text()).toContain('two.png')
    other.unmount()
    expect(shared.value).toHaveLength(2)
    await wrapper.findAll('button').find(b => b.text().includes('Remove image'))!.trigger('click')
    expect(shared.value).toHaveLength(1)
  })
  it('splits the selected overlay with the original source through the parent', async () => {
    await upload()
    await wrapper.findAll('button').find(b => b.text() === 'Side by side')!.trigger('click')
    expect(wrapper.emitted('split')?.[0]).toEqual([expect.objectContaining({ name: 'two.png' }), 'horizontal'])
    await wrapper.findAll('button').find(b => b.text() === 'Top and bottom')!.trigger('click')
    expect(wrapper.emitted('split')?.[1]?.[1]).toBe('vertical')
  })
  it('loads multiple images, exports shared geometry and applies adjustable styles', async () => {
    await upload()
    expect(wrapper.text()).toContain('one.png')
    expect(wrapper.text()).toContain('two.png')
    await wrapper.get('input[aria-label="White border width"]').setValue('10')
    await wrapper.get('input[aria-label="Corner radius"]').setValue('30')
    draw()
    expect(ctx.roundRect).toHaveBeenLastCalledWith(50, 50, 175, 87.5, 30)
    expect((ctx as any).lineWidth).toBe(20)
    expect(await (wrapper.vm as any).exportPng()).toBeInstanceOf(Blob)
    expect(wrapper.emitted('change')!.length).toBeGreaterThanOrEqual(4)
  })
  it('drags and resizes within the canvas while preserving the image ratio', async () => {
    await upload()
    const stage = wrapper.get('.touch-none')
    Object.defineProperty(stage.element, 'setPointerCapture', { value: vi.fn() })
    vi.spyOn(stage.element, 'getBoundingClientRect').mockReturnValue({ width: 500 } as DOMRect)
    const layer = wrapper.findAll('.cursor-move')[1]
    await layer.trigger('pointerdown', { clientX: 50, clientY: 50, pointerId: 1 })
    await stage.trigger('pointermove', { clientX: 1000, clientY: 1000 })
    await stage.trigger('pointerup')
    draw()
    expect(ctx.roundRect).toHaveBeenLastCalledWith(325, 412.5, 175, 87.5, 12)
    await layer.trigger('pointerdown', { clientX: 1000, clientY: 1000, pointerId: 1 })
    await stage.trigger('pointermove', { clientX: 675, clientY: 587.5 })
    await stage.trigger('pointerup')
    await wrapper.get('[aria-label="Resize overlay"]').trigger('pointerdown', { clientX: 175, clientY: 87.5, pointerId: 1 })
    await stage.trigger('pointermove', { clientX: 350, clientY: 175 })
    await stage.trigger('pointerup')
    draw()
    expect(ctx.roundRect).toHaveBeenLastCalledWith(0, 0, 350, 175, 12)
  })
  it('shares width, border, and radius across overlays until This image is selected', async () => {
    await upload()
    await wrapper.get('[aria-label="Layout all overlays"]').trigger('click')
    await wrapper.get('[aria-label="Overlay width"]').setValue('20')
    await wrapper.get('[aria-label="White border width"]').setValue('8')
    await wrapper.get('[aria-label="Corner radius"]').setValue('20')
    draw()
    const first = ctx.roundRect.mock.calls.at(-2)!
    const second = ctx.roundRect.mock.calls.at(-1)!
    expect(first[2]).toBe(100)
    expect(second[2]).toBe(100)
    expect(first[4]).toBe(20)
    expect(second[4]).toBe(20)
    expect((ctx as any).lineWidth).toBe(16)
    await wrapper.get('[aria-label="Layout this image"]').trigger('click')
    await wrapper.get('[aria-label="Corner radius"]').setValue('0')
    draw()
    expect(ctx.roundRect.mock.calls.at(-1)![4]).toBe(0)
    expect(ctx.roundRect.mock.calls.at(-2)![4]).toBe(20)
  })
  it('stacks all overlays on an edge with the spacing slider', async () => {
    await upload()
    await wrapper.get('[aria-label="Layout all overlays"]').trigger('click')
    await wrapper.get('[aria-label="Center left"]').trigger('click')
    draw()
    const first = ctx.roundRect.mock.calls.at(-2)!
    const second = ctx.roundRect.mock.calls.at(-1)!
    expect(first[0]).toBeCloseTo(second[0])
    expect(second[1]).toBeCloseTo(first[1] + first[3] + 15)
    await wrapper.get('[aria-label="Overlay group spacing"]').setValue('6')
    draw()
    const afterGap = ctx.roundRect.mock.calls.at(-1)!
    const beforeGap = ctx.roundRect.mock.calls.at(-2)!
    expect(afterGap[1]).toBeCloseTo(beforeGap[1] + beforeGap[3] + 30)
  })
  it('applies presets only to the selected overlay and crops without stretching', async () => {
    await upload()
    await wrapper.get('[aria-label="Layout this image"]').trigger('click')
    await wrapper.get('[aria-label="Overlay crop ratio"]').setValue('1')
    await wrapper.get('[aria-label="Bottom right"]').trigger('click')
    draw()
    expect(ctx.roundRect).toHaveBeenLastCalledWith(305, 305, 175, 175, 12)
    expect(ctx.drawImage).toHaveBeenLastCalledWith(expect.anything(), 100, 0, 200, 200, 305, 305, 175, 175)
    await wrapper.get('[aria-label="Crop horizontal focus"]').setValue('1')
    draw()
    expect(ctx.drawImage).toHaveBeenLastCalledWith(expect.anything(), 200, 0, 200, 200, 305, 305, 175, 175)
    await wrapper.findAll('button').find(b => b.text().includes('one.png'))!.trigger('click')
    expect((wrapper.get('[aria-label="Overlay crop ratio"]').element as HTMLSelectElement).value).toBe('original')
  })
  it('resizes portrait crops within the canvas and restores original proportions', async () => {
    await upload()
    await wrapper.get('[aria-label="Overlay crop ratio"]').setValue(String(9 / 16))
    await wrapper.get('[aria-label="Overlay width"]').setValue('100')
    draw()
    const rect = ctx.roundRect.mock.calls.at(-1)!
    expect(rect[2]).toBe(281.25)
    expect(rect[3]).toBe(500)
    expect(rect[0] + rect[2]).toBeLessThanOrEqual(500)
    expect(rect[1]).toBe(0)
    await wrapper.get('[aria-label="Overlay crop ratio"]').setValue('original')
    draw()
    const restored = ctx.roundRect.mock.calls.at(-1)!
    expect(restored[2] / restored[3]).toBe(2)
  })
  it('lines up top and bottom rows by a shared height', async () => {
    await upload()
    await wrapper.findAll('button').find(b => b.text().includes('one.png'))!.trigger('click')
    await wrapper.get('[aria-label="Overlay crop ratio"]').setValue(String(9 / 16))
    await wrapper.get('[aria-label="Layout all overlays"]').trigger('click')
    await wrapper.get('[aria-label="Bottom center"]').trigger('click')
    expect(wrapper.text()).toContain('Height')
    draw()
    const first = ctx.roundRect.mock.calls.at(-2)!
    const second = ctx.roundRect.mock.calls.at(-1)!
    expect(first[3]).toBeCloseTo(second[3])
    expect(first[1]).toBeCloseTo(second[1])
    await wrapper.get('[aria-label="Overlay height"]').setValue('20')
    draw()
    const resizedFirst = ctx.roundRect.mock.calls.at(-2)!
    const resizedSecond = ctx.roundRect.mock.calls.at(-1)!
    expect(resizedFirst[3]).toBeCloseTo(100)
    expect(resizedSecond[3]).toBeCloseTo(100)
    expect(resizedFirst[1]).toBeCloseTo(resizedSecond[1])
  })
  it('removes overlays and clears them when the base changes', async () => {
    await upload()
    await wrapper.findAll('button').find(b => b.text() === 'Remove image')!.trigger('click')
    expect(wrapper.text()).not.toContain('two.png')
    await wrapper.setProps({ src: 'other.png' })
    expect(await (wrapper.vm as any).exportPng()).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
  it('reuses size, border, corners, and edge for the next overlay', async () => {
    await upload([new File(['a'], 'one.png')])
    await wrapper.get('[aria-label="Overlay width"]').setValue('20')
    await wrapper.get('[aria-label="White border width"]').setValue('8')
    await wrapper.get('[aria-label="Corner radius"]').setValue('20')
    await wrapper.get('[aria-label="Center left"]').trigger('click')
    await upload([new File(['b'], 'two.png')])
    draw()
    const first = ctx.roundRect.mock.calls.at(-2)!
    const second = ctx.roundRect.mock.calls.at(-1)!
    expect(first[2]).toBe(100)
    expect(second[2]).toBe(100)
    expect(first[0]).toBeCloseTo(second[0])
    expect(first[4]).toBe(20)
    expect(second[4]).toBe(20)
    expect((ctx as any).lineWidth).toBe(16)
    wrapper.unmount()
    wrapper = mount(Editor, { props: { src: 'next.png', video: false, size: 500, crop: null, start: 0, end: 3, speed: 1, disabled: false } })
    await upload([new File(['c'], 'three.png')])
    draw()
    const restored = ctx.roundRect.mock.calls.at(-1)!
    expect(restored[2]).toBe(100)
    expect(restored[0]).toBeCloseTo(20)
    expect(restored[4]).toBe(20)
  })
})
