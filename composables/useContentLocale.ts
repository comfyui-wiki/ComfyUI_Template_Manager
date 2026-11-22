import { ref } from 'vue'
import i18nConfig from '~/config/i18n-config.json'

export type ContentLocaleOption = {
  code: string
  name: string
  indexFile?: string
  isDefault?: boolean
}

function mapLocales(cfg: typeof i18nConfig): ContentLocaleOption[] {
  return (cfg.supportedLocales || []).map((loc) => ({
    code: loc.code,
    name: loc.name,
    indexFile: loc.indexFile,
    isDefault: Boolean(loc.isDefault)
  }))
}

const contentLocale = useLocalStorage('tmgr_contentLocale', 'en')

/** Keep a stale/hand-edited localStorage value from breaking the switcher. */
function normalizeLocale(code: unknown): string {
  const value = String(code ?? '').trim().replace(/^"|"$/g, '')
  return i18nConfig.supportedLocales.some((l) => l.code === value) ? value : 'en'
}

const normalizedLocale = computed({
  get: () => normalizeLocale(contentLocale.value),
  set: (value: string) => {
    contentLocale.value = normalizeLocale(value)
  }
})

const availableLocales = ref<ContentLocaleOption[]>(mapLocales(i18nConfig))
const translatedCategories = ref<any[] | null>(null)
const translationsLoading = ref(false)
const translationsError = ref<string | null>(null)
let localesHydrated = false
let loadSeq = 0

async function hydrateAvailableLocales() {
  if (localesHydrated) return
  localesHydrated = true
  try {
    const remote = await $fetch<typeof i18nConfig>('/api/config/i18n-config.json')
    if (remote?.supportedLocales?.length) {
      availableLocales.value = mapLocales(remote)
    }
  } catch (error) {
    console.warn('[useContentLocale] Failed to load i18n-config (using bundled):', error)
  }
}

export function useContentLocale() {
  void hydrateAvailableLocales()

  const resetTranslations = () => {
    translatedCategories.value = null
    translationsError.value = null
    translationsLoading.value = false
  }

  const loadTranslations = async (
    repoOwner: string,
    repoName: string,
    branch: string,
    atRef: 'working-tree' | 'compare' = 'working-tree'
  ) => {
    const lang = normalizedLocale.value

    if (lang === 'en') {
      resetTranslations()
      return
    }

    const seq = ++loadSeq
    translationsLoading.value = true
    translationsError.value = null

    try {
      const response = await $fetch<{
        success: boolean
        lang: string
        categories: any[] | null
        missing?: boolean
      }>('/api/github/locale-index', {
        query: {
          lang,
          owner: repoOwner,
          repo: repoName,
          branch,
          atRef
        }
      })

      if (seq !== loadSeq) return

      if (!response?.success || response.missing || !response.categories) {
        translatedCategories.value = null
        if (response?.missing) {
          translationsError.value = `No translation file for "${lang}"`
        }
        return
      }

      translatedCategories.value = response.categories
    } catch (error: any) {
      if (seq !== loadSeq) return
      console.error('[useContentLocale] Failed to load translations:', error)
      translatedCategories.value = null
      translationsError.value = error?.message || 'Failed to load translations'
    } finally {
      if (seq === loadSeq) {
        translationsLoading.value = false
      }
    }
  }

  return {
    contentLocale: normalizedLocale,
    availableLocales,
    translatedCategories,
    translationsLoading,
    translationsError,
    loadTranslations,
    resetTranslations
  }
}
