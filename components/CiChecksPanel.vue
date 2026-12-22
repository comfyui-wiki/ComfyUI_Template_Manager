<template>
  <Card v-if="visible" data-testid="ci-checks-panel">
    <CardHeader class="pb-3">
      <div class="flex items-start justify-between gap-3">
        <button
          type="button"
          class="min-w-0 text-left"
          @click="collapsed = !collapsed"
        >
          <CardTitle class="text-base flex items-center gap-2">
            <span>CI checks</span>
            <span class="text-xs font-normal text-muted-foreground">{{ collapsed ? 'Show' : 'Hide' }}</span>
          </CardTitle>
          <p class="text-xs text-muted-foreground mt-1">
            {{ subtitle }}
          </p>
        </button>
        <Button
          size="sm"
          variant="outline"
          class="shrink-0"
          :disabled="scanning"
          @click="refresh"
        >
          {{ scanning ? 'Running…' : 'Refresh' }}
        </Button>
      </div>
    </CardHeader>
    <CardContent v-if="!collapsed" class="space-y-3">
      <p v-if="scanning && !templateBucket && repoFailing.length === 0" class="text-sm text-muted-foreground">
        Running repo CI checks…
      </p>

      <div v-if="templateErrors.length" class="space-y-2">
        <p class="text-xs font-semibold text-rose-700 dark:text-rose-300">Errors</p>
        <ul class="space-y-2">
          <li
            v-for="(issue, index) in templateErrors"
            :key="`err-${index}`"
            class="rounded-md border border-rose-500/40 bg-rose-500/10 p-2"
          >
            <p class="text-xs font-medium">{{ issue.checkTitle }}</p>
            <p class="text-xs text-muted-foreground mt-0.5">{{ issue.message }}</p>
          </li>
        </ul>
      </div>

      <div v-if="repoFailing.length" class="space-y-2">
        <p class="text-xs font-semibold text-rose-700 dark:text-rose-300">Repo-level failures</p>
        <ul class="space-y-2">
          <li
            v-for="check in repoFailing"
            :key="check.id"
            class="rounded-md border border-rose-500/40 bg-rose-500/10 p-2"
          >
            <p class="text-xs font-medium">{{ check.title }}</p>
            <p class="text-xs text-muted-foreground mt-0.5 whitespace-pre-wrap">{{ check.summary }}</p>
          </li>
        </ul>
      </div>

      <div v-if="templateHints.length" class="space-y-2">
        <p class="text-xs font-semibold text-muted-foreground">Hints</p>
        <ul class="space-y-2">
          <li
            v-for="(issue, index) in templateHints"
            :key="`hint-${index}`"
            class="rounded-md border bg-muted/40 p-2"
          >
            <p class="text-xs font-medium">{{ issue.checkTitle }}</p>
            <p class="text-xs text-muted-foreground mt-0.5">{{ issue.message }}</p>
          </li>
        </ul>
      </div>

      <p
        v-if="!scanning && templateErrors.length === 0 && templateHints.length === 0 && repoFailing.length === 0"
        class="text-sm text-emerald-700 dark:text-emerald-300"
      >
        No CI issues for this template.
      </p>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const props = defineProps<{
  templateName: string
  workflowContent?: string
}>()

const { isLocalMode } = useGitHubRepo()
const {
  isAvailable,
  isScanning: scanning,
  getTemplateCi,
  scanStats,
  scanCiChecks
} = useCiChecks()

const collapsed = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const visible = computed(() => isLocalMode.value && (scanning.value || isAvailable.value))

const templateBucket = computed(() => getTemplateCi(props.templateName))
const templateErrors = computed(() => templateBucket.value?.errors ?? [])
const templateHints = computed(() => templateBucket.value?.hints ?? [])
const repoFailing = computed(() =>
  (scanStats.value?.checks ?? []).filter(check =>
    (check.status === 'fail' || check.status === 'error')
    && check.issues.some(issue => !issue.template)
  )
)

const subtitle = computed(() => {
  if (scanning.value) return 'Running workflow_templates CI scripts…'
  if (templateErrors.value.length) {
    return `${templateErrors.value.length} error${templateErrors.value.length === 1 ? '' : 's'} for this template`
  }
  if (repoFailing.value.length) {
    return `${repoFailing.value.length} repo-level check${repoFailing.value.length === 1 ? '' : 's'} failing`
  }
  if (templateHints.value.length) {
    return `${templateHints.value.length} hint${templateHints.value.length === 1 ? '' : 's'} for this template`
  }
  return 'Matches the repo GitHub Actions validation scripts.'
})

const refresh = () => {
  void scanCiChecks(true)
}

onMounted(() => {
  if (isLocalMode.value) void scanCiChecks()
})

watch(
  () => props.workflowContent,
  (value, previous) => {
    if (!isLocalMode.value) return
    if (!value || value === previous) return
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      void scanCiChecks(true)
    }, 1000)
  }
)
</script>
