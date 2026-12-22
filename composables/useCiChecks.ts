import { ref, computed, watch } from 'vue'
import type { CiChecksResult, CiIssue, CiTemplateBucket } from '~/server/utils/ci-checks'

const scanResult = ref<CiChecksResult | null>(null)
const isScanning = ref(false)
const hasAttemptedScan = ref(false)
const scanError = ref<string | null>(null)
let autoScanWatcherStarted = false
let pendingRescan: false | 'normal' | 'force' = false

function startAutoScanWatcher(scanCiChecks: (force?: boolean) => Promise<void>) {
  if (!import.meta.client || autoScanWatcherStarted) return
  autoScanWatcherStarted = true

  const { modeInfo, loadMode } = useRepoMode()

  watch(
    () => modeInfo.value.loaded && modeInfo.value.localRepoMode,
    (isLocal) => {
      if (isLocal) void scanCiChecks()
    }
  )

  void loadMode()
}

export const useCiChecks = () => {
  const { modeInfo, loadMode } = useRepoMode()

  const isAvailable = computed(() => scanResult.value?.available === true)
  const templateResults = computed(() => scanResult.value?.templates ?? {})

  const getTemplateCi = (templateName: string): CiTemplateBucket | null => {
    if (!isAvailable.value) return null
    return templateResults.value[templateName] ?? null
  }

  const scanStats = computed(() => {
    if (!isAvailable.value || !scanResult.value) return null
    const failingChecks = scanResult.value.checks.filter(check =>
      check.status === 'fail' || check.status === 'error'
    )
    return {
      errorCount: scanResult.value.errorCount,
      hintCount: scanResult.value.hintCount,
      errorTemplates: scanResult.value.errorTemplates,
      hintTemplates: scanResult.value.hintTemplates,
      failingChecks,
      checks: scanResult.value.checks,
      python: scanResult.value.python
    }
  })

  const issueSummaries = computed(() => {
    if (!isAvailable.value || !scanResult.value) return []
    return Object.entries(scanResult.value.templates)
      .filter(([, bucket]) => bucket.errors.length > 0)
      .map(([name, bucket]) => ({
        name,
        issueCount: bucket.errors.length,
        preview: bucket.errors[0]?.message ?? ''
      }))
  })

  const hintSummaries = computed(() => {
    if (!isAvailable.value || !scanResult.value) return []
    return Object.entries(scanResult.value.templates)
      .filter(([, bucket]) => bucket.errors.length === 0 && bucket.hints.length > 0)
      .map(([name, bucket]) => ({
        name,
        issueCount: bucket.hints.length,
        preview: bucket.hints[0]?.message ?? ''
      }))
  })

  const repoIssues = computed((): CiIssue[] => {
    if (!isAvailable.value || !scanResult.value) return []
    return scanResult.value.checks.flatMap(check =>
      check.issues.filter(issue => !issue.template)
    )
  })

  const scanCiChecks = async (force = false) => {
    if (!import.meta.client) return

    if (isScanning.value) {
      pendingRescan = force ? 'force' : (pendingRescan || 'normal')
      return
    }

    isScanning.value = true
    scanError.value = null
    try {
      const mode = await loadMode()
      if (!mode.localRepoMode) {
        hasAttemptedScan.value = true
        scanResult.value = {
          available: false,
          reason: 'Repo CI checks are only available in local repo mode.',
          checkedAt: Date.now(),
          checks: [],
          templates: {},
          errorCount: 0,
          hintCount: 0,
          errorTemplates: 0,
          hintTemplates: 0
        }
        return
      }

      scanResult.value = await $fetch<CiChecksResult>('/api/local/ci-checks', {
        query: force ? { refresh: 1 } : undefined
      })
      if (!scanResult.value.available) {
        scanError.value = scanResult.value.reason || 'Repo CI checks are unavailable.'
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.warn('[useCiChecks] scan failed:', error)
      scanResult.value = {
        available: false,
        reason: message,
        checkedAt: Date.now(),
        checks: [],
        templates: {},
        errorCount: 0,
        hintCount: 0,
        errorTemplates: 0,
        hintTemplates: 0
      }
      scanError.value = message
    } finally {
      hasAttemptedScan.value = true
      isScanning.value = false
      if (pendingRescan) {
        const nextForce = pendingRescan === 'force'
        pendingRescan = false
        void scanCiChecks(nextForce)
      }
    }
  }

  const resetScan = () => {
    scanResult.value = null
    hasAttemptedScan.value = false
    scanError.value = null
    pendingRescan = false
  }

  const showCiFilter = computed(() =>
    modeInfo.value.localRepoMode && isAvailable.value
  )

  startAutoScanWatcher(scanCiChecks)

  return {
    scanResult,
    isScanning,
    isAvailable,
    scanError,
    showCiFilter,
    scanStats,
    issueSummaries,
    hintSummaries,
    repoIssues,
    templateResults,
    getTemplateCi,
    scanCiChecks,
    resetScan
  }
}
