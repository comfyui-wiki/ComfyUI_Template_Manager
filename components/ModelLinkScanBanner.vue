<template>
  <div v-if="show" class="rounded-lg border px-4 py-3 text-sm" :class="bannerClass">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-1 min-w-0">
        <p class="font-semibold">
          {{ title }}
        </p>
        <p class="text-xs opacity-90">
          {{ subtitle }}
        </p>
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
            <span class="opacity-80"> · {{ item.issueCount }} issue{{ item.issueCount > 1 ? 's' : '' }}</span>
          </li>
        </ul>
        <p v-if="hiddenCount > 0" class="text-xs opacity-80">
          +{{ hiddenCount }} more
        </p>
        <div v-if="warningSummaries.length" class="mt-2 space-y-1 text-xs">
          <p class="font-semibold">
            Hints · no model note written ({{ warningCount }})
          </p>
          <ul class="space-y-1">
            <li v-for="item in visibleWarnings" :key="item.name">
              <button
                type="button"
                class="underline font-mono font-medium hover:opacity-80"
                :title="item.preview"
                @click="$emit('select-template', item.name)"
              >
                {{ item.name }}
              </button>
            </li>
          </ul>
          <p v-if="hiddenWarningCount > 0" class="opacity-80">
            +{{ hiddenWarningCount }} more
          </p>
        </div>
      </div>
      <div class="flex gap-2 shrink-0">
        <Button v-if="issueSummaries.length" size="sm" variant="outline" @click="$emit('filter-issues')">
          Show problem templates
        </Button>
        <Button v-if="warningSummaries.length" size="sm" variant="outline" @click="$emit('filter-warnings')">
          Show hint templates
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'

const props = withDefaults(defineProps<{
  scanning: boolean
  available: boolean
  error: string | null
  checkedWorkflows: number
  issueCount: number
  issueSummaries: Array<{ name: string, issueCount: number, preview: string }>
  warningCount?: number
  warningSummaries?: Array<{ name: string, issueCount: number, preview: string }>
}>(), {
  warningCount: 0,
  warningSummaries: () => []
})

defineEmits<{
  'filter-issues': []
  'filter-warnings': []
  'select-template': [name: string]
}>()

const show = computed(() => props.scanning || props.available || Boolean(props.error))

const bannerClass = computed(() => {
  if (props.scanning) {
    return 'border-muted bg-muted/40 text-foreground'
  }
  if (props.error) {
    return 'border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200'
  }
  if (props.issueCount > 0) {
    return 'border-rose-500/60 bg-rose-500/15 text-rose-950 dark:text-rose-100'
  }
  if (props.warningCount > 0) {
    return 'border-amber-500/60 bg-amber-500/10 text-amber-950 dark:text-amber-100'
  }
  return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
})

const title = computed(() => {
  if (props.scanning) return 'Checking model links, widget values and model notes…'
  if (props.error) return 'Model link scan failed'
  if (props.issueCount > 0) {
    return `${props.issueCount} template${props.issueCount > 1 ? 's' : ''} have model link, widget or note issues`
  }
  if (props.warningCount > 0) {
    return `${props.warningCount} template${props.warningCount > 1 ? 's' : ''} load models without a model note (hint)`
  }
  return 'Model links, widget values and model notes look good'
})

const subtitle = computed(() => {
  if (props.scanning) return 'Scanning every workflow JSON in the local templates folder.'
  if (props.error) return props.error
  if (props.issueCount > 0) {
    const hint = props.warningCount > 0 ? ` · ${props.warningCount} more load models without a model note (hint)` : ''
    return `Loader widgets, properties.models, widgets_values_named and note model lists do not agree. Click a name to jump to that template.${hint}`
  }
  if (props.warningCount > 0) {
    return 'These workflows embed model values but have no model note. Not an error — add a Model Links note when convenient.'
  }
  return `Checked ${props.checkedWorkflows} workflow file${props.checkedWorkflows === 1 ? '' : 's'}. Loader models, download URLs and notes are consistent.`
})

const visibleIssues = computed(() => props.issueSummaries.slice(0, 8))
const hiddenCount = computed(() => Math.max(0, props.issueSummaries.length - visibleIssues.value.length))
const visibleWarnings = computed(() => props.warningSummaries.slice(0, 8))
const hiddenWarningCount = computed(() => Math.max(0, props.warningSummaries.length - visibleWarnings.value.length))
</script>
