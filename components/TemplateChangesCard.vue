<template>
  <Card v-if="visible" data-testid="template-changes-card">
    <CardHeader>
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0 space-y-1">
          <CardTitle class="text-base">Changes vs main</CardTitle>
          <p class="text-xs text-muted-foreground font-mono break-all">
            compared to {{ compareRef }}
          </p>
        </div>
        <span
          class="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium shrink-0"
          :class="statusPillClass"
          data-testid="template-changes-status"
        >
          {{ statusLabel }}
        </span>
      </div>
      <div v-if="summaryChips.length" class="flex flex-wrap gap-1.5 pt-2">
        <span
          v-for="chip in summaryChips"
          :key="chip"
          class="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] text-muted-foreground bg-muted/40"
        >
          {{ chip }}
        </span>
      </div>
    </CardHeader>

    <CardContent class="space-y-3">
      <div
        v-if="overview && (status === 'new' || status === 'deleted')"
        class="rounded-md border p-3 text-sm space-y-1"
      >
        <p>
          {{ status === 'new' ? 'New workflow file' : 'Deleted workflow file' }}
          with {{ overview.nodeCount }} node{{ overview.nodeCount === 1 ? '' : 's' }}.
        </p>
        <p v-if="overview.noteTitles.length" class="text-xs text-muted-foreground break-words">
          Notes: {{ overview.noteTitles.join(', ') }}
        </p>
      </div>

      <div
        v-for="(change, index) in changes"
        :key="changeKey(change, index)"
        class="rounded-md border p-3 space-y-2"
        data-testid="change-item"
        :data-change-kind="change.kind"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium"
            :class="kindBadgeClass(change.kind)"
          >
            {{ kindLabel(change) }}
          </span>
          <span
            v-if="change.kind === 'note' && change.action !== 'modified'"
            class="text-[11px] text-muted-foreground"
          >
            {{ change.action === 'added' ? 'added' : 'deleted' }}
          </span>
        </div>

        <p
          v-if="locationLine(change)"
          class="text-xs text-muted-foreground break-words whitespace-normal"
        >
          {{ locationLine(change) }}
        </p>

        <!-- Note line diff -->
        <div v-if="change.kind === 'note'" class="space-y-1.5">
          <p class="text-[11px] text-muted-foreground">
            {{ change.removedLines }} removed · {{ change.addedLines }} added
          </p>
          <div
            class="max-h-80 overflow-auto rounded-md border bg-muted/30 p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words"
            data-testid="note-line-diff"
          >
            <div
              v-for="(line, lineIndex) in change.lines"
              :key="lineIndex"
              :class="lineClass(line.type)"
            >{{ linePrefix(line.type) }}{{ line.text }}</div>
          </div>
        </div>

        <!-- Widget old/new -->
        <div v-else-if="change.kind === 'widget'" class="space-y-1.5">
          <p class="text-[11px] font-mono text-muted-foreground break-all">
            {{ change.labels.join(' · ') }}
          </p>
          <div class="max-h-80 overflow-auto rounded-md border bg-muted/30 p-2 font-mono text-[11px] leading-relaxed space-y-1">
            <div
              v-for="(row, rowIndex) in widgetRows(change)"
              :key="rowIndex"
              :class="row.type === 'removed'
                ? 'text-red-700 dark:text-red-300 whitespace-pre-wrap break-words'
                : 'text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap break-words'"
            >{{ row.prefix }}{{ row.text }}</div>
          </div>
        </div>

        <!-- Model list -->
        <div v-else-if="change.kind === 'models'" class="space-y-2 text-xs">
          <div v-for="(entry, i) in change.removed" :key="`rm-${i}`" class="text-red-700 dark:text-red-300 break-words">
            − Removed: {{ formatModel(entry) }}
          </div>
          <div v-for="(entry, i) in change.added" :key="`ad-${i}`" class="text-emerald-700 dark:text-emerald-300 break-words">
            + Added: {{ formatModel(entry) }}
          </div>
          <div v-for="(pair, i) in change.renamed" :key="`rn-${i}`" class="break-words space-y-0.5">
            <div class="text-muted-foreground">Renamed</div>
            <div class="text-red-700 dark:text-red-300">− {{ formatModel(pair.old) }}</div>
            <div class="text-emerald-700 dark:text-emerald-300">+ {{ formatModel(pair.new) }}</div>
          </div>
          <div v-for="(pair, i) in change.urlChanged" :key="`url-${i}`" class="break-words space-y-0.5">
            <div class="text-muted-foreground">URL changed ({{ pair.old.name || pair.new.name }})</div>
            <div class="text-red-700 dark:text-red-300 whitespace-pre-wrap">− {{ pair.old.url }}</div>
            <div class="text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">+ {{ pair.new.url }}</div>
          </div>
        </div>

        <!-- Node added/removed -->
        <p
          v-else-if="change.kind === 'node_added' || change.kind === 'node_removed'"
          class="text-sm break-words"
        >
          {{ change.nodeType }}{{ change.title ? ` “${change.title}”` : '' }}
          <span class="text-muted-foreground font-mono text-xs">(id {{ change.nodeId }})</span>
        </p>

        <!-- Other -->
        <p v-else-if="change.kind === 'other'" class="text-sm break-words whitespace-pre-wrap">
          {{ change.summary }}
        </p>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import type {
  DiffStatus,
  DiffSummary,
  LineDiffType,
  ModelEntryInfo,
  TemplateChange
} from '~/lib/template-workflow-diff'

interface Props {
  open?: boolean
  templateName?: string | null
}

const props = defineProps<Props>()

const loading = ref(false)
const compareRef = ref('')
const status = ref<DiffStatus | null>(null)
const summary = ref<DiffSummary | null>(null)
const changes = ref<TemplateChange[]>([])
const overview = ref<{ nodeCount: number; noteTitles: string[] } | null>(null)
const fetchFailed = ref(false)

const visible = computed(() => {
  if (fetchFailed.value || !status.value) return false
  return status.value === 'modified' || status.value === 'new' || status.value === 'deleted'
})

const statusLabel = computed(() => {
  switch (status.value) {
    case 'new':
      return 'New file'
    case 'deleted':
      return 'Deleted'
    case 'modified':
      return 'Modified'
    default:
      return ''
  }
})

const statusPillClass = computed(() => {
  switch (status.value) {
    case 'new':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/55 dark:text-emerald-200'
    case 'deleted':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/55 dark:text-rose-200'
    case 'modified':
      return 'bg-amber-100 text-amber-900 dark:bg-amber-950/55 dark:text-amber-200'
    default:
      return 'bg-muted text-muted-foreground'
  }
})

const summaryChips = computed(() => {
  const s = summary.value
  if (!s) return [] as string[]
  const chips: string[] = []
  if (s.noteChanges) chips.push(`${s.noteChanges} note change${s.noteChanges === 1 ? '' : 's'}`)
  if (s.widgetChanges) chips.push(`${s.widgetChanges} widget change${s.widgetChanges === 1 ? '' : 's'}`)
  if (s.modelChanges) chips.push(`${s.modelChanges} model list change${s.modelChanges === 1 ? '' : 's'}`)
  if (s.nodeAdded) chips.push(`${s.nodeAdded} node${s.nodeAdded === 1 ? '' : 's'} added`)
  if (s.nodeRemoved) chips.push(`${s.nodeRemoved} node${s.nodeRemoved === 1 ? '' : 's'} removed`)
  if (s.otherChanges) chips.push(`${s.otherChanges} other change${s.otherChanges === 1 ? '' : 's'}`)
  return chips
})

function reset() {
  status.value = null
  summary.value = null
  changes.value = []
  overview.value = null
  compareRef.value = ''
  fetchFailed.value = false
}

async function loadDiff() {
  const name = props.templateName?.trim()
  if (!props.open || !name) {
    reset()
    return
  }

  loading.value = true
  fetchFailed.value = false

  try {
    const data = await $fetch<{
      success: boolean
      compareRef?: string
      status?: DiffStatus
      summary?: DiffSummary
      changes?: TemplateChange[]
      overview?: { nodeCount: number; noteTitles: string[] }
      error?: string
    }>('/api/local/template-diff', {
      query: { name }
    })

    if (!data?.success || !data.status) {
      reset()
      fetchFailed.value = true
      return
    }

    if (data.status === 'unchanged') {
      reset()
      return
    }

    compareRef.value = data.compareRef || ''
    status.value = data.status
    summary.value = data.summary || null
    changes.value = Array.isArray(data.changes) ? data.changes : []
    overview.value = data.overview || null
  } catch {
    // GitHub mode (404) or network failure: hide silently
    reset()
    fetchFailed.value = true
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.templateName] as const,
  () => {
    void loadDiff()
  },
  { immediate: true }
)

function kindLabel(change: TemplateChange): string {
  switch (change.kind) {
    case 'note':
      return 'Model note'
    case 'widget':
      return 'Widget value'
    case 'models':
      return 'Model list'
    case 'node_added':
      return 'Node added'
    case 'node_removed':
      return 'Node removed'
    case 'other':
      return 'Other'
  }
}

function kindBadgeClass(kind: TemplateChange['kind']): string {
  switch (kind) {
    case 'note':
      return 'bg-sky-100 text-sky-900 dark:bg-sky-950/55 dark:text-sky-200'
    case 'widget':
      return 'bg-violet-100 text-violet-900 dark:bg-violet-950/55 dark:text-violet-200'
    case 'models':
      return 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/55 dark:text-indigo-200'
    case 'node_added':
      return 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/55 dark:text-emerald-200'
    case 'node_removed':
      return 'bg-rose-100 text-rose-900 dark:bg-rose-950/55 dark:text-rose-200'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

function locationLine(change: TemplateChange): string {
  if (change.kind === 'other' && !change.scope) return ''
  const scope = 'scope' in change && change.scope ? change.scope.label : ''
  const parts: string[] = []
  if (scope) parts.push(scope)
  if ('nodeId' in change && change.nodeId != null) parts.push(`Node ${change.nodeId}`)
  if ('nodeType' in change && change.nodeType) parts.push(change.nodeType)

  let title: string | null | undefined
  if (change.kind === 'note') {
    title = change.newTitle || change.oldTitle
  } else if ('title' in change) {
    title = change.title
  }
  if (title) parts.push(title)

  return parts.join(' · ')
}

function linePrefix(type: LineDiffType): string {
  if (type === 'added') return '+ '
  if (type === 'removed') return '- '
  return '  '
}

function lineClass(type: LineDiffType): string {
  switch (type) {
    case 'added':
      return 'text-emerald-700 dark:text-emerald-300'
    case 'removed':
      return 'text-red-700 dark:text-red-300'
    case 'collapse':
      return 'text-muted-foreground italic'
    default:
      return 'text-muted-foreground'
  }
}

function formatModel(entry: ModelEntryInfo): string {
  const bits = [entry.name, entry.url].filter(Boolean)
  if (entry.directory) bits.push(`(${entry.directory})`)
  return bits.join(' — ')
}

function widgetRows(change: Extract<TemplateChange, { kind: 'widget' }>): Array<{ type: 'removed' | 'added'; prefix: string; text: string }> {
  const oldLines = String(change.oldDisplay ?? '').split('\n')
  const newLines = String(change.newDisplay ?? '').split('\n')
  const rows: Array<{ type: 'removed' | 'added'; prefix: string; text: string }> = []
  for (const line of oldLines) rows.push({ type: 'removed', prefix: '- ', text: line })
  for (const line of newLines) rows.push({ type: 'added', prefix: '+ ', text: line })
  return rows
}

function changeKey(change: TemplateChange, index: number): string {
  const id = 'nodeId' in change ? String(change.nodeId) : 'x'
  return `${change.kind}-${id}-${index}`
}
</script>
