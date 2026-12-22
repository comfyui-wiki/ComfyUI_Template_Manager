<template>
  <!-- Main Content with Sidebar -->
  <div class="w-full px-4 py-6">
    <div class="flex gap-6 max-w-[1920px] mx-auto">
      <!-- Sidebar -->
      <aside class="w-64 flex-shrink-0 hidden lg:block" id="sidebar">
        <div class="sidebar-scroll sticky top-6 space-y-4 max-h-[calc(100vh-3rem)] overflow-y-auto pr-2">
          <!-- Repository & Branch Switcher (only when logged in) -->
          <RepoAndBranchSwitcher v-if="isMounted && showRepoTools" />

          <Card>
            <CardHeader>
              <CardTitle class="text-base">Categories</CardTitle>
            </CardHeader>
            <CardContent class="p-0">
              <div class="space-y-1">
                <!-- All Categories -->
                <button
                  @click="$emit('update:selectedCategory', 'all')"
                  :class="[
                    'w-full flex items-center justify-between px-4 py-2 text-sm transition-colors',
                    selectedCategory === 'all'
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  ]"
                >
                  <span>All Templates</span>
                  <span class="text-xs opacity-70">{{ allTemplates.length }}</span>
                </button>

                <!-- Category List -->
                <button
                  v-for="category in categories"
                  :key="category.title"
                  @click="$emit('update:selectedCategory', category.title)"
                  :class="[
                    'w-full flex items-center justify-between px-4 py-2 text-sm transition-colors',
                    selectedCategory === category.title
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  ]"
                >
                  <span>{{ category.title }}</span>
                  <span class="text-xs opacity-70">{{ category.templates?.length || 0 }}</span>
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      </aside>

      <!-- Main Content -->
      <div
        class="flex-1 min-w-0 relative"
        @dragenter.prevent="onDragEnter"
        @dragover.prevent="onDragOver"
        @dragleave="onDragLeave"
        @drop.prevent="onDrop"
      >
        <div
          v-if="isLocalMode && isDragging"
          class="absolute inset-0 z-40 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-[1px] pointer-events-none"
        >
          <div class="text-center px-6 py-4">
            <p class="text-sm font-medium">Drop workflow JSON to replace</p>
            <p class="text-xs text-muted-foreground mt-1">Matches by filename, e.g. video_ltx2_i2v_lora.json</p>
          </div>
        </div>
        <!-- Search and Sort -->
        <div class="flex flex-col sm:flex-row gap-4 mb-4">
          <!-- Search -->
          <div class="flex-1">
            <div class="relative">
              <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <Input
                :model-value="searchQuery"
                @update:model-value="$emit('update:searchQuery', $event)"
                placeholder="Search by name, title, or filename..."
                class="pl-10"
              />
            </div>
          </div>

          <!-- Sort -->
          <Select :model-value="sortBy" @update:model-value="$emit('update:sortBy', $event)">
            <SelectTrigger class="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="latest">Latest First</SelectItem>
              <SelectItem value="usage">Usage (High to Low)</SelectItem>
              <SelectItem value="default">Default (from index.json)</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="name">Name (A-Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Filters Row -->
        <div class="flex flex-wrap gap-2 mb-6 items-center">

          <!-- Model Filter -->
          <div class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Model</span>
            <FilterCombobox
              :model-value="selectedModel"
              :items="allModels"
              @update:model-value="$emit('update:selectedModel', $event)"
            />
          </div>

          <!-- Tag Filter -->
          <div class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Tag</span>
            <FilterCombobox
              :model-value="selectedTag"
              :items="allTags"
              @update:model-value="$emit('update:selectedTag', $event)"
            />
          </div>

          <!-- Type Filter -->
          <div class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Type</span>
            <Select :model-value="selectedRunsOn" @update:model-value="$emit('update:selectedRunsOn', $event)">
              <SelectTrigger class="h-8 text-xs" :class="selectedRunsOn !== 'all' ? 'w-[120px] border-primary' : 'w-[80px]'">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="api">API</SelectItem>
                <SelectItem value="opensource">Open Source</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Thumbnail Filter -->
          <div class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Thumb</span>
            <Select :model-value="selectedThumbnailStatus" @update:model-value="$emit('update:selectedThumbnailStatus', $event)">
              <SelectTrigger class="h-8 text-xs" :class="selectedThumbnailStatus !== 'all' ? 'w-[100px] border-orange-500 text-orange-600' : 'w-[80px]'">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="missing">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0"></span>
                    Missing
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Mode Filter -->
          <div class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Mode</span>
            <Select :model-value="selectedMode" @update:model-value="$emit('update:selectedMode', $event)">
              <SelectTrigger class="h-8 text-xs" :class="selectedMode !== 'all' ? 'w-[100px] border-primary' : 'w-[80px]'">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="app">
                  <div class="flex items-center gap-1.5">
                    <span class="px-1 py-0.5 text-[9px] font-bold bg-indigo-600 text-white rounded">APP</span>
                    App
                  </div>
                </SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Diff Status Filter -->
          <div v-if="isMounted && showRepoTools && selectedBranch" class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Changes</span>
            <Select :model-value="selectedDiffStatus" @update:model-value="$emit('update:selectedDiffStatus', $event)">
              <SelectTrigger
                class="h-8 text-xs"
                :class="selectedDiffStatus === 'all'
                  ? 'w-[80px]'
                  : selectedDiffStatus === 'changed'
                    ? 'w-[145px] border-primary'
                    : 'w-[110px] border-primary'"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="changed">
                  <div class="flex items-center gap-1.5">
                    <span class="flex flex-shrink-0 gap-0.5">
                      <span class="w-2 h-2 rounded-full bg-green-500"></span>
                      <span class="w-2 h-2 rounded-full bg-yellow-500"></span>
                    </span>
                    New &amp; Modified
                  </div>
                </SelectItem>
                <SelectItem value="new">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-green-500 flex-shrink-0"></span>New
                  </div>
                </SelectItem>
                <SelectItem value="modified">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-yellow-500 flex-shrink-0"></span>Modified
                  </div>
                </SelectItem>
                <SelectItem value="deleted">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-red-500 flex-shrink-0"></span>Deleted
                  </div>
                </SelectItem>
                <SelectItem value="unchanged">Identical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Model download links (local mode) -->
          <div v-if="showModelLinkFilter" class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Model URLs</span>
            <Select
              :model-value="selectedModelLinkStatus"
              :disabled="!modelLinkAvailable || modelLinkScanning"
              @update:model-value="$emit('update:selectedModelLinkStatus', $event)"
            >
              <SelectTrigger
                class="h-8 text-xs"
                :class="selectedModelLinkStatus !== 'all'
                  ? 'w-[120px] border-rose-500 text-rose-700'
                  : 'w-[80px]'"
              >
                <SelectValue :placeholder="modelLinkScanning ? 'Scanning…' : 'All'" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="error">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0"></span>
                    Has issues
                    <span v-if="modelLinkStats?.error" class="text-muted-foreground">({{ modelLinkStats.error }})</span>
                  </div>
                </SelectItem>
                <SelectItem value="warning">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0"></span>
                    Hints
                    <span v-if="modelLinkStats?.warning" class="text-muted-foreground">({{ modelLinkStats.warning }})</span>
                  </div>
                </SelectItem>
                <SelectItem value="ok">
                  All links OK
                  <span v-if="modelLinkStats?.ok" class="text-muted-foreground">({{ modelLinkStats.ok }})</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Repo CI checks (local mode) -->
          <div v-if="showCiFilter" class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">CI</span>
            <Select
              :model-value="selectedCiStatus"
              :disabled="!ciAvailable || ciScanning"
              @update:model-value="$emit('update:selectedCiStatus', $event)"
            >
              <SelectTrigger
                class="h-8 text-xs"
                data-testid="ci-status-filter"
                :class="selectedCiStatus !== 'all'
                  ? (selectedCiStatus === 'hints'
                    ? 'w-[130px] border-amber-500 text-amber-700'
                    : selectedCiStatus === 'ok'
                      ? 'w-[120px] border-emerald-500 text-emerald-700'
                      : 'w-[130px] border-rose-500 text-rose-700')
                  : 'w-[80px]'"
              >
                <SelectValue :placeholder="ciScanning ? 'Scanning…' : 'All'" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="errors">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0"></span>
                    Has errors
                    <span v-if="ciStats" class="text-muted-foreground">({{ ciStats.errors }})</span>
                  </div>
                </SelectItem>
                <SelectItem value="hints">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0"></span>
                    Has hints
                    <span v-if="ciStats" class="text-muted-foreground">({{ ciStats.hints }})</span>
                  </div>
                </SelectItem>
                <SelectItem value="ok">
                  Passing
                  <span v-if="ciStats" class="text-muted-foreground">({{ ciStats.passing }})</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Deprecated node filter (local mode) -->
          <div v-if="showNodeCompatFilter" class="flex items-center gap-1">
            <span class="text-xs text-muted-foreground whitespace-nowrap">Deprecated</span>
            <Select
              :model-value="selectedCompatStatus"
              :disabled="!nodeCompatAvailable || nodeCompatScanning"
              @update:model-value="$emit('update:selectedCompatStatus', $event)"
            >
              <SelectTrigger
                class="h-8 text-xs"
                :class="selectedCompatStatus !== 'all'
                  ? 'w-[120px] border-amber-500 text-amber-700'
                  : 'w-[80px]'"
              >
                <SelectValue :placeholder="nodeCompatScanning ? 'Scanning…' : 'All'" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="warning">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0"></span>
                    Has deprecated
                    <span v-if="nodeCompatStats?.warning" class="text-muted-foreground">({{ nodeCompatStats.warning }})</span>
                  </div>
                </SelectItem>
                <SelectItem value="ok">
                  No deprecated
                  <span v-if="nodeCompatStats?.ok" class="text-muted-foreground">({{ nodeCompatStats.ok }})</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <!-- Clear Filters Button -->
          <Button
            v-if="selectedModel !== 'all' || selectedTag !== 'all' || selectedRunsOn !== 'all' || selectedDiffStatus !== 'all' || selectedMode !== 'all' || selectedThumbnailStatus !== 'all' || selectedCompatStatus !== 'all' || selectedModelLinkStatus !== 'all' || selectedCiStatus !== 'all' || searchQuery"
            variant="outline"
            size="sm"
            @click="$emit('clear-filters')"
          >
            <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Clear Filters
          </Button>
        </div>

        <!-- Bundle publish impact (main content — keeps sidebar categories unobstructed) -->
        <BundleChangeSummary
          v-if="isMounted && showRepoTools && selectedRepo && selectedBranch && !isMainBranch && (loading || (bundleDiff?.changedBundleCount ?? 0) > 0)"
          class="mb-4"
          :bundle-diff="bundleDiff"
          :loading="loading"
          :is-main-branch="isMainBranch"
          base-label="Comfy-Org/workflow_templates @ main"
        />

        <!-- Stats -->
        <div class="flex items-center gap-4 text-sm text-muted-foreground mb-6">
          <span>{{ filteredTemplates.length }} templates</span>
          <span v-if="searchQuery.trim()">matching search</span>
          <span v-else-if="selectedCategory !== 'all'">in {{ categoryTitle }}</span>
          <span v-if="isLocalMode" class="text-xs text-muted-foreground">
            · drag workflow .json here to replace
          </span>

          <div
            v-if="nodeCompatAvailable || nodeCompatScanning || modelLinkAvailable || modelLinkScanning || modelLinkError"
            class="flex items-center gap-3 ml-auto"
          >
            <button
              v-if="modelLinkStats && modelLinkStats.error > 0"
              type="button"
              class="px-2 py-0.5 bg-rose-100 hover:bg-rose-200 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-950 rounded text-xs font-medium transition-colors"
              title="Show templates with model link, widget or note issues"
              @click="$emit('update:selectedModelLinkStatus', selectedModelLinkStatus === 'error' ? 'all' : 'error')"
            >
              {{ modelLinkStats.error }} with model link issues
            </button>
            <button
              v-if="modelLinkStats && modelLinkStats.warning > 0"
              type="button"
              class="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950 rounded text-xs font-medium transition-colors"
              title="Workflows that embed model values but have no model note (hint, not an error)"
              @click="$emit('update:selectedModelLinkStatus', selectedModelLinkStatus === 'warning' ? 'all' : 'warning')"
            >
              {{ modelLinkStats.warning }} without model note
            </button>
            <span
              v-if="modelLinkScanning"
              class="px-2 py-0.5 bg-muted text-muted-foreground rounded text-xs font-medium animate-pulse"
            >
              Checking model URLs…
            </span>
            <span
              v-else-if="modelLinkError"
              class="px-2 py-0.5 bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200 rounded text-xs font-medium"
              :title="modelLinkError"
            >
              Model URL scan failed
            </span>
            <button
              v-if="nodeCompatStats && nodeCompatStats.warning > 0"
              type="button"
              class="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950 rounded text-xs font-medium transition-colors"
              :title="`Show templates with deprecated nodes (${nodeCompatStats.sourceUrl})`"
              @click="$emit('update:selectedCompatStatus', selectedCompatStatus === 'warning' ? 'all' : 'warning')"
            >
              {{ nodeCompatStats.warning }} with deprecated node{{ nodeCompatStats.warning > 1 ? 's' : '' }}
            </button>
            <span
              v-if="nodeCompatScanning"
              class="px-2 py-0.5 bg-muted text-muted-foreground rounded text-xs font-medium animate-pulse"
            >
              Checking nodes…
            </span>
            <span
              v-else-if="nodeCompatError"
              class="px-2 py-0.5 bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 rounded text-xs font-medium"
              :title="nodeCompatError"
            >
              Node scan failed
            </span>
            <span
              v-else-if="nodeCompatStats"
              class="text-xs text-muted-foreground"
              :title="nodeCompatStats.fromCache
                ? `Cached baseline from ${nodeCompatStats.objectInfoCachedAt || 'previous session'} (${nodeCompatStats.nodeCount} nodes)`
                : `Live baseline: ${nodeCompatStats.sourceUrl} (${nodeCompatStats.nodeCount} nodes)`"
            >
              {{ nodeCompatStats.fromCache ? 'Cached ComfyUI baseline' : '✓ Local ComfyUI' }}
            </span>
          </div>

          <!-- Diff Stats -->
          <div v-if="isMounted && showRepoTools && selectedRepo && selectedBranch" class="flex items-center gap-3" :class="nodeCompatAvailable || nodeCompatScanning || modelLinkAvailable || modelLinkScanning || modelLinkError ? '' : 'ml-auto'">
            <span class="text-xs">
              <span class="font-mono">{{ selectedRepo }}</span> /
              <span class="font-mono font-semibold">{{ selectedBranch }}</span>
            </span>
            <span v-if="diffStats.new > 0" class="px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs font-medium" title="Templates added compared to main branch">
              +{{ diffStats.new }} new vs main
            </span>
            <span v-if="diffStats.modified > 0" class="px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded text-xs font-medium" title="Templates modified compared to main branch">
              ~{{ diffStats.modified }} modified vs main
            </span>
            <span v-if="diffStats.deleted > 0" class="px-2 py-0.5 bg-red-100 text-red-800 rounded text-xs font-medium" title="Templates deleted compared to main branch">
              -{{ diffStats.deleted }} deleted vs main
            </span>
            <span v-if="hasDiffComparison && diffStats.new === 0 && diffStats.modified === 0 && diffStats.deleted === 0" class="text-xs text-muted-foreground">
              ✓ Identical to main
            </span>
            <span v-else-if="!hasDiffComparison" class="text-xs text-amber-700 dark:text-amber-300">
              Comparison with main unavailable
            </span>
            <span
              v-if="bundleDiff?.changedBundleCount"
              class="px-2 py-0.5 bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 rounded text-xs font-medium"
              title="PyPI sub-packages that need a new wheel release"
            >
              📦 {{ bundleDiff.changedBundleCount }} bundle{{ bundleDiff.changedBundleCount > 1 ? 's' : '' }} to publish
            </span>
            <Button
              variant="ghost"
              size="sm"
              @click="$emit('refresh')"
              :disabled="loading"
              class="h-7 px-2"
              title="Refresh and compare with main branch"
            >
              <svg class="w-4 h-4" :class="{ 'animate-spin': loading }" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </Button>
          </div>
        </div>

        <div
          v-if="replaceMessage"
          class="mb-4 rounded-md px-3 py-2 text-sm"
          :class="replaceMessage.type === 'success'
            ? 'dm-callout-success'
            : 'dm-callout-danger'"
        >
          {{ replaceMessage.text }}
        </div>

        <div
          v-if="orderMessage"
          class="mb-4 rounded-md px-3 py-2 text-sm"
          :class="orderMessage.type === 'success'
            ? 'dm-callout-success'
            : 'dm-callout-danger'"
        >
          {{ orderMessage.text }}
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="text-center py-12">
          <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p class="mt-4 text-muted-foreground">Loading templates...</p>
        </div>

        <!-- Empty State -->
        <div v-else-if="displayTemplates.length === 0" class="text-center py-12">
          <svg class="mx-auto w-12 h-12 text-muted-foreground mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 class="text-lg font-medium mb-2">No templates found</h3>
          <p class="text-muted-foreground mb-4">Try adjusting your search or filters</p>
        </div>

        <!-- Templates Grid - Always show flat grid for proper sorting -->
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
          <TemplateCard
            v-for="template in filteredTemplates"
            :key="template.name"
            :template="template"
            :category="template.categoryTitle"
            :can-edit="isMounted && canEditCurrentRepo && !isViewingPR"
            :repo="selectedRepo"
            :branch="selectedBranch"
            :cache-bust="cacheBust"
            :commit-sha="commitSha"
            :pr-templates="prTemplates"
            :logo-mapping="logoMapping"
            :creators-data="creatorsData"
            :repo-base-url="repoBaseUrl"
            @edit="$emit('edit-template', template)"
            @edit-thumbnail-field="$emit('edit-thumbnail-field', template)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import RepoAndBranchSwitcher from '~/components/RepoAndBranchSwitcher.vue'
import TemplateCard from '~/components/TemplateCard.vue'
import FilterCombobox from '~/components/FilterCombobox.vue'
import BundleChangeSummary from '~/components/BundleChangeSummary.vue'
import type { BundleDiffResult } from '~/lib/bundle-diff'

const { status } = useAuth()
const showRepoTools = computed(() => props.isLocalMode || status.value === 'authenticated')

// Props
const props = defineProps<{
  isMounted: boolean
  categories: any[]
  allTemplates: any[]
  filteredTemplates: any[]
  allModels: string[]
  allTags: string[]
  selectedCategory: string
  selectedModel: string
  selectedTag: string
  selectedRunsOn: string
  selectedDiffStatus: string
  selectedMode: string
  selectedThumbnailStatus: string
  selectedCompatStatus: string
  selectedModelLinkStatus: string
  selectedCiStatus: string
  nodeCompatAvailable: boolean
  showNodeCompatFilter: boolean
  showModelLinkFilter: boolean
  showCiFilter: boolean
  ciAvailable: boolean
  ciStats: {
    errors: number
    hints: number
    passing: number
  } | null
  ciScanning: boolean
  modelLinkAvailable: boolean
  modelLinkStats: {
    total: number
    ok: number
    warning: number
    error: number
    checkedWorkflows: number
    issueTemplates: number
    warningTemplates: number
  } | null
  modelLinkScanning: boolean
  modelLinkError: string | null
  nodeCompatStats: {
    total: number
    ok: number
    warning: number
    error: number
    issueTemplates: number
    nodeCount: number
    sourceUrl?: string
    fromCache?: boolean
    objectInfoCachedAt?: string
  } | null
  nodeCompatScanning: boolean
  nodeCompatError: string | null
  searchQuery: string
  sortBy: string
  loading: boolean
  selectedRepo: string | null
  selectedBranch: string | null
  diffStats: { new: number; modified: number; deleted: number }
  bundleDiff?: BundleDiffResult | null
  isMainBranch?: boolean
  hasDiffComparison?: boolean
  canEditCurrentRepo: boolean
  isViewingPR: boolean
  cacheBust?: number
  commitSha?: string
  prTemplates?: string[]
  logoMapping: Record<string, string>
  creatorsData?: Record<string, { displayName: string; handle: string; avatarUrl: string; summary?: string; social?: string | string[] }>
  repoBaseUrl: string
  isLocalMode?: boolean
}>()

const emit = defineEmits<{
  'update:selectedCategory': [value: string]
  'update:selectedModel': [value: string]
  'update:selectedTag': [value: string]
  'update:selectedRunsOn': [value: string]
  'update:selectedDiffStatus': [value: string]
  'update:selectedMode': [value: string]
  'update:selectedThumbnailStatus': [value: string]
  'update:selectedCompatStatus': [value: string]
  'update:selectedModelLinkStatus': [value: string]
  'update:selectedCiStatus': [value: string]
  'update:searchQuery': [value: string]
  'update:sortBy': [value: string]
  'clear-filters': []
  'refresh': []
  'edit-template': [template: any]
  'edit-thumbnail-field': [template: any]
}>()

const dragDepth = ref(0)
const isDragging = computed(() => dragDepth.value > 0)
const replacing = ref(false)
const replaceMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const onDragEnter = () => {
  if (!props.isLocalMode) return
  dragDepth.value += 1
}

const onDragOver = () => {
  if (!props.isLocalMode) return
}

const onDragLeave = () => {
  if (!props.isLocalMode) return
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

const onDrop = async (event: DragEvent) => {
  dragDepth.value = 0
  if (!props.isLocalMode || replacing.value) return

  const fileList = event.dataTransfer?.files
  if (!fileList?.length) return

  const jsonFiles = Array.from(fileList).filter(file =>
    file.name.toLowerCase().endsWith('.json')
  )
  if (jsonFiles.length === 0) {
    replaceMessage.value = { type: 'error', text: 'Drop workflow .json files only' }
    return
  }

  replacing.value = true
  replaceMessage.value = null

  try {
    const files = await Promise.all(jsonFiles.map(async file => ({
      filename: file.name,
      content: await file.text()
    })))

    const response = await $fetch<{
      replaced: number
      failed: number
      results: Array<{ filename: string; success: boolean; message: string; templateName?: string }>
    }>('/api/local/workflow/replace', {
      method: 'POST',
      body: { files }
    })

    const failures = response.results.filter(item => !item.success)
    if (response.replaced > 0) {
      const names = response.results
        .filter(item => item.success)
        .map(item => item.templateName)
        .filter(Boolean)
        .join(', ')
      replaceMessage.value = {
        type: failures.length > 0 ? 'error' : 'success',
        text: failures.length > 0
          ? `Replaced ${response.replaced}: ${names}. Failed: ${failures.map(f => `${f.filename} (${f.message})`).join('; ')}`
          : `Replaced ${response.replaced} workflow${response.replaced > 1 ? 's' : ''}: ${names}`
      }
      emit('refresh')
    } else {
      replaceMessage.value = {
        type: 'error',
        text: failures[0]?.message || 'No workflow files were replaced'
      }
    }
  } catch (error: any) {
    replaceMessage.value = {
      type: 'error',
      text: error.data?.statusMessage || error.data?.message || error.message || 'Failed to replace workflow files'
    }
  } finally {
    replacing.value = false
  }
}

// Computed
const categoryTitle = computed(() => {
  const cat = props.categories.find(c => c.title === props.selectedCategory)
  return cat?.title || ''
})
</script>

<style scoped>
/* Custom scrollbar styles */
.sidebar-scroll::-webkit-scrollbar {
  width: 6px;
}

.sidebar-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.sidebar-scroll::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 3px;
}

.sidebar-scroll::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}

/* Firefox scrollbar */
.sidebar-scroll {
  scrollbar-width: thin;
  scrollbar-color: #d1d5db transparent;
}
</style>
