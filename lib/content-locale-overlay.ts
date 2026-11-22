/**
 * Overlay translated category/template display fields onto the English index.
 * Technical fields always come from the English categories; only title /
 * description / tags (and category title) are replaced when the translation
 * provides a non-empty value.
 */

export type ContentCategory = {
  moduleName?: string
  title?: string
  titleEn?: string
  templates?: ContentTemplate[]
  [key: string]: unknown
}

export type ContentTemplate = {
  name?: string
  title?: string
  description?: string
  tags?: string[]
  [key: string]: unknown
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonEmptyStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(v => typeof v === 'string')
}

function buildModuleNameIndex(categories: ContentCategory[]): Map<string, number> | null {
  const counts = new Map<string, number>()
  for (const cat of categories) {
    const key = cat.moduleName
    if (!key) continue
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  // Only usable when every present moduleName is unique
  for (const count of counts.values()) {
    if (count > 1) return null
  }
  if (counts.size === 0) return null

  const index = new Map<string, number>()
  categories.forEach((cat, i) => {
    if (cat.moduleName && counts.get(cat.moduleName) === 1) {
      index.set(cat.moduleName, i)
    }
  })
  return index
}

function findTranslatedCategory(
  english: ContentCategory,
  englishIndex: number,
  translated: ContentCategory[],
  moduleIndex: Map<string, number> | null
): ContentCategory | undefined {
  if (moduleIndex && english.moduleName && moduleIndex.has(english.moduleName)) {
    return translated[moduleIndex.get(english.moduleName)!]
  }
  return translated[englishIndex]
}

function overlayTemplate(english: ContentTemplate, translated: ContentTemplate | undefined): ContentTemplate {
  if (!translated) {
    return { ...english }
  }

  const next: ContentTemplate = { ...english }

  if (isNonEmptyString(translated.title)) {
    next.title = translated.title
  }
  if (isNonEmptyString(translated.description)) {
    next.description = translated.description
  }
  if (isNonEmptyStringArray(translated.tags)) {
    next.tags = [...translated.tags]
  }

  return next
}

/**
 * Returns a NEW categories array with translated display fields overlaid.
 * Never mutates inputs. When translatedCategories is null/undefined, returns
 * the English array unchanged (same reference is fine — callers treat it as read-only).
 */
export function applyContentLocale(
  englishCategories: ContentCategory[] | null | undefined,
  translatedCategories: ContentCategory[] | null | undefined
): ContentCategory[] {
  if (!englishCategories) return []
  if (!translatedCategories) return englishCategories

  const moduleIndex = buildModuleNameIndex(translatedCategories)

  return englishCategories.map((englishCat, catIndex) => {
    const translatedCat = findTranslatedCategory(
      englishCat,
      catIndex,
      translatedCategories,
      moduleIndex
    )

    const translatedByName = new Map<string, ContentTemplate>()
    translatedCat?.templates?.forEach((t) => {
      if (t?.name) translatedByName.set(t.name, t)
    })

    const templates = (englishCat.templates || []).map((englishTpl) => {
      const translatedTpl = englishTpl.name ? translatedByName.get(englishTpl.name) : undefined
      return overlayTemplate(englishTpl, translatedTpl)
    })

    const next: ContentCategory = {
      ...englishCat,
      titleEn: typeof englishCat.title === 'string' ? englishCat.title : englishCat.titleEn,
      templates
    }

    if (translatedCat && isNonEmptyString(translatedCat.title)) {
      next.title = translatedCat.title
    }

    return next
  })
}
