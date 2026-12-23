<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
      <DialogHeader>
        <DialogTitle>{{ template?.title || template?.name }}</DialogTitle>
        <DialogDescription>
          Template Details and Downloads
        </DialogDescription>
      </DialogHeader>

      <div class="flex-1 overflow-y-auto">
        <!-- Loading State -->
        <div v-if="loading" class="flex items-center justify-center py-12">
          <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>

        <!-- Content -->
        <div v-else class="space-y-6">
          <!-- Structured diff vs compare ref (local repo mode) -->
          <TemplateChangesCard
            :open="isOpen"
            :template-name="template?.name"
          />

          <!-- Download Workflow JSON -->
          <Card>
            <CardHeader>
              <CardTitle class="text-base">Workflow File</CardTitle>
            </CardHeader>
            <CardContent class="space-y-3">
              <div class="flex items-center justify-between p-3 dm-muted-row">
                <div class="flex items-center gap-3">
                  <svg class="w-8 h-8 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <div>
                    <p class="font-medium">{{ template?.name }}.json</p>
                    <p class="text-xs text-muted-foreground">ComfyUI Workflow</p>
                  </div>
                </div>
                <Button @click="downloadWorkflow" size="sm" class="gap-2">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>

          <!-- Model link / note scan results -->
          <Card v-if="scanIssues && scanIssues.length">
            <CardHeader>
              <CardTitle class="text-base">Model Link &amp; Note Scan</CardTitle>
              <p class="text-xs text-muted-foreground mt-1">
                {{ scanStatus === 'warning' ? 'Hint — the workflow loads models but has no model note.' : 'Issues between loader model values, download URLs and the model note.' }}
              </p>
            </CardHeader>
            <CardContent>
              <ul class="space-y-3">
                <li
                  v-for="(item, index) in scanIssuePresentations"
                  :key="index"
                  class="rounded-md border p-3 space-y-1.5"
                >
                  <div class="flex items-start gap-2">
                    <span
                      class="mt-1.5 w-2 h-2 rounded-full shrink-0"
                      :class="item.severity === 'warning' ? 'bg-amber-500' : 'bg-rose-500'"
                    />
                    <div class="min-w-0 flex-1 space-y-1">
                      <p class="text-sm font-medium">
                        {{ item.title }}
                      </p>
                      <p v-if="item.location" class="text-xs text-muted-foreground font-mono">
                        {{ item.location }}
                      </p>
                      <p v-if="item.description" class="text-xs text-muted-foreground">
                        {{ item.description }}
                      </p>
                      <div v-for="(detail, detailIndex) in item.details" :key="detailIndex" class="pt-1">
                        <p class="text-[11px] uppercase tracking-wide text-muted-foreground">
                          {{ detail.label }}
                        </p>
                        <div class="mt-1 flex flex-wrap gap-1">
                          <code
                            v-for="value in detail.values"
                            :key="value"
                            class="px-1.5 py-0.5 rounded bg-muted font-mono text-[11px] break-all"
                          >{{ value }}</code>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              </ul>
            </CardContent>
          </Card>

          <!-- Repo CI checks for this template -->
          <Card v-if="ciErrors.length || ciHints.length">
            <CardHeader>
              <CardTitle class="text-base">CI checks</CardTitle>
              <p class="text-xs text-muted-foreground mt-1">
                Issues reported by the workflow_templates GitHub Actions validation scripts.
              </p>
            </CardHeader>
            <CardContent class="space-y-3">
              <ul v-if="ciErrors.length" class="space-y-2">
                <li
                  v-for="(issue, index) in ciErrors"
                  :key="`ci-error-${index}`"
                  class="rounded-md border border-rose-500/40 p-3"
                >
                  <p class="text-sm font-medium">{{ issue.checkTitle }}</p>
                  <p class="text-xs text-muted-foreground mt-1">{{ issue.message }}</p>
                </li>
              </ul>
              <div v-if="ciHints.length">
                <p class="text-xs font-semibold text-muted-foreground mb-2">Hints</p>
                <ul class="space-y-2">
                  <li
                    v-for="(issue, index) in ciHints"
                    :key="`ci-hint-${index}`"
                    class="rounded-md border p-3"
                  >
                    <p class="text-sm font-medium">{{ issue.checkTitle }}</p>
                    <p class="text-xs text-muted-foreground mt-1">{{ issue.message }}</p>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <!-- Model links for the Add models importer -->
          <Card>
            <CardHeader>
              <div class="flex items-start justify-between gap-3">
                <div>
                  <CardTitle class="text-base">Model Links</CardTitle>
                  <p class="text-xs text-muted-foreground mt-1">
                    JSON list with model_name, url, and directory. Paste or upload it in Add models.
                  </p>
                </div>
                <div class="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" :disabled="!modelLinks.length" @click="copyModelLinks">
                    {{ modelLinksCopied ? 'Copied' : 'Copy JSON' }}
                  </Button>
                  <Button size="sm" variant="outline" :disabled="!modelLinks.length" @click="downloadModelLinks">
                    Download JSON
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p v-if="modelLinksStatus === 'loading'" class="text-sm text-muted-foreground">Reading model links...</p>
              <p v-else-if="modelLinks.length === 0" class="text-sm text-muted-foreground">No download links found in this workflow.</p>
              <div v-else class="space-y-2">
                <p class="text-xs text-muted-foreground">
                  {{ modelLinks.length }} model{{ modelLinks.length === 1 ? '' : 's' }}
                  <span v-if="modelLinks.length > 100">. The import form accepts 100 at a time.</span>
                </p>
                <pre class="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs font-mono whitespace-pre-wrap">{{ modelLinksJson }}</pre>
              </div>
            </CardContent>
          </Card>

          <!-- Input Files -->
          <Card v-if="inputFiles.length > 0">
            <CardHeader>
              <CardTitle class="text-base">Input Files</CardTitle>
              <p class="text-xs text-muted-foreground mt-1">Files required by this workflow</p>
            </CardHeader>
            <CardContent>
              <div class="space-y-3">
                <div
                  v-for="file in inputFiles"
                  :key="file.filename"
                  class="flex items-center justify-between p-3 dm-muted-row gap-3"
                >
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    <!-- Image preview or icon -->
                    <div class="w-16 h-16 rounded bg-muted flex items-center justify-center flex-shrink-0 overflow-hidden">
                      <img
                        v-if="isImageFile(file.filename)"
                        :src="file.url"
                        :alt="file.filename"
                        class="w-full h-full object-cover"
                      />
                      <svg v-else class="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="font-medium text-sm truncate">{{ file.filename }}</p>
                      <div class="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span>{{ file.nodeType }}</span>
                        <span>•</span>
                        <span>{{ formatFileSize(file.size) }}</span>
                      </div>
                    </div>
                  </div>
                  <Button @click="downloadInputFile(file)" size="sm" variant="outline" class="gap-2 flex-shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- Output Files -->
          <Card v-if="outputFiles.length > 0">
            <CardHeader>
              <CardTitle class="text-base">Output Files</CardTitle>
              <p class="text-xs text-muted-foreground mt-1">Files produced by this workflow</p>
            </CardHeader>
            <CardContent>
              <div class="space-y-3">
                <div
                  v-for="file in outputFiles"
                  :key="file.nodeId"
                  class="flex items-center justify-between p-3 dm-muted-row gap-3"
                >
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    <!-- Icon by mediaType -->
                    <div class="w-10 h-10 rounded bg-muted flex items-center justify-center flex-shrink-0">
                      <svg v-if="file.mediaType === 'image'" class="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <svg v-else-if="file.mediaType === 'video'" class="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.277A1 1 0 0121 8.623v6.754a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                      </svg>
                      <svg v-else-if="file.mediaType === 'audio'" class="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
                      </svg>
                      <svg v-else class="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="font-medium text-sm truncate">{{ file.file || file.filename || file.nodeType }}</p>
                      <div class="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span>{{ file.nodeType }}</span>
                        <span>•</span>
                        <span>Node #{{ file.nodeId }}</span>
                        <span>•</span>
                        <span class="capitalize">{{ file.mediaType || 'unknown' }}</span>
                        <template v-if="file.size > 0">
                          <span>•</span>
                          <span>{{ formatFileSize(file.size) }}</span>
                        </template>
                      </div>
                    </div>
                  </div>
                  <Button @click="downloadOutputFile(file)" size="sm" variant="outline" class="gap-2 flex-shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- High-res Thumbnails (from thumbnail field) -->
          <Card v-if="thumbnails.length > 0">
            <CardHeader>
              <CardTitle class="text-base">High-res Thumbnails</CardTitle>
              <p class="text-xs text-muted-foreground mt-1">Full-resolution media files for this template</p>
            </CardHeader>
            <CardContent>
              <div class="space-y-3">
                <div
                  v-for="(thumb, index) in thumbnails"
                  :key="index"
                  class="flex items-center justify-between p-3 dm-muted-row gap-3"
                >
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    <!-- Preview thumbnail -->
                    <div class="w-16 h-16 rounded bg-muted flex-shrink-0 overflow-hidden">
                      <video
                        v-if="/\.(mp4|webm)$/i.test(thumb.filename)"
                        :src="thumb.url"
                        class="w-full h-full object-cover"
                        muted
                        playsinline
                      />
                      <img
                        v-else
                        :src="thumb.url"
                        :alt="thumb.filename"
                        class="w-full h-full object-cover"
                      />
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="font-medium text-sm truncate">{{ thumb.filename }}</p>
                      <p class="text-xs text-muted-foreground">{{ thumb.type }}</p>
                      <p class="text-xs text-muted-foreground font-mono truncate">{{ thumb.path }}</p>
                    </div>
                  </div>
                  <Button @click="downloadThumbnail(thumb)" size="sm" variant="outline" class="gap-2 flex-shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- Branch Information -->
          <Card>
            <CardHeader>
              <CardTitle class="text-base">Source Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div class="space-y-2 text-sm">
                <div class="flex items-center justify-between">
                  <span class="text-muted-foreground">Repository</span>
                  <span class="font-mono text-xs">{{ repo }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-muted-foreground">Branch</span>
                  <span class="font-mono text-xs">{{ branch }}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- Template Information (moved to bottom) -->
          <Card>
            <CardHeader>
              <CardTitle class="text-base">Template Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div class="space-y-3 text-sm">
                <div v-if="template?.description" class="pb-3 border-b">
                  <p class="text-muted-foreground">{{ template.description }}</p>
                </div>

                <div class="grid grid-cols-2 gap-4">
                  <div v-if="template?.category">
                    <p class="text-xs font-medium text-muted-foreground mb-1">Category</p>
                    <p class="font-medium">{{ template.categoryTitle || template.category }}</p>
                  </div>

                  <div v-if="template?.date">
                    <p class="text-xs font-medium text-muted-foreground mb-1">Date</p>
                    <p class="font-medium">{{ formatDate(template.date) }}</p>
                  </div>

                  <div v-if="templateMinComfyUIVersion">
                    <p class="text-xs font-medium text-muted-foreground mb-1">ComfyUI Version</p>
                    <p class="font-mono text-xs">{{ templateMinComfyUIVersion }}</p>
                  </div>

                  <div v-if="template?.openSource !== undefined">
                    <p class="text-xs font-medium text-muted-foreground mb-1">Type</p>
                    <p class="font-medium">{{ template.openSource === false ? 'API' : 'Open Source' }}</p>
                  </div>
                </div>

                <div v-if="template?.models && template.models.length > 0" class="pt-3 border-t">
                  <p class="text-xs font-medium text-muted-foreground mb-2">Models</p>
                  <div class="flex flex-wrap gap-2">
                    <span
                      v-for="model in template.models"
                      :key="model"
                      class="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950/55 dark:text-blue-200"
                    >
                      {{ model }}
                    </span>
                  </div>
                </div>

                <div v-if="template?.tags && template.tags.length > 0" class="pt-3 border-t">
                  <p class="text-xs font-medium text-muted-foreground mb-2">Tags</p>
                  <div class="flex flex-wrap gap-2">
                    <span
                      v-for="tag in template.tags"
                      :key="tag"
                      class="px-2 py-1 rounded text-xs font-medium bg-muted text-foreground"
                    >
                      {{ tag }}
                    </span>
                  </div>
                </div>

                <div v-if="template?.tutorialUrl" class="pt-3 border-t">
                  <p class="text-xs font-medium text-muted-foreground mb-2">Tutorial</p>
                  <a
                    :href="template.tutorialUrl"
                    target="_blank"
                    class="underline text-primary hover:underline text-sm flex items-center gap-1 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    {{ template.tutorialUrl }}
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" @click="isOpen = false">
          Close
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { exportModelLinks, formatModelLinksJson, type ExportedModelLink } from '~/lib/model-link-export'
import type { ModelLinkIssue } from '~/lib/model-link-scan/types'
import { describeIssue } from '~/lib/model-link-scan/presentation'
import { readMinComfyUIVersion } from '~/lib/template-comfyui-version'

interface Props {
  open?: boolean
  template: any
  repo: string
  branch: string
  scanIssues?: ModelLinkIssue[]
  scanStatus?: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { resolveRepoFileUrl } = useRepoAssets()

const templateMinComfyUIVersion = computed(() => readMinComfyUIVersion(props.template))

const repoAssetUrl = (relativePath: string, cacheBust = false) => {
  const [owner, repoName] = props.repo.split('/')
  return resolveRepoFileUrl(owner, repoName, props.branch, relativePath, { cacheBust })
}

const isOpen = ref(props.open || false)
const loading = ref(false)
const thumbnails = ref<any[]>([])
const inputFiles = ref<any[]>([])
const outputFiles = ref<any[]>([])
const modelLinks = ref<ExportedModelLink[]>([])
const modelLinksStatus = ref<'idle' | 'loading' | 'ready'>('idle')
const modelLinksCopied = ref(false)
const modelLinksJson = computed(() => formatModelLinksJson(modelLinks.value))
const scanIssuePresentations = computed(() => (props.scanIssues ?? []).map(describeIssue))
const { getTemplateCi } = useCiChecks()
const ciBucket = computed(() => props.template?.name ? getTemplateCi(props.template.name) : null)
const ciErrors = computed(() => ciBucket.value?.errors ?? [])
const ciHints = computed(() => ciBucket.value?.hints ?? [])

const thumbnailVariant = computed(() => {
  return props.template?.thumbnailVariant || 'none'
})

watch(() => props.open, (value) => {
  isOpen.value = value || false
  if (value) {
    loadThumbnails()
    loadInputFiles()
    loadOutputFiles()
  }
})

watch(isOpen, (value) => {
  emit('update:open', value)
})

const loadThumbnails = () => {
  thumbnails.value = []

  if (!props.template) return

  const thumbPaths: string[] = props.template.thumbnail || []
  if (thumbPaths.length === 0) return

  const cacheBust = Date.now()
  for (const path of thumbPaths) {
    const filename = path.split('/').pop() || path
    const ext = filename.split('.').pop()?.toLowerCase() || ''
    const isVideo = ['mp4', 'webm'].includes(ext)
    const type = isVideo
      ? `${ext.toUpperCase()} Video`
      : ext ? `${ext.toUpperCase()} Image` : 'Image'
    const url = repoAssetUrl(path, true)

    thumbnails.value.push({ filename, url, type, path })
  }
}

const downloadWorkflow = async () => {
  if (!props.template?.name) return

  try {
    const url = repoAssetUrl(`templates/${props.template.name}.json`, true)
    const response = await fetch(url)

    if (!response.ok) {
      throw new Error('Failed to download workflow')
    }

    const blob = await response.blob()
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `${props.template.name}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  } catch (error) {
    console.error('[Download Workflow] Error:', error)
    alert('Failed to download workflow file')
  }
}

const downloadThumbnail = async (thumb: any) => {
  try {
    // Use a clean URL without cache-bust param for download
    const cleanUrl = repoAssetUrl(thumb.path)
    const response = await fetch(cleanUrl)

    if (!response.ok) {
      throw new Error('Failed to download thumbnail')
    }

    const blob = await response.blob()
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = thumb.filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  } catch (error) {
    console.error('[Download Thumbnail] Error:', error)
    alert('Failed to download thumbnail')
  }
}

const formatDate = (dateString: string) => {
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  } catch {
    return dateString
  }
}

const copyModelLinks = async () => {
  if (!modelLinks.value.length) return
  try {
    await navigator.clipboard.writeText(modelLinksJson.value)
    modelLinksCopied.value = true
    setTimeout(() => { modelLinksCopied.value = false }, 2000)
  } catch (error) {
    console.error('[Copy Model Links] Error:', error)
    alert('Failed to copy model links')
  }
}

const downloadModelLinks = () => {
  if (!modelLinks.value.length || !props.template?.name) return
  const blob = new Blob([modelLinksJson.value], { type: 'application/json' })
  const downloadUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = downloadUrl
  link.download = `${props.template.name}-models.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(downloadUrl)
}

const loadOutputFiles = async () => {
  outputFiles.value = []

  if (!props.template?.io?.outputs || !Array.isArray(props.template.io.outputs)) return

  const outputFileRefs: any[] = []

  for (const file of props.template.io.outputs) {
    if (!file?.file) continue

    const fileUrl = repoAssetUrl(`output/${file.file}`, true)
    const fileRef: any = {
      ...file,
      exists: false,
      size: 0,
      url: fileUrl
    }

    try {
      const response = await fetch(fileUrl, { method: 'HEAD' })
      if (response.ok) {
        const contentLength = response.headers.get('content-length')
        fileRef.exists = true
        fileRef.size = contentLength ? parseInt(contentLength) : 0
        fileRef.url = fileUrl
      }
    } catch {
      fileRef.exists = false
    }

    outputFileRefs.push(fileRef)
  }

  outputFiles.value = outputFileRefs.filter(f => f.exists)
}

const loadInputFiles = async () => {
  inputFiles.value = []
  outputFiles.value = []
  modelLinks.value = []
  modelLinksCopied.value = false
  modelLinksStatus.value = 'loading'

  if (!props.template?.name) {
    modelLinksStatus.value = 'ready'
    return
  }

  try {
    // Load workflow JSON
    const workflowUrl = repoAssetUrl(`templates/${props.template.name}.json`, true)
    const workflowResponse = await fetch(workflowUrl)

    if (!workflowResponse.ok) {
      console.warn('[TemplateDetailsModal] Failed to load workflow')
      return
    }

    const workflowText = await workflowResponse.text()
    const data = JSON.parse(workflowText)
    modelLinks.value = exportModelLinks(data)
    const nodes = data.nodes || []

    // Asset node types that require input files
    const ASSET_NODE_TYPES = ['LoadImage', 'LoadAudio', 'LoadVideo', 'VHS_LoadVideo']

    // Parse workflow for input files
    const inputFileRefs: any[] = []

    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue

      const nodeType = node.type
      if (ASSET_NODE_TYPES.includes(nodeType)) {
        const widgetsValues = node.widgets_values
        let filename: string | null = null

        // Handle different widgets_values formats
        if (nodeType === 'VHS_LoadVideo') {
          // VHS_LoadVideo uses object format: { video: "filename.mp4", ... }
          if (widgetsValues && typeof widgetsValues === 'object' && !Array.isArray(widgetsValues)) {
            filename = widgetsValues.video
          }
        } else {
          // Standard nodes use array format: ["filename.png"]
          if (Array.isArray(widgetsValues) && widgetsValues.length > 0) {
            filename = widgetsValues[0]
          }
        }

        if (filename) {
          // Check if already added
          if (!inputFileRefs.find(f => f.filename === filename)) {
            inputFileRefs.push({
              filename,
              nodeId: node.id,
              nodeType: nodeType
            })
          }
        }
      }
    }

    console.log('[TemplateDetailsModal] Found input files:', inputFileRefs)

    // Check if files exist in input/ folder
    for (const fileRef of inputFileRefs) {
      const fileUrl = repoAssetUrl(`input/${fileRef.filename}`, true)

      try {
        const response = await fetch(fileUrl, { method: 'HEAD' })
        if (response.ok) {
          const contentLength = response.headers.get('content-length')
          fileRef.exists = true
          fileRef.size = contentLength ? parseInt(contentLength) : 0
          fileRef.url = fileUrl
        } else {
          fileRef.exists = false
        }
      } catch {
        fileRef.exists = false
      }
    }

    inputFiles.value = inputFileRefs.filter(f => f.exists)
    console.log('[TemplateDetailsModal] Input files with existence:', inputFiles.value)
  } catch (error) {
    console.error('[TemplateDetailsModal] Error loading input files:', error)
  } finally {
    modelLinksStatus.value = 'ready'
  }
}

const downloadInputFile = async (file: any) => {
  try {
    const response = await fetch(file.url)

    if (!response.ok) {
      throw new Error('Failed to download input file')
    }

    const blob = await response.blob()
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = file.filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  } catch (error) {
    console.error('[Download Input File] Error:', error)
    alert('Failed to download input file')
  }
}

const downloadOutputFile = async (file: any) => {
  try {
    const response = await fetch(file.url)

    if (!response.ok) {
      throw new Error('Failed to download output file')
    }

    const blob = await response.blob()
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = file.file
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  } catch (error) {
    console.error('[Download Output File] Error:', error)
    alert('Failed to download output file')
  }
}

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
}

const isImageFile = (filename: string) => {
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg']
  return imageExtensions.some(ext => filename.toLowerCase().endsWith(ext))
}
</script>
