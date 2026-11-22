import { describe, it, expect } from 'vitest'
import { applyContentLocale, type ContentCategory } from '~/lib/content-locale-overlay'

const english: ContentCategory[] = [
  {
    moduleName: 'default',
    title: 'Image',
    category: 'Foundation',
    templates: [
      {
        name: 'image_a',
        title: 'Alpha Edit',
        description: 'English description A',
        tags: ['edit', 'Int8'],
        models: ['qwen'],
        mediaType: 'image'
      },
      {
        name: 'image_b',
        title: 'Beta Gen',
        description: 'English description B',
        tags: ['gen'],
        models: ['flux']
      }
    ]
  },
  {
    moduleName: 'video',
    title: 'Video',
    templates: [
      {
        name: 'video_x',
        title: 'Clip X',
        description: 'English video',
        tags: ['video']
      }
    ]
  }
]

describe('applyContentLocale', () => {
  it('overlays translated title/description/tags and category title (happy path)', () => {
    const translated: ContentCategory[] = [
      {
        moduleName: 'default',
        title: '图像',
        templates: [
          {
            name: 'image_a',
            title: '阿尔法编辑',
            description: '中文描述 A',
            tags: ['图片编辑', 'Int8'],
            models: ['SHOULD_NOT_USE']
          },
          {
            name: 'image_b',
            title: '贝塔生成',
            description: '中文描述 B',
            tags: ['生成']
          }
        ]
      },
      {
        moduleName: 'video',
        title: '视频',
        templates: [
          {
            name: 'video_x',
            title: '片段 X',
            description: '中文视频',
            tags: ['视频']
          }
        ]
      }
    ]

    const result = applyContentLocale(english, translated)

    expect(result).toHaveLength(2)
    expect(result[0].title).toBe('图像')
    expect(result[0].titleEn).toBe('Image')
    expect(result[0].moduleName).toBe('default')
    expect(result[0].category).toBe('Foundation')

    const a = result[0].templates![0]
    expect(a.title).toBe('阿尔法编辑')
    expect(a.description).toBe('中文描述 A')
    expect(a.tags).toEqual(['图片编辑', 'Int8'])
    expect(a.models).toEqual(['qwen'])
    expect(a.mediaType).toBe('image')

    expect(result[1].title).toBe('视频')
    expect(result[1].titleEn).toBe('Video')
    expect(result[1].templates![0].title).toBe('片段 X')
  })

  it('falls back to English when translated description is empty', () => {
    const translated: ContentCategory[] = [
      {
        moduleName: 'default',
        title: '图像',
        templates: [
          {
            name: 'image_a',
            title: '阿尔法编辑',
            description: '',
            tags: ['图片编辑']
          },
          {
            name: 'image_b',
            title: '贝塔生成',
            description: '   ',
            tags: []
          }
        ]
      },
      { moduleName: 'video', title: '视频', templates: [] }
    ]

    const result = applyContentLocale(english, translated)
    expect(result[0].templates![0].description).toBe('English description A')
    expect(result[0].templates![0].title).toBe('阿尔法编辑')
    expect(result[0].templates![1].description).toBe('English description B')
    // empty tags array → keep English
    expect(result[0].templates![1].tags).toEqual(['gen'])
  })

  it('keeps English for templates missing from the translation file', () => {
    const translated: ContentCategory[] = [
      {
        moduleName: 'default',
        title: '图像',
        templates: [
          {
            name: 'image_a',
            title: '阿尔法编辑',
            description: '中文 A',
            tags: ['编辑']
          }
          // image_b intentionally omitted
        ]
      },
      { moduleName: 'video', title: '视频', templates: [] }
    ]

    const result = applyContentLocale(english, translated)
    expect(result[0].templates![1].title).toBe('Beta Gen')
    expect(result[0].templates![1].description).toBe('English description B')
    expect(result[0].templates![1].tags).toEqual(['gen'])
    expect(result[0].templates![1].models).toEqual(['flux'])
  })

  it('returns English unchanged when translatedCategories is null', () => {
    const result = applyContentLocale(english, null)
    expect(result).toBe(english)
    expect(result[0].title).toBe('Image')
  })

  it('does not mutate the input arrays or objects', () => {
    const translated: ContentCategory[] = [
      {
        moduleName: 'default',
        title: '图像',
        templates: [
          {
            name: 'image_a',
            title: '阿尔法编辑',
            description: '中文 A',
            tags: ['编辑']
          },
          {
            name: 'image_b',
            title: '贝塔生成',
            description: '中文 B',
            tags: ['生成']
          }
        ]
      },
      {
        moduleName: 'video',
        title: '视频',
        templates: [
          {
            name: 'video_x',
            title: '片段 X',
            description: '中文视频',
            tags: ['视频']
          }
        ]
      }
    ]

    const englishSnap = JSON.parse(JSON.stringify(english))
    const translatedSnap = JSON.parse(JSON.stringify(translated))

    applyContentLocale(english, translated)

    expect(english).toEqual(englishSnap)
    expect(translated).toEqual(translatedSnap)
  })

  it('matches categories by index when moduleName is ambiguous', () => {
    const enDup: ContentCategory[] = [
      { moduleName: 'same', title: 'First', templates: [{ name: 't1', title: 'T1' }] },
      { moduleName: 'same', title: 'Second', templates: [{ name: 't2', title: 'T2' }] }
    ]
    const zhDup: ContentCategory[] = [
      { moduleName: 'same', title: '第一', templates: [{ name: 't1', title: '中1' }] },
      { moduleName: 'same', title: '第二', templates: [{ name: 't2', title: '中2' }] }
    ]

    const result = applyContentLocale(enDup, zhDup)
    expect(result[0].title).toBe('第一')
    expect(result[0].titleEn).toBe('First')
    expect(result[0].templates![0].title).toBe('中1')
    expect(result[1].title).toBe('第二')
    expect(result[1].templates![0].title).toBe('中2')
  })
})
