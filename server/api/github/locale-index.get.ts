/**
 * Fetch a translated templates index file (e.g. index.zh.json)
 * GET /api/github/locale-index
 * Query: { lang, owner, repo, branch, useApi, atRef }
 *
 * lang=en / unknown / missing file → { success, lang, categories: null, missing: true }
 * Never 500 for a missing translation file.
 */
import { getServerSession } from '#auth'
import i18nConfig from '~/config/i18n-config.json'
import {
  resolveCompareRef,
  getGitStatus,
  isLocalRepoMode,
  readJsonAtRef,
  readRepoJson,
  repoFileExists
} from '~/server/utils/local-repo'

function resolveIndexPath(lang: string): string | null {
  const code = String(lang || '').trim()
  if (!code || code === 'en') return null

  const locale = i18nConfig.supportedLocales.find((l) => l.code === code)
  if (!locale || locale.isDefault) return null

  const file = locale.indexFile || `index.${code}.json`
  return `templates/${file}`
}

function missingResponse(lang: string) {
  return {
    success: true as const,
    lang,
    categories: null,
    missing: true as const
  }
}

export default defineEventHandler(async (event) => {
  const { owner, repo, branch = 'main', useApi = 'false', atRef, lang: langRaw } = getQuery(event)
  const lang = String(langRaw || '').trim() || 'en'

  const indexPath = resolveIndexPath(lang)
  if (!indexPath) {
    return missingResponse(lang)
  }

  if (isLocalRepoMode()) {
    try {
      const compareRef = await resolveCompareRef()

      if (atRef === 'compare') {
        const data = await readJsonAtRef<any[]>(compareRef, indexPath)
        if (!data) {
          return missingResponse(lang)
        }
        const status = await getGitStatus()
        return {
          success: true,
          lang,
          categories: data,
          source: {
            owner: 'local',
            repo: 'workflow_templates',
            branch: status.branch,
            method: 'local' as const,
            atRef: compareRef
          }
        }
      }

      if (!(await repoFileExists(indexPath))) {
        return missingResponse(lang)
      }

      const data = await readRepoJson<any[]>(indexPath)
      if (!data) {
        return missingResponse(lang)
      }

      const status = await getGitStatus()
      return {
        success: true,
        lang,
        categories: data,
        source: {
          owner: 'local',
          repo: 'workflow_templates',
          branch: status.branch,
          method: 'local' as const,
          atRef: 'working-tree'
        }
      }
    } catch (error: any) {
      // Missing / unreadable translation file → soft miss, never 500
      console.warn('[locale-index API] Local read miss:', error?.message || error)
      return missingResponse(lang)
    }
  }

  if (!owner || !repo) {
    throw createError({
      statusCode: 400,
      message: 'Owner and repo are required'
    })
  }

  const session = await getServerSession(event)

  const headers: Record<string, string> = {
    'User-Agent': 'ComfyUI-Template-CMS',
    'Accept': 'application/vnd.github.v3+json'
  }

  if (session?.accessToken) {
    headers['Authorization'] = `Bearer ${session.accessToken}`
  }

  const forceApi = useApi === 'true'
  const isUpstreamRepo = owner === 'Comfy-Org' && repo === 'workflow_templates'
  const preferApi = forceApi || (!isUpstreamRepo && Boolean(session?.accessToken))

  const fetchViaApi = async () => {
    console.log(`[locale-index API] 🔄 Using GitHub API: ${owner}/${repo}/${branch}/${indexPath}`)
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${indexPath}?ref=${branch}`
    const response = await fetch(apiUrl, {
      headers: {
        ...headers,
        'If-None-Match': '' // cache-bust GitHub ETag
      }
    })

    if (response.status === 404) {
      return null
    }
    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`)
    }

    const apiData = await response.json()
    const content = Buffer.from(apiData.content, 'base64').toString('utf-8')
    const data = JSON.parse(content)
    console.log(`[locale-index API] ✅ Data fetched via API (SHA: ${apiData.sha?.substring(0, 7)})`)
    return { data, method: 'api' as const }
  }

  const fetchViaCdn = async () => {
    console.log(`[locale-index API] ⚡ Using raw CDN: ${owner}/${repo}/${branch}/${indexPath}`)
    const bust = Date.now()
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${indexPath}?t=${bust}`
    const response = await fetch(rawUrl, { headers })

    if (response.status === 404) {
      return null
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch locale index: ${response.status}`)
    }

    const data = await response.json()
    console.log('[locale-index API] ✅ Data fetched via CDN')
    return { data, method: 'cdn' as const }
  }

  try {
    let result: { data: any; method: 'api' | 'cdn' } | null

    if (preferApi) {
      result = await fetchViaApi()
    } else {
      try {
        result = await fetchViaCdn()
      } catch (cdnError) {
        if (session?.accessToken) {
          console.warn('[locale-index API] CDN failed, falling back to GitHub API:', cdnError)
          result = await fetchViaApi()
        } else {
          throw cdnError
        }
      }
    }

    if (!result) {
      return missingResponse(lang)
    }

    return {
      success: true,
      lang,
      categories: result.data,
      source: {
        owner,
        repo,
        branch,
        method: result.method
      }
    }
  } catch (error: any) {
    console.warn('[locale-index API] Fetch miss / error (soft):', error?.message || error)
    return missingResponse(lang)
  }
})
