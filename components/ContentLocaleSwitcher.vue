<template>
  <ClientOnly>
    <Select
      :model-value="modelValue"
      @update:model-value="onUpdate"
    >
      <SelectTrigger
        :title="triggerTitle"
        class="h-8 w-[78px] px-2 border-border text-xs shrink-0 gap-1"
      >
        <Globe class="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="truncate font-medium tracking-tight">{{ shortCode }}</span>
        <span
          v-if="loading"
          class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary animate-pulse"
          aria-hidden="true"
        />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          v-for="locale in orderedLocales"
          :key="locale.code"
          :value="locale.code"
          class="text-xs"
        >
          {{ locale.name }}
        </SelectItem>
      </SelectContent>
    </Select>
    <template #fallback>
      <div class="h-8 w-[78px] shrink-0 rounded-md border border-border bg-muted/40 animate-pulse" />
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Globe } from 'lucide-vue-next'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import type { ContentLocaleOption } from '~/composables/useContentLocale'

const props = withDefaults(defineProps<{
  modelValue: string
  locales: ContentLocaleOption[]
  loading?: boolean
}>(), {
  loading: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

// Short label keeps the header on one row; the dropdown always shows full names.
// CJK locales get a single glyph, others a 2-letter code (unknown codes fall back to the code itself).
const SHORT_LABELS: Record<string, string> = {
  en: 'EN',
  zh: '中',
  'zh-TW': '繁',
  ja: '日',
  ko: '한',
  ru: 'RU',
  ar: 'AR',
  fa: 'FA',
  he: 'HE',
  es: 'ES',
  fr: 'FR',
  it: 'IT',
  tr: 'TR',
  'pt-BR': 'PT',
  de: 'DE'
}

const shortCode = computed(() => {
  const code = String(props.modelValue || 'en')
  return SHORT_LABELS[code] || code.toUpperCase().slice(0, 3)
})

const currentLocaleName = computed(() => {
  const match = (props.locales || []).find((l) => l.code === props.modelValue)
  return match?.name || props.modelValue
})

const triggerTitle = computed(
  () => `Content language: ${currentLocaleName.value} — template titles, descriptions, tags and category names (UI stays English)`
)

// English first, then the Chinese locales (this team's working pair), then alphabetical
const PINNED_ORDER = ['en', 'zh', 'zh-TW']

const orderedLocales = computed(() => {
  const list = [...(props.locales || [])]
  const rank = (code: string) => {
    const i = PINNED_ORDER.indexOf(code)
    return i === -1 ? PINNED_ORDER.length : i
  }
  list.sort((a, b) => {
    const diff = rank(a.code) - rank(b.code)
    if (diff !== 0) return diff
    if (rank(a.code) < PINNED_ORDER.length) return 0
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
  return list
})

function onUpdate(value: unknown) {
  const next = String(value ?? '')
  if (next) emit('update:modelValue', next)
}
</script>
