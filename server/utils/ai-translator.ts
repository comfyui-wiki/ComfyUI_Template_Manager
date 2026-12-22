/**
 * AI Translation utility using DeepSeek API
 */

import i18nConfigImport from '~/config/i18n-config.json'
import {
  glossaryBlockFor,
  multiLangGlossaryBlockFor
} from '~/server/utils/glossary'

interface TranslationRequest {
  sourceText: string
  sourceLang: string
  targetLang: string
  systemPrompt?: string
  userPromptTemplate?: string
  /**
   * Text used to select glossary terms. Defaults to sourceText.
   * Prefer the original English content for batch/multi-lang prompts.
   */
  glossarySourceText?: string
  /** When translating into many languages in one call */
  glossaryTargetLangs?: string[]
  /** Skip glossary injection (e.g. tests) */
  skipGlossary?: boolean
  /**
   * Max completion tokens from the model. Batch / multi-lang JSON responses need thousands;
   * the old fixed 1000 caused truncated JSON → parse failures.
   */
  maxCompletionTokens?: number
}

interface TranslationResponse {
  success: boolean
  translation?: string
  error?: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

interface I18nConfig {
  aiTranslation: {
    systemPrompt: string
    singleTranslationTemplate: string
    batchTranslationTemplate: string
    batchSize: number
    maxConcurrent: number
    requestTimeout: number
    retryAttempts: number
  }
}

// Use directly imported config (works in both dev and production/Vercel)
function getI18nConfig(): I18nConfig {
  return i18nConfigImport as I18nConfig
}

// Language name mapping
const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  zh: 'Simplified Chinese (简体中文)',
  'zh-TW': 'Traditional Chinese (繁體中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  ru: 'Russian (Русский)',
  tr: 'Turkish (Türkçe)',
  ar: 'Arabic (العربية)',
  'pt-BR': 'Brazilian Portuguese (Português do Brasil)',
  fa: 'Persian (فارسی)',
  it: 'Italian (Italiano)',
  he: 'Hebrew (עברית)',
  de: 'German (Deutsch)'
}

export function getLanguageName(code: string): string {
  return LANGUAGE_NAMES[code] || code
}

/**
 * Translate text using DeepSeek API
 */
export async function translateText(request: TranslationRequest): Promise<TranslationResponse> {
  const config = useRuntimeConfig()
  const i18nCfg = getI18nConfig()

  const apiKey = config.deepseekApiKey
  const endpoint = config.deepseekApiEndpoint || 'https://api.deepseek.com/v1/chat/completions'
  const model = config.deepseekModel || 'deepseek-chat'

  if (!apiKey) {
    return {
      success: false,
      error: 'DeepSeek API key not configured. Please set DEEPSEEK_API_KEY environment variable.'
    }
  }

  // Build prompts from config
  const systemPrompt = request.systemPrompt || i18nCfg.aiTranslation.systemPrompt

  let userPrompt = request.userPromptTemplate || i18nCfg.aiTranslation.singleTranslationTemplate
  userPrompt = userPrompt
    .replace('{sourceLang}', getLanguageName(request.sourceLang))
    .replace('{targetLang}', getLanguageName(request.targetLang))
    .replace('{sourceText}', request.sourceText)

  // Inject preferred terminology when English keywords match the glossary
  if (!request.skipGlossary) {
    const scanText = request.glossarySourceText || request.sourceText
    let glossaryBlock = ''

    if (request.glossaryTargetLangs?.length) {
      glossaryBlock = multiLangGlossaryBlockFor(
        scanText,
        request.glossaryTargetLangs,
        getLanguageName
      )
    } else if (request.targetLang && request.targetLang !== 'en') {
      glossaryBlock = glossaryBlockFor(
        scanText,
        request.targetLang,
        getLanguageName(request.targetLang)
      )
    }

    if (glossaryBlock) {
      userPrompt = `${userPrompt}\n\n${glossaryBlock}`
      console.log('[AI Translator] Glossary terms injected for', request.glossaryTargetLangs?.join(',') || request.targetLang)
    }
  }

  const estimatedNeed = Math.ceil(request.sourceText.length / 3)
  const defaultMax =
    request.userPromptTemplate === '{sourceText}' && estimatedNeed > 3500 ? 8192 : 4096
  const maxTokens = Math.min(
    request.maxCompletionTokens ?? defaultMax,
    8192 // DeepSeek / typical chat limits; avoids runaway payloads
  )

  console.log('[AI Translator] Translating:', {
    from: request.sourceLang,
    to: request.targetLang,
    textLength: request.sourceText.length,
    model,
    maxTokens
  })

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3,  // Lower temperature for more consistent translations
        max_tokens: maxTokens
      })
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error('[AI Translator] API error:', response.status, errorData)
      return {
        success: false,
        error: `API request failed: ${response.status} ${response.statusText}`
      }
    }

    const data = await response.json()

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('[AI Translator] Invalid response structure:', data)
      return {
        success: false,
        error: 'Invalid response from API'
      }
    }

    const translation = data.choices[0].message.content.trim()

    console.log('[AI Translator] Translation successful:', {
      originalLength: request.sourceText.length,
      translatedLength: translation.length,
      usage: data.usage
    })

    return {
      success: true,
      translation,
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens
      } : undefined
    }
  } catch (error: any) {
    console.error('[AI Translator] Request failed:', error)
    return {
      success: false,
      error: error.message || 'Translation request failed'
    }
  }
}

/**
 * Translate text with retry logic
 */
export async function translateWithRetry(
  request: TranslationRequest,
  maxRetries?: number
): Promise<TranslationResponse> {
  const i18nCfg = getI18nConfig()
  const retries = maxRetries ?? i18nCfg.aiTranslation.retryAttempts
  let lastError: string = ''

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      console.log(`[AI Translator] Retry attempt ${attempt}/${retries}`)
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)))
    }

    const result = await translateText(request)

    if (result.success) {
      return result
    }

    lastError = result.error || 'Unknown error'
  }

  return {
    success: false,
    error: `Translation failed after ${retries + 1} attempts. Last error: ${lastError}`
  }
}
