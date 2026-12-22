<template>
  <div
    v-if="show"
    class="rounded-lg border px-4 py-3 text-sm"
    :class="bannerClass"
    data-testid="ci-checks-banner"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-1 min-w-0">
        <p class="font-semibold">
          {{ title }}
        </p>
        <p class="text-xs opacity-90">
          {{ subtitle }}
        </p>

        <div v-if="checks.length" class="mt-2 flex flex-wrap gap-1.5">
          <span
            v-for="check in checks"
            :key="check.id"
            class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium"
            :class="chipClass(check.status)"
            :title="check.summary"
          >
            <span>{{ chipMark(check.status) }}</span>
            <span>{{ check.title }}</span>
            <span v-if="issueCount(check)" class="opacity-80">({{ issueCount(check) }})</span>
          </span>
        </div>

        <ul v-if="issueSummaries.length" class="mt-2 space-y-1 text-xs">
          <li v-for="item in visibleIssues" :key="item.name">
            <button
              type="button"
              class="underline font-mono font-medium hover:opacity-80"
              :title="item.preview"
              @click="$emit('select-template', item.name)"
            >
              {{ item.name }}
            </button>
            <span class="opacity-80"> · {{ item.issueCount }} error{{ item.issueCount > 1 ? 's' : '' }}</span>
          </li>
        </ul>
        <p v-if="hiddenCount > 0" class="text-xs opacity-80">
          +{{ hiddenCount }} more
        </p>
        <p v-if="hintSummaries.length" class="mt-2 text-xs font-semibold">
          Hints · non-blocking ({{ hintCount }})
        </p>
      </div>
      <div class="flex gap-2 shrink-0">
        <Button
          size="sm"
          variant="outline"
          :disabled="scanning"
          @click="$emit('refresh')"
        >
          {{ scanning ? 'Running…' : 'Run again' }}
        </Button>
        <Button v-if="issueSummaries.length" size="sm" variant="outline" @click="$emit('filter-errors')">
          Show error templates
        </Button>
        <Button v-if="hintSummaries.length" size="sm" variant="outline" @click="$emit('filter-hints')">
          Show hint templates
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import type { CiCheckRun } from '~/server/utils/ci-checks'

const props = withDefaults(defineProps<{
  scanning: boolean
  available: boolean
  error: string | null
  errorCount: number
  hintCount?: number
  checks?: CiCheckRun[]
  issueSummaries: Array<{ name: string, issueCount: number, preview: string }>
  hintSummaries?: Array<{ name: string, issueCount: number, preview: string }>
}>(), {
  hintCount: 0,
  checks: () => [],
  hintSummaries: () => []
})

defineEmits<{
  refresh: []
  'filter-errors': []
  'filter-hints': []
  'select-template': [name: string]
}>()

const show = computed(() => props.scanning || props.available)

const bannerClass = computed(() => {
  if (props.scanning) {
    return 'border-muted bg-muted/40 text-foreground'
  }
  if (props.errorCount > 0) {
    return 'border-rose-500/60 bg-rose-500/15 text-rose-950 dark:text-rose-100'
  }
  if ((props.hintCount ?? 0) > 0 || props.checks.some(check => check.status === 'warn')) {
    return 'border-amber-500/60 bg-amber-500/10 text-amber-950 dark:text-amber-100'
  }
  return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
})

const title = computed(() => {
  if (props.scanning) return 'Running repo CI validation checks…'
  if (props.errorCount > 0) {
    return `${props.errorCount} CI error${props.errorCount > 1 ? 's' : ''} across ${props.issueSummaries.length} template${props.issueSummaries.length === 1 ? '' : 's'}`
  }
  if ((props.hintCount ?? 0) > 0) {
    return `Repo CI checks passed with ${props.hintCount} hint${props.hintCount === 1 ? '' : 's'}`
  }
  return 'Repo CI checks passed'
})

const subtitle = computed(() => {
  if (props.scanning) return 'Running the workflow_templates validation scripts against the local clone.'
  if (props.errorCount > 0) {
    return 'These checks match GitHub Actions. Click a name to jump to that template, or fix the repo-level failures listed in the chips.'
  }
  if ((props.hintCount ?? 0) > 0) {
    return 'No blocking errors. Hints are non-blocking (including pre-existing note issues).'
  }
  return `Checked ${props.checks.length} repo script${props.checks.length === 1 ? '' : 's'}.`
})

const chipClass = (status: CiCheckRun['status']) => {
  if (status === 'pass') return 'border-emerald-500/40 bg-emerald-500/10'
  if (status === 'warn') return 'border-amber-500/50 bg-amber-500/10'
  if (status === 'skipped') return 'border-border bg-muted/40'
  return 'border-rose-500/50 bg-rose-500/10'
}

const chipMark = (status: CiCheckRun['status']) => {
  if (status === 'pass') return '✓'
  if (status === 'warn') return '!'
  if (status === 'skipped') return '–'
  return '✗'
}

const issueCount = (check: CiCheckRun) => check.issues.length

const visibleIssues = computed(() => props.issueSummaries.slice(0, 8))
const hiddenCount = computed(() => Math.max(0, props.issueSummaries.length - visibleIssues.value.length))
</script>
