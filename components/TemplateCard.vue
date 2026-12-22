<template>
  <Card class="w-full max-w-[260px] overflow-hidden hover:shadow-lg transition-shadow flex flex-col">
    <!-- Thumbnail - 300x300 -->
    <div class="relative w-full aspect-square bg-muted flex-shrink-0">
      <!-- Audio Player -->
      <div v-if="template.mediaType === 'audio'" class="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-purple-500/10 to-pink-500/10">
        <svg class="w-20 h-20 text-primary mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
        </svg>
        <audio v-if="template.name" controls class="w-full">
          <source :src="audioUrl" type="audio/mpeg">
        </audio>
      </div>

      <!-- Image/Video with Thumbnail Variants -->
      <div v-else-if="template.name" class="w-full h-full relative">
        <!-- Hover Dissolve Effect -->
        <div v-if="template.thumbnailVariant === 'hoverDissolve'" class="w-full h-full relative group">
          <img
            :src="thumbnailUrl"
            :alt="template.title || template.name"
            class="w-full h-full object-cover transition-opacity duration-500 group-hover:opacity-0"
            @error="onImageError"
          />
          <img
            :src="thumbnailUrl2"
            :alt="`${template.title || template.name} - hover`"
            class="w-full h-full object-cover absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            @error="onImageError"
          />
        </div>

        <!-- Compare Slider Effect -->
        <div
          v-else-if="template.thumbnailVariant === 'compareSlider'"
          class="w-full h-full relative select-none"
          ref="compareContainer"
          @mouseenter="isHovered = true"
          @mouseleave="isHovered = false"
        >
          <!-- After image (background) - now using image 1 -->
          <img
            :src="thumbnailUrl"
            :alt="`${template.title || template.name} - after`"
            class="w-full h-full object-cover pointer-events-none"
            draggable="false"
          />
          <!-- Before image (clipped using clip-path) - now using image 2 -->
          <img
            :src="thumbnailUrl2"
            :alt="`${template.title || template.name} - before`"
            class="w-full h-full object-cover absolute top-0 left-0 pointer-events-none"
            :style="{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }"
            draggable="false"
          />
          <!-- Slider line (no handle, just visual indicator) -->
          <div
            class="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white/30 backdrop-blur-sm z-10"
            :style="{ left: sliderPosition + '%' }"
          />
        </div>

        <!-- Default thumbnail -->
        <img
          v-else
          :src="thumbnailUrl"
          :alt="template.title || template.name"
          class="w-full h-full object-cover"
          @error="onImageError"
        />

        <!-- Error fallback -->
        <div v-if="imageError" class="w-full h-full flex items-center justify-center text-muted-foreground absolute inset-0 bg-muted">
          <svg class="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      </div>

      <!-- Diff Status Badge (NEW/MODIFIED/DELETED compared to main) -->
      <div v-if="template.diffStatus === 'new'" class="absolute top-2 left-2 z-10" title="New compared to main branch">
        <span class="px-2 py-1 text-xs font-bold bg-green-500 text-white rounded shadow-lg">
          NEW vs MAIN
        </span>
      </div>
      <div v-else-if="template.diffStatus === 'modified'" class="absolute top-2 left-2 z-10" title="Modified compared to main branch">
        <span class="px-2 py-1 text-xs font-bold bg-yellow-500 text-white rounded shadow-lg">
          MODIFIED vs MAIN
        </span>
      </div>
      <div v-else-if="template.diffStatus === 'deleted'" class="absolute top-2 left-2 z-10" title="Deleted compared to main branch">
        <span class="px-2 py-1 text-xs font-bold bg-red-500 text-white rounded shadow-lg">
          DELETED vs MAIN
        </span>
      </div>

      <!-- Logos overlay -->
      <div
        v-for="(logo, logoIndex) in template.logos"
        :key="`logo-${logoIndex}`"
        :class="['absolute flex items-center gap-1.5 px-2.5 py-1.5 rounded-full', logo.position || 'top-2 left-2']"
        :style="{
          backgroundColor: `rgba(0, 0, 0, ${logo.opacity || 0.25})`,
        }"
      >
        <!-- Single or Stacked Provider Logos -->
        <div class="flex items-center" :style="{ gap: `${logo.gap || -6}px` }">
          <img
            v-for="(provider, providerIndex) in getProviderArray(logo)"
            :key="`provider-${providerIndex}`"
            :src="getLogoPath(provider)"
            :alt="provider"
            class="w-6 h-6 rounded-full object-contain bg-white/10"
            :style="{
              marginLeft: providerIndex > 0 ? `${logo.gap || -6}px` : '0',
              zIndex: getProviderArray(logo).length - providerIndex
            }"
          />
        </div>
        <!-- Label -->
        <span v-if="logo.label || getProviderArray(logo).length > 0" class="text-xs font-medium text-white ml-0.5">
          {{ logo.label || getProviderArray(logo).join(' & ') }}
        </span>
      </div>

      <!-- Category Badge -->
      <div class="absolute top-2 right-2 flex flex-col gap-1.5 items-end">
        <!-- Thumbnail field edit button (always visible when canEdit) -->
        <span
          v-if="canEdit"
          class="cursor-pointer hover:opacity-80 shadow-lg"
          :title="template.thumbnail?.length ? 'Edit thumbnail field' : 'thumbnail field missing — click to set'"
          @click.stop="$emit('edit-thumbnail-field', template)"
        >
          <span v-if="!template.thumbnail?.length" class="px-1.5 py-0.5 text-[10px] font-bold bg-orange-500 text-white rounded">
            no thumb
          </span>
          <span v-else class="flex items-center justify-center w-5 h-5 bg-black/50 text-white rounded">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </span>
        </span>
        <!-- Model download URL / note issues (local scan) -->
        <span v-if="modelLinkBadge" class="relative group">
          <span
            class="block px-1.5 py-0.5 text-[10px] font-bold rounded shadow-lg text-right max-w-[148px] text-white cursor-help"
            :class="modelLinkBadge.badgeClass"
            :aria-label="modelLinkTitle"
            @click.stop="showDetailsModal = true"
          >
            <span class="block leading-tight">{{ modelLinkBadge.header }}</span>
            <span
              v-for="label in modelLinkBadge.labels"
              :key="label"
              class="block font-semibold leading-tight truncate"
            >
              {{ label }}
            </span>
            <span
              v-if="modelLinkBadge.extraCount"
              class="block font-medium leading-tight opacity-90"
            >
              +{{ modelLinkBadge.extraCount }} more
            </span>
          </span>
          <div class="hidden group-hover:block absolute right-0 top-full mt-1 z-50 w-60 max-h-48 overflow-auto rounded-md bg-zinc-900/95 text-white text-[10px] font-normal leading-snug p-2 text-left shadow-xl whitespace-pre-line">
            {{ modelLinkTitle }}
          </div>
        </span>
        <!-- Repo CI checks badge (local mode) -->
        <span v-if="ciBadge" class="relative group">
          <span
            class="block px-1.5 py-0.5 text-[10px] font-bold rounded shadow-lg text-right max-w-[148px] text-white cursor-help"
            :class="ciBadge.badgeClass"
            :title="ciTitle"
            :aria-label="ciTitle"
            @click.stop="showDetailsModal = true"
          >
            <span class="block leading-tight">{{ ciBadge.header }}</span>
            <span class="block font-semibold leading-tight truncate">
              {{ ciBadge.label }}
            </span>
            <span
              v-if="ciBadge.extraCount"
              class="block font-medium leading-tight opacity-90"
            >
              +{{ ciBadge.extraCount }} more
            </span>
          </span>
        </span>
        <!-- Node compat badge (local ComfyUI scan) -->
        <span
          v-if="nodeCompatBadge"
          class="px-1.5 py-0.5 text-[10px] font-bold rounded shadow-lg text-right max-w-[148px]"
          :class="nodeCompatBadge.className"
          :title="nodeCompatTitle"
        >
          <span class="block leading-tight">DEPRECATED</span>
          <span
            v-for="name in nodeCompatBadge.nodeNames"
            :key="name"
            class="block font-semibold leading-tight truncate"
          >
            {{ name }}
          </span>
          <span
            v-if="nodeCompatBadge.extraCount"
            class="block font-medium leading-tight opacity-90"
          >
            +{{ nodeCompatBadge.extraCount }} more
          </span>
        </span>
        <!-- Missing Output Files Badge -->
        <span
          v-if="missingOutputFilesCount > 0"
          class="px-1.5 py-0.5 text-[10px] font-bold bg-amber-500 text-white rounded-full shadow-lg flex items-center justify-center min-w-[18px]"
          :title="`${missingOutputFilesCount} output file${missingOutputFilesCount > 1 ? 's' : ''} missing`"
        >
          {{ missingOutputFilesCount }}
        </span>
        <span
          v-if="template.bundleLabel"
          class="px-2 py-1 text-[10px] font-medium rounded shadow-lg"
          :class="template.bundleNeedsPublish
            ? 'bg-amber-500 text-white'
            : 'bg-slate-700/80 text-white'"
          :title="template.bundleNeedsPublish
            ? `PyPI package for ${template.bundleLabel} needs republish vs main`
            : `Bundle: ${template.bundleLabel}`"
        >
          <template v-if="template.bundleNeedsPublish">📦 </template>{{ template.bundleLabel }}
        </span>
        <span class="px-2 py-1 text-xs font-medium bg-black/60 text-white rounded capitalize">
          {{ category || template.categoryTitle || 'Uncategorized' }}
        </span>
        <!-- PR Badge -->
        <span v-if="isInPR" class="px-2 py-1 text-xs font-bold bg-blue-500 text-white rounded shadow-lg" title="In Pull Request">
          PR
        </span>
      </div>

      <!-- Tags overlay at bottom -->
      <div v-if="template.tags?.length" class="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1">
        <span
          v-for="(tag, index) in template.tags.slice(0, 3)"
          :key="index"
          class="inline-flex items-center px-2 py-1 text-[10px] font-medium bg-black/50 text-white rounded backdrop-blur-sm"
          :title="tag"
        >
          {{ tag }}
        </span>
        <span
          v-if="template.tags.length > 3"
          class="inline-flex items-center px-2 py-1 text-[10px] font-medium bg-black/50 text-white rounded backdrop-blur-sm"
        >
          +{{ template.tags.length - 3 }}
        </span>
      </div>

      <!-- Tutorial URL Icon -->
      <a
        v-if="template.tutorialUrl"
        :href="template.tutorialUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="absolute bottom-2 right-2 p-2 bg-black/50 hover:bg-black/70 text-white rounded-full transition-all duration-200 hover:scale-110 group z-10"
        :title="template.tutorialUrl"
        @click.stop
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <!-- Tooltip on hover -->
        <span class="absolute bottom-full right-0 mb-2 px-2 py-1 text-xs bg-black/90 text-white rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none max-w-[200px] truncate">
          {{ template.tutorialUrl }}
        </span>
      </a>
    </div>

    <!-- Content -->
    <div class="flex-1 flex flex-col p-4">
      <div class="mb-3">
        <h3 class="text-sm font-semibold mb-1">{{ template.title || template.name }}</h3>
        <p class="text-xs text-muted-foreground line-clamp-2">
          {{ template.description || 'No description available' }}
        </p>
      </div>

      <!-- Creator -->
      <div v-if="creatorInfo" class="flex items-center gap-1.5 mb-3">
        <img
          v-if="creatorAvatarUrl"
          :src="creatorAvatarUrl"
          :alt="creatorInfo.displayName"
          class="w-5 h-5 rounded-full object-cover flex-shrink-0"
        />
        <div v-else class="w-5 h-5 rounded-full bg-muted flex-shrink-0" />
        <span class="text-xs text-muted-foreground truncate">{{ creatorInfo.displayName }}</span>
      </div>

      <!-- Cloud / Local availability -->
      <div class="flex flex-wrap gap-1.5 mb-3">
        <span
          v-for="platform in distributionStatuses"
          :key="platform.id"
          class="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full border"
          :class="platform.id === 'cloud'
            ? (platform.available
              ? 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
              : 'bg-muted/40 text-muted-foreground border-transparent opacity-50')
            : (platform.available
              ? 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
              : 'bg-muted/40 text-muted-foreground border-transparent opacity-50')"
          :title="platform.available ? `Available on ${platform.label}` : `Not available on ${platform.label}`"
        >
          <svg v-if="platform.id === 'cloud'" class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
          </svg>
          <svg v-else class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span :class="{ 'line-through': !platform.available }">{{ platform.label }}</span>
        </span>
      </div>

      <!-- Models metadata (keeping this but removing tags as they're now on thumbnail) -->
      <div v-if="template.models?.length" class="space-y-1.5 mb-3">
        <!-- Models -->
        <div class="flex flex-wrap gap-1 items-start">
          <svg class="w-3 h-3 text-muted-foreground flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <div class="flex-1 flex flex-wrap gap-1">
            <span
              v-for="(model, index) in template.models"
              :key="index"
              class="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium bg-purple-100 text-purple-800 rounded max-w-[120px] truncate"
              :title="model"
            >
              {{ model }}
            </span>
          </div>
        </div>
      </div>

      <div class="mt-auto space-y-2">
        <!-- Read-only notice -->
        <div v-if="!canEdit" class="px-2 py-1.5 rounded text-xs dm-callout-info opacity-95">
          <div class="flex items-start gap-1">
            <svg class="w-3 h-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span>Read-only: Switch to a branch with edit access</span>
          </div>
        </div>

        <!-- Cloud buttons -->
        <div v-if="isCloudAvailable" class="flex gap-2">
          <Button
            size="sm"
            class="flex-1 text-xs h-9"
            @click="openInCloud"
          >
            <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
            </svg>
            Open in Cloud<span v-if="template.name?.endsWith('.app')" class="ml-1 text-[10px] font-bold opacity-80">(APP)</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="h-9 w-9 p-0"
            @click="copyCloudLink"
            :title="copySuccess ? 'Copied!' : 'Copy cloud link'"
          >
            <svg v-if="!copySuccess" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
          </Button>
        </div>
        <Button
          v-else
          size="sm"
          class="w-full text-xs h-9"
          disabled
        >
          <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
          Not available on cloud
        </Button>

        <div class="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            class="flex-1 text-xs h-9"
            title="View this workflow on GitHub"
            @click="openOnGitHub"
          >
            <svg class="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 16 16">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
            </svg>
            Open on GitHub
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="h-9 w-9 p-0"
            @click="copyGitHubLink"
            :title="githubCopySuccess ? 'Copied!' : 'Copy GitHub link'"
          >
            <svg v-if="!githubCopySuccess" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
          </Button>
        </div>

        <!-- Edit and download buttons -->
        <div class="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            class="flex-1 h-8 px-2"
            :disabled="!canEdit"
            :title="canEdit ? 'Edit this template' : 'Select a branch with write access to edit'"
            @click="$emit('edit', template)"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </Button>
          <Button variant="outline" size="sm" class="flex-1 h-8 px-2" @click="showDetailsModal = true" title="View details and download">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </Button>
        </div>
      </div>
    </div>

    <!-- Template Details Modal -->
    <TemplateDetailsModal
      v-model:open="showDetailsModal"
      :template="template"
      :repo="repo || 'Comfy-Org/workflow_templates'"
      :branch="branch || 'main'"
      :scan-issues="modelLinks?.issues ?? []"
      :scan-status="modelLinks?.status ?? 'ok'"
    />
  </Card>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useMouseInElement } from '@vueuse/core'
import { getCardDistributionStatuses, isAvailableOnDistribution } from '@/composables/useTemplateDistributions'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import TemplateDetailsModal from '@/components/TemplateDetailsModal.vue'
import { describeIssueText } from '~/lib/model-link-scan/presentation'
interface LogoInfo {
  provider: string | string[]
  label?: string
  gap?: number
  position?: string
  opacity?: number
}

const props = defineProps<{
  template: any
  category?: string
  canEdit?: boolean
  repo?: string
  branch?: string
  cacheBust?: number // Optional timestamp to force fresh images
  commitSha?: string // Optional commit SHA for stronger cache busting
  prTemplates?: string[] // List of templates changed in a PR (for highlighting)
  logoMapping?: Record<string, string>
  creatorsData?: Record<string, { displayName: string; handle: string; avatarUrl: string; summary?: string; social?: string | string[] }>
  repoBaseUrl?: string
}>()

defineEmits(['edit', 'edit-thumbnail-field'])

const imageError = ref(false)
const sliderPosition = ref(50) // For compareSlider, start at 50%
const isHovered = ref(false)
const compareContainer = ref<HTMLElement | null>(null)
const showDetailsModal = ref(false)
const copySuccess = ref(false)
const githubCopySuccess = ref(false)
const { githubLinkRepo, githubLinkBranch } = useGitHubRepo()

const githubWorkflowUrl = computed(() =>
  `https://github.com/${githubLinkRepo.value}/blob/${githubLinkBranch.value}/templates/${props.template.name}.json`
)

const { resolveRepoFileUrl, isLocalMode } = useRepoAssets()
const { getTemplateCompat } = useNodeCompat()
const { getTemplateModelLinks } = useModelLinkScan()
const { getTemplateCi } = useCiChecks()

const nodeCompat = computed(() => getTemplateCompat(props.template.name))
const modelLinks = computed(() => getTemplateModelLinks(props.template.name))
const ciBucket = computed(() => getTemplateCi(props.template.name))

const ciBadge = computed(() => {
  if (!ciBucket.value) return null
  const errors = ciBucket.value.errors
  const hints = ciBucket.value.hints
  if (errors.length > 0) {
    return {
      header: 'CI',
      label: errors[0].message,
      extraCount: Math.max(0, errors.length + hints.length - 1),
      badgeClass: 'bg-rose-600'
    }
  }
  if (hints.length > 0) {
    return {
      header: 'HINT',
      label: hints[0].message,
      extraCount: Math.max(0, hints.length - 1),
      badgeClass: 'bg-amber-500'
    }
  }
  return null
})

const ciTitle = computed(() => {
  if (!ciBucket.value) return ''
  return [...ciBucket.value.errors, ...ciBucket.value.hints]
    .map(issue => `${issue.checkTitle}: ${issue.message}`)
    .join('\n')
})

const modelLinkBadge = computed(() => {
  if (!modelLinks.value || modelLinks.value.status === 'ok') return null
  const labels: string[] = []
  for (const issue of modelLinks.value.issues) {
    const modelName = issue.kind === 'note_not_written'
      ? 'no model note'
      : (issue.models?.[0]?.split('/').pop() || issue.kind)
    if (!labels.includes(modelName)) labels.push(modelName)
  }
  const visibleLimit = 3
  return {
    labels: labels.slice(0, visibleLimit),
    extraCount: Math.max(0, labels.length - visibleLimit),
    header: modelLinks.value.status === 'warning' ? 'HINT' : 'MODEL LINK',
    badgeClass: modelLinks.value.status === 'warning' ? 'bg-amber-500' : 'bg-rose-600'
  }
})

const modelLinkTitle = computed(() => {
  if (!modelLinks.value || modelLinks.value.status === 'ok') return ''
  return modelLinks.value.issues.map(describeIssueText).join('\n\n')
})

const deprecatedNodeLabel = (issue: { nodeType: string; message: string }) => {
  const fromMessage = issue.message.match(/Node is marked deprecated in ComfyUI:\s*(.+)$/)?.[1]?.trim()
  const raw = fromMessage || issue.nodeType
  return raw.replace(/\s*\(DEPRECATED\)\s*$/i, '').trim() || issue.nodeType
}

const nodeCompatBadge = computed(() => {
  if (!nodeCompat.value || nodeCompat.value.status === 'ok') return null

  const deprecatedIssues = nodeCompat.value.issues.filter(issue => issue.kind === 'deprecated_node')
  if (deprecatedIssues.length === 0) return null

  const uniqueNames: string[] = []
  const seenTypes = new Set<string>()
  for (const issue of deprecatedIssues) {
    if (seenTypes.has(issue.nodeType)) continue
    seenTypes.add(issue.nodeType)
    uniqueNames.push(deprecatedNodeLabel(issue))
  }

  const visibleLimit = 4
  return {
    nodeNames: uniqueNames.slice(0, visibleLimit),
    extraCount: Math.max(0, uniqueNames.length - visibleLimit),
    className: 'bg-amber-600 text-white'
  }
})

const nodeCompatTitle = computed(() => {
  if (!nodeCompat.value || nodeCompat.value.status === 'ok') return ''
  const deprecatedIssues = nodeCompat.value.issues.filter(issue => issue.kind === 'deprecated_node')
  if (deprecatedIssues.length === 0) return ''
  const lines = deprecatedIssues.map((issue) => {
    return `${deprecatedNodeLabel(issue)} (${issue.nodeType} #${issue.nodeId})`
  })
  return ['Deprecated nodes:', ...lines].join('\n')
})

const parseRepo = (fullName: string) => {
  const [owner, name] = fullName.split('/')
  return { owner, repo: name }
}

const templateAssetUrl = (fileName: string) => {
  const deleted = props.template.diffStatus === 'deleted'
  const fullRepo = deleted ? 'Comfy-Org/workflow_templates' : (props.repo || 'Comfy-Org/workflow_templates')
  const branch = deleted ? 'main' : (props.branch || 'main')
  const { owner, repo } = parseRepo(fullRepo)
  return resolveRepoFileUrl(owner, repo, branch, `templates/${fileName}`, {
    compareRef: deleted && isLocalMode.value,
    commitSha: props.commitSha,
    cacheBust: Boolean(props.cacheBust)
  })
}

// Check if this template is in the PR
const isInPR = computed(() => {
  return props.prTemplates?.includes(props.template.name) || false
})

const distributionStatuses = computed(() =>
  getCardDistributionStatuses(props.template.includeOnDistributions)
)

const isCloudAvailable = computed(() =>
  isAvailableOnDistribution(props.template.includeOnDistributions, 'cloud')
)

// Creator info
const creatorInfo = computed(() => {
  if (!props.template.username || !props.creatorsData) return null
  return props.creatorsData[props.template.username] || null
})

const creatorAvatarUrl = computed(() => {
  if (!creatorInfo.value) return null
  const filename = creatorInfo.value.avatarUrl.split('/').pop()
  const fullRepo = props.repo || 'Comfy-Org/workflow_templates'
  const branch = props.branch || 'main'
  const { owner, repo } = parseRepo(fullRepo)
  return resolveRepoFileUrl(owner, repo, branch, `site/avatars/${filename}`)
})

// Calculate missing output files count
const missingOutputFilesCount = computed(() => {
  if (!props.template.io?.outputs || !Array.isArray(props.template.io.outputs)) {
    return 0
  }

  // Count outputs that don't have a file specified
  return props.template.io.outputs.filter((output: any) => !output.file || output.file.trim() === '').length
})

// Use VueUse to track mouse position
const { elementX, elementWidth, isOutside } = useMouseInElement(compareContainer)

const thumbnailUrl = computed(() => templateAssetUrl(`${props.template.name}-1.webp`))

const thumbnailUrl2 = computed(() => templateAssetUrl(`${props.template.name}-2.webp`))

const audioUrl = computed(() => {
  if (!props.template.audio) return ''
  return templateAssetUrl(`${props.template.name}-1.mp3`)
})

const onImageError = () => {
  imageError.value = true
}

const openInCloud = () => {
  const cloudUrl = `https://cloud.comfy.org/?template=${props.template.name}`
  window.open(cloudUrl, '_blank')
}

const copyCloudLink = async () => {
  const cloudUrl = `https://cloud.comfy.org/?template=${props.template.name}`
  try {
    await navigator.clipboard.writeText(cloudUrl)
    copySuccess.value = true
    setTimeout(() => {
      copySuccess.value = false
    }, 2000)
  } catch (err) {
    console.error('Failed to copy:', err)
  }
}

const openOnGitHub = () => {
  window.open(githubWorkflowUrl.value, '_blank')
}

const copyGitHubLink = async () => {
  try {
    await navigator.clipboard.writeText(githubWorkflowUrl.value)
    githubCopySuccess.value = true
    setTimeout(() => {
      githubCopySuccess.value = false
    }, 2000)
  } catch (err) {
    console.error('Failed to copy:', err)
  }
}

// Helper functions for logos
const getProviderArray = (logo: LogoInfo): string[] => {
  if (Array.isArray(logo.provider)) {
    return logo.provider
  }
  return logo.provider ? [logo.provider] : []
}

const getLogoPath = (provider: string): string => {
  if (!props.logoMapping) return ''
  const logoPath = props.logoMapping[provider]
  if (!logoPath) return ''
  if (props.repoBaseUrl) {
    return `${props.repoBaseUrl}/${logoPath}`
  }
  const fullRepo = props.repo || 'Comfy-Org/workflow_templates'
  const branch = props.branch || 'main'
  const { owner, repo } = parseRepo(fullRepo)
  return resolveRepoFileUrl(owner, repo, branch, `templates/${logoPath}`)
}

// Update slider position based on mouse position (hover-based)
watch(
  [() => isHovered.value, elementX, elementWidth, isOutside],
  ([hovered, x, width, outside]) => {
    if (!hovered || props.template.thumbnailVariant !== 'compareSlider') return
    if (!outside && width > 0) {
      sliderPosition.value = (x / width) * 100
    }
  }
)
</script>
