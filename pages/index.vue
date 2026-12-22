<template>
  <div class="min-h-screen bg-background">
    <!-- Header -->
    <header class="border-b bg-card">
      <div class="container mx-auto px-4 py-4">
        <div class="space-y-3">
          <!-- Title and Actions Row -->
          <div class="flex items-center justify-between">
            <div>
              <h1 class="text-2xl font-bold">ComfyUI Templates</h1>
              <p class="text-sm text-muted-foreground">Browse and manage workflow templates</p>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <LoginButton />

              <ColorModeSwitcher />

              <ContentLocaleSwitcher
                v-model="contentLocale"
                :locales="availableLocales"
                :loading="translationsLoading"
              />

              <Button
                v-if="isMounted"
                @click="showLocalSettings = true"
                size="sm"
                variant="outline"
                title="Configure local ComfyUI settings"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </Button>

              <Button
                v-if="canManageTemplates && isMounted"
                @click="showTranslationManager = true"
                size="sm"
                variant="outline"
                :disabled="!canEditCurrentRepo || isViewingPR"
                :title="isViewingPR ? 'Cannot manage translations while browsing PR' : (canEditCurrentRepo ? 'Manage translations for all languages' : 'Select a branch with write access to manage translations')"
              >
                <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                </svg>
                Translations
              </Button>

              <Button
                v-if="canManageTemplates && isMounted"
                @click="showTagModelManager = true"
                size="sm"
                variant="outline"
                :disabled="!canEditCurrentRepo || isViewingPR"
                :title="isViewingPR ? 'Cannot manage tags/models while browsing PR' : (canEditCurrentRepo ? 'Manage tags and models across all templates' : 'Select a branch with write access to manage tags/models')"
              >
                <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                Tags & Models
              </Button>

              <Button
                v-if="canManageTemplates && isMounted"
                @click="showCreatorManager = true"
                size="sm"
                variant="outline"
                :disabled="!canEditCurrentRepo || isViewingPR"
                :title="isViewingPR ? 'Cannot manage creators while browsing PR' : (canEditCurrentRepo ? 'Batch assign creators to templates' : 'Select a branch with write access to manage creators')"
              >
                <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Creators
              </Button>

              <Button
                v-if="canManageTemplates && isMounted"
                @click="showUsageUpdateModal = true"
                size="sm"
                variant="outline"
                :disabled="!canEditCurrentRepo || isViewingPR"
                :title="isViewingPR ? 'Cannot update usage while browsing PR' : (canEditCurrentRepo ? 'Batch update template usage from CSV' : 'Select a branch with write access to update usage')"
              >
                <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Update Usage
              </Button>

              <Button
                v-if="canManageTemplates && isMounted"
                @click="navigateTo('/admin/edit/new')"
                size="sm"
                :disabled="!canEditCurrentRepo || isViewingPR"
                :title="isViewingPR ? 'Cannot create templates while browsing PR - switch to a branch with write access' : (canEditCurrentRepo ? 'Create a new template' : 'Select a branch with write access to create templates')"
              >
                <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Create Template
              </Button>
            </div>
          </div>

          <LocalModeBanner class="mt-3" />

          <ModelLinkScanBanner
            v-if="isMounted && isLocalMode"
            class="mt-3"
            :scanning="modelLinkScanning"
            :available="modelLinkAvailable"
            :error="modelLinkError"
            :checked-workflows="modelLinkStats?.checkedWorkflows ?? 0"
            :issue-count="modelLinkStats?.error ?? 0"
            :issue-summaries="modelLinkIssueSummaries"
            :warning-count="modelLinkStats?.warning ?? 0"
            :warning-summaries="modelLinkWarningSummaries"
            @filter-issues="showModelLinkIssues"
            @filter-warnings="showModelLinkWarnings"
            @select-template="jumpToModelLinkIssue"
          />

          <NoteModelSizeScan
            v-if="isMounted && isLocalMode"
            class="mt-3"
            @select-template="jumpToModelLinkIssue"
          />

          <CiChecksBanner
            v-if="isMounted && isLocalMode"
            class="mt-3"
            :scanning="ciScanning"
            :available="ciAvailable"
            :error="ciError"
            :error-count="ciStats?.errorCount ?? 0"
            :hint-count="ciStats?.hintCount ?? 0"
            :checks="ciStats?.checks ?? []"
            :issue-summaries="ciIssueSummaries"
            :hint-summaries="ciHintSummaries"
            @refresh="scanCiChecks(true)"
            @filter-errors="showCiErrors"
            @filter-hints="showCiHints"
            @select-template="jumpToCiIssue"
          />

          <!-- Branch Info and PR Actions -->
          <div v-if="isMounted && selectedRepo && selectedBranch" class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm">
            <!-- Branch Info -->
            <div class="flex items-center gap-3 flex-wrap">
              <a
                :href="`https://github.com/${githubLinkRepo}/tree/${githubLinkBranch}`"
                target="_blank"
                class="flex items-center gap-2 px-3 py-1.5 bg-muted hover:bg-accent rounded-md transition-colors group"
                :title="`View on GitHub: ${githubLinkRepo} @ ${githubLinkBranch}`"
              >
                <svg class="w-4 h-4 text-muted-foreground" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/>
                </svg>
                <span class="font-mono font-medium text-foreground">{{ githubLinkRepo }}</span>
                <span class="text-muted-foreground/70">@</span>
                <span class="font-mono font-semibold text-foreground">{{ githubLinkBranch }}</span>
                <svg class="w-3 h-3 text-muted-foreground group-hover:text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>

              <!-- PR Status Badge -->
              <div v-if="prStatus" class="flex items-center gap-2">
                <!-- Open PR -->
                <a
                  v-if="prStatus.status === 'open'"
                  :href="prStatus.prUrl"
                  target="_blank"
                  class="flex items-center gap-1.5 px-2.5 py-1 bg-green-100 hover:bg-green-200 text-green-800 rounded-md transition-colors"
                >
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M1.5 3.25a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM5 1a1.75 1.75 0 100 3.5A1.75 1.75 0 005 1zM3.25 12a1.75 1.75 0 113.5 0 1.75 1.75 0 01-3.5 0z"/>
                  </svg>
                  <span class="font-medium text-xs">PR #{{ prStatus.prNumber }} Open</span>
                </a>

                <!-- Merged PR -->
                <a
                  v-if="prStatus.status === 'merged'"
                  :href="prStatus.prUrl"
                  target="_blank"
                  class="flex items-center gap-1.5 px-2.5 py-1 bg-purple-100 hover:bg-purple-200 text-purple-800 rounded-md transition-colors"
                >
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M5 3.254V3.25v.005a.75.75 0 110-.005v.004zm.45 1.9a2.25 2.25 0 10-1.95.218v5.256a2.25 2.25 0 101.5 0V7.123A5.735 5.735 0 009.25 9h1.378a2.251 2.251 0 100-1.5H9.25a4.25 4.25 0 01-3.8-2.346zM12.75 9a.75.75 0 100-1.5.75.75 0 000 1.5zm-8.5 4.5a.75.75 0 100-1.5.75.75 0 000 1.5z"/>
                  </svg>
                  <span class="font-medium text-xs">PR #{{ prStatus.prNumber }} Merged</span>
                </a>

                <!-- Closed PR -->
                <a
                  v-if="prStatus.status === 'closed' && !prStatus.isMerged"
                  :href="prStatus.prUrl"
                  target="_blank"
                  class="flex items-center gap-1.5 px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-800 rounded-md transition-colors"
                >
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M3.25 1A2.25 2.25 0 001 3.25v9.5A2.25 2.25 0 003.25 15h9.5A2.25 2.25 0 0015 12.75v-9.5A2.25 2.25 0 0012.75 1h-9.5zm9.5 1.5a.75.75 0 01.75.75v9.5a.75.75 0 01-.75.75h-9.5a.75.75 0 01-.75-.75v-9.5a.75.75 0 01.75-.75h9.5z"/>
                  </svg>
                  <span class="font-medium text-xs">PR #{{ prStatus.prNumber }} Closed</span>
                </a>
              </div>
            </div>

            <!-- PR Action Buttons -->
            <div class="flex items-center gap-2 flex-wrap">
              <!-- Update Branch Button (when PR has new commits) -->
              <Button
                v-if="prNeedsUpdate"
                @click="handleUpdateBranch"
                size="sm"
                variant="default"
                :disabled="isUpdatingBranch"
                class="gap-1.5 text-xs whitespace-nowrap"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {{ isUpdatingBranch ? 'Updating...' : `Update (${prUpdateInfo?.comparison?.aheadBy || 0})` }}
              </Button>

              <!-- Browse PRs Button (requires login) -->
              <Button
                v-if="isMounted && status === 'authenticated'"
                @click="showPRBrowser = true"
                size="sm"
                variant="outline"
                class="gap-1.5 text-xs whitespace-nowrap"
              >
                <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M1.5 3.25a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM5 1a1.75 1.75 0 100 3.5A1.75 1.75 0 005 1zM3.25 12a1.75 1.75 0 113.5 0 1.75 1.75 0 01-3.5 0z"/>
                </svg>
                Browse PRs
              </Button>

              <!-- Create PR Button -->
              <Button
                v-if="isMounted && status === 'authenticated' && !isViewingPR"
                @click="handleCreatePR"
                size="sm"
                variant="outline"
                class="gap-1.5 text-xs whitespace-nowrap"
                :disabled="!shouldShowCreatePR"
                :title="createPRTooltip"
              >
                <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M1.5 3.25a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM5 1a1.75 1.75 0 100 3.5A1.75 1.75 0 005 1zM3.25 12a1.75 1.75 0 113.5 0 1.75 1.75 0 01-3.5 0z"/>
                </svg>
                Create PR
              </Button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Error Banner -->
    <div v-if="errorMessage" class="border-b bg-red-50">
      <div class="container mx-auto px-4 py-3">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div class="flex-1">
            <p class="text-sm text-red-900 font-medium">{{ errorMessage }}</p>
          </div>
          <button
            @click="errorMessage = null"
            class="text-red-600 hover:text-red-800 transition-colors"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- PR Login Required Banner -->
    <div v-if="prId && status !== 'authenticated'" class="border-b border-amber-200/55 bg-amber-100/35 dark:border-amber-900/45 dark:bg-amber-950/[0.14]">
      <div class="container mx-auto px-4 py-3">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-amber-700 dark:text-amber-400/90 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <div class="flex-1">
            <p class="text-sm text-amber-950 dark:text-amber-100 font-medium">Please log in first to view details of PR #{{ prId }}</p>
            <p class="text-xs text-amber-900/85 dark:text-amber-200/80 mt-1">After logging in, you can view the changed files, templates, and detailed information in this PR</p>
          </div>
          <LoginButton />
        </div>
      </div>
    </div>

    <!-- PR Details Banner -->
    <div v-if="prDetails && !prDetailsLoading" class="border-b bg-blue-50">
      <div class="container mx-auto px-4 py-3">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 16 16">
            <path d="M1.5 3.25a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM5 1a1.75 1.75 0 100 3.5A1.75 1.75 0 005 1zM3.25 12a1.75 1.75 0 113.5 0 1.75 1.75 0 01-3.5 0z"/>
          </svg>
          <div class="flex-1 space-y-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-medium text-blue-900">
                Viewing PR #{{ prDetails.pr.number }}:
              </span>
              <a :href="prDetails.pr.url" target="_blank" class="text-sm text-blue-600 hover:text-blue-800 hover:underline font-medium">
                {{ prDetails.pr.title }}
              </a>
              <span
                class="px-2 py-0.5 rounded text-xs font-medium"
                :class="{
                  'bg-green-100 text-green-800': prDetails.pr.state === 'open',
                  'bg-purple-100 text-purple-800': prDetails.pr.merged,
                  'bg-red-100 text-red-800': prDetails.pr.state === 'closed' && !prDetails.pr.merged
                }"
              >
                {{ prDetails.pr.merged ? 'Merged' : prDetails.pr.state }}
              </span>
            </div>
            <div class="flex items-center gap-4 text-xs text-blue-700">
              <span>
                <strong>{{ prDetails.templates.changed.length }}</strong> template{{ prDetails.templates.changed.length !== 1 ? 's' : '' }} changed
              </span>
              <span>
                <strong>{{ prDetails.pr.changedFiles }}</strong> file{{ prDetails.pr.changedFiles !== 1 ? 's' : '' }}
              </span>
              <span class="text-green-700">
                <strong>+{{ prDetails.pr.additions }}</strong>
              </span>
              <span class="text-red-700">
                <strong>-{{ prDetails.pr.deletions }}</strong>
              </span>
              <span>by @{{ prDetails.pr.user.login }}</span>
            </div>
            <div v-if="prDetails.templates.changed.length > 0" class="text-xs text-blue-600">
              Changed templates: {{ prDetails.templates.changed.join(', ') }}
            </div>
          </div>
          <a
            :href="`?${Object.entries(route.query).filter(([k]) => k !== 'pr').map(([k, v]) => `${k}=${v}`).join('&')}`"
            class="text-blue-600 hover:text-blue-800 transition-colors"
            title="Clear PR filter"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </a>
        </div>
      </div>
    </div>

    <!-- Browsing PR Notice Banner (always show when viewing PR branch) -->
    <div v-if="isMounted && isViewingPR && !prNoticeDismissed" class="border-b bg-purple-50 dark:bg-purple-950/45 dark:border-purple-900">
      <div class="container mx-auto px-4 py-3">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-purple-600 dark:text-purple-300 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 16 16">
            <path d="M1.5 3.25a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM5 1a1.75 1.75 0 100 3.5A1.75 1.75 0 005 1zM3.25 12a1.75 1.75 0 113.5 0 1.75 1.75 0 01-3.5 0z"/>
          </svg>
          <div class="flex-1">
            <p class="text-sm text-purple-900 dark:text-purple-100 font-medium">Browsing PR Branch - Read-Only Mode</p>
            <p class="text-xs text-purple-800 dark:text-purple-200/90 mt-1">
              You're viewing a pull request branch <span class="font-mono font-semibold">{{ selectedRepo || 'Comfy-Org/workflow_templates' }}</span> @ <span class="font-mono font-semibold">{{ selectedBranch || 'main' }}</span>.
              Editing is disabled. To make changes, please switch to a branch you have write access to.
            </p>
            <div class="mt-2 flex flex-wrap gap-2">
              <Button
                v-if="canManageTemplates"
                size="sm"
                variant="outline"
                class="h-7 text-xs bg-background/90 dark:bg-purple-950/60 hover:bg-purple-50 dark:hover:bg-purple-900/70"
                @click="scrollToSidebar"
              >
                <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12M8 12h12m-12 5h12M4 7h.01M4 12h.01M4 17h.01" />
                </svg>
                Switch Branch
              </Button>
            </div>
          </div>
          <button @click="prNoticeDismissed = true" class="text-purple-600 hover:text-purple-800 dark:text-purple-300 dark:hover:text-purple-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Permission Notice Banner (only show if no write access to repository at all) -->
    <div v-if="isMounted && status === 'authenticated' && !hasRepoWriteAccess && !isViewingPR && !noticeDismissed" class="border-b bg-blue-50 dark:bg-sky-950/35 dark:border-sky-900">
      <div class="container mx-auto px-4 py-3">
        <div class="flex items-start gap-3">
          <svg class="w-5 h-5 text-blue-600 dark:text-sky-300 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div class="flex-1">
            <p class="text-sm text-blue-900 dark:text-sky-100 font-medium">Read-only mode</p>
            <p class="text-xs text-blue-800 dark:text-sky-200/90 mt-1">
              You're viewing <span class="font-mono font-semibold">{{ selectedRepo || 'Comfy-Org/workflow_templates' }}</span> @ <span class="font-mono font-semibold">{{ selectedBranch || 'main' }}</span> in read-only mode.
              To create or edit templates:
            </p>
            <div class="mt-2 flex flex-wrap gap-2">
              <Button
                v-if="!hasFork"
                size="sm"
                variant="outline"
                class="h-7 text-xs bg-background/90 dark:bg-sky-950/55 hover:bg-blue-50 dark:hover:bg-sky-900/60"
                @click="scrollToSidebar"
              >
                <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
                </svg>
                Fork repository
              </Button>
              <Button
                v-else
                size="sm"
                variant="outline"
                class="h-7 text-xs bg-background/90 dark:bg-sky-950/55 hover:bg-blue-50 dark:hover:bg-sky-900/60"
                @click="scrollToSidebar"
              >
                <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                </svg>
                Switch to your fork
              </Button>
            </div>
          </div>
          <button @click="dismissNotice" class="text-blue-600 hover:text-blue-800 dark:text-sky-300 dark:hover:text-sky-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Main Content with Sidebar -->
    <TemplateMainContent
      :is-mounted="isMounted"
      :categories="categories"
      :all-templates="allTemplates"
      :filtered-templates="filteredTemplates"
      :all-models="allModels"
      :all-tags="allTags"
      v-model:selected-category="selectedCategory"
      v-model:selected-model="selectedModel"
      v-model:selected-tag="selectedTag"
      v-model:selected-runs-on="selectedRunsOn"
      v-model:selected-diff-status="selectedDiffStatus"
      v-model:selected-mode="selectedMode"
      v-model:selected-thumbnail-status="selectedThumbnailStatus"
      v-model:selected-compat-status="selectedCompatStatus"
      v-model:selected-model-link-status="selectedModelLinkStatus"
      v-model:selected-ci-status="selectedCiStatus"
      :node-compat-available="nodeCompatAvailable"
      :show-node-compat-filter="showNodeCompatFilter"
      :show-model-link-filter="showModelLinkFilter"
      :show-ci-filter="showCiFilter"
      :ci-available="ciAvailable"
      :ci-stats="ciFilterStats"
      :ci-scanning="ciScanning"
      :node-compat-stats="nodeCompatStats"
      :node-compat-scanning="nodeCompatScanning"
      :node-compat-error="nodeCompatError"
      :model-link-available="modelLinkAvailable"
      :model-link-stats="modelLinkStats"
      :model-link-scanning="modelLinkScanning"
      :model-link-error="modelLinkError"
      v-model:search-query="searchQuery"
      v-model:sort-by="sortBy"
      :loading="loading"
      :selected-repo="selectedRepo"
      :selected-branch="selectedBranch"
      :diff-stats="diffStats"
      :bundle-diff="bundleDiff"
      :is-main-branch="isOnMainBranch"
      :has-diff-comparison="hasDiffComparison"
      :can-edit-current-repo="canEditCurrentRepo"
      :is-viewing-p-r="isViewingPR"
      :cache-bust="cacheBustTimestamp"
      :commit-sha="latestCommitSha"
      :pr-templates="prDetails?.templates.changed"
      :logo-mapping="logoMapping"
      :creators-data="creatorsData"
      :repo-base-url="repoBaseUrl"
      :is-local-mode="isLocalMode"
      @clear-filters="clearFilters"
      @refresh="refreshTemplates"
      @edit-template="editTemplate"
      @edit-thumbnail-field="openThumbnailFieldEditor"
    />

    <!-- PR Browser Dialog -->
    <PRBrowser
      v-model:open="showPRBrowser"
      :repo="'Comfy-Org/workflow_templates'"
      @switch-branch="handleSwitchToPRBranch"
    />

    <!-- Translation Manager Dialog -->
    <TranslationManager
      v-model:open="showTranslationManager"
    />

    <!-- Tag & Model Manager Dialog -->
    <TagModelManager
      v-if="isMounted"
      v-model:open="showTagModelManager"
      :index-data="categories"
      @saved="refreshTemplates"
    />

    <!-- Creator Manager Modal -->
    <CreatorManager
      v-if="isMounted"
      v-model:open="showCreatorManager"
      :index-data="categories"
      :creators-data="creatorsData"
      @saved="refreshTemplates"
    />

    <!-- Usage Update Modal -->
    <UsageUpdateModal
      v-if="isMounted"
      v-model:open="showUsageUpdateModal"
      :repo="selectedRepo"
      :branch="selectedBranch"
      @updated="handleUsageUpdated"
    />

    <!-- Create PR Modal -->
    <CreatePRModal
      v-if="isMounted"
      v-model:open="showCreatePRModal"
      :default-title="prModalData.title"
      :default-description="prModalData.description"
      :target-repo="prModalData.targetRepo"
      :target-branch="prModalData.targetBranch"
      :head="prModalData.head"
      @created="handlePRCreated"
    />

    <!-- Local Settings Modal -->
    <LocalSettingsModal
      v-if="isMounted"
      v-model:open="showLocalSettings"
      @saved="handleLocalSettingsSaved"
    />

    <!-- Thumbnail Field Editor -->
    <ThumbnailFieldEditor
      v-if="isMounted && thumbnailFieldTemplate"
      v-model:open="showThumbnailFieldEditor"
      :template="thumbnailFieldTemplate"
      :repo="selectedRepo || 'Comfy-Org/workflow_templates'"
      :branch="selectedBranch || 'main'"
      @saved="handleThumbnailFieldSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, onActivated, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import LoginButton from '~/components/LoginButton.vue'
import TemplateCard from '~/components/TemplateCard.vue'
import RepoAndBranchSwitcher from '~/components/RepoAndBranchSwitcher.vue'
import PRBrowser from '~/components/PRBrowser.vue'
import TranslationManager from '~/components/TranslationManager.vue'
import UsageUpdateModal from '~/components/UsageUpdateModal.vue'
import TagModelManager from '~/components/TagModelManager.vue'
import CreatorManager from '~/components/CreatorManager.vue'
import CreatePRModal from '~/components/CreatePRModal.vue'
import TemplateMainContent from '~/components/TemplateMainContent.vue'
import { normalizeTemplateSearchQuery, templateMatchesSearch } from '~/lib/template-search'
import { applyContentLocale } from '~/lib/content-locale-overlay'
import bundleMappingRules from '~/config/bundle-mapping-rules.json'
import LocalSettingsModal from '~/components/LocalSettingsModal.vue'
import ThumbnailFieldEditor from '~/components/ThumbnailFieldEditor.vue'
import LocalModeBanner from '~/components/LocalModeBanner.vue'
import ModelLinkScanBanner from '~/components/ModelLinkScanBanner.vue'
import NoteModelSizeScan from '~/components/NoteModelSizeScan.vue'
import CiChecksBanner from '~/components/CiChecksBanner.vue'
import ContentLocaleSwitcher from '~/components/ContentLocaleSwitcher.vue'

const { status } = useAuth()
const { resolveRepoFileUrl } = useRepoAssets()
const route = useRoute()

// Error message from redirects
const errorMessage = ref<string | null>(null)

// PR query parameter
const prId = computed(() => route.query.pr as string | undefined)
const prDetails = ref<any>(null)
const prDetailsLoading = ref(false)

// GitHub repo and branch management
const {
  selectedRepo,
  selectedBranch,
  hasRepoWriteAccess,
  canEditCurrentRepo,
  canManageTemplates,
  hasFork,
  hasMainRepoAccess,
  branchPermission,
  checkBranchPermission,
  initialize: initializeGitHub,
  isLocalMode,
  githubLinkRepo,
  githubLinkBranch
} = useGitHubRepo()

// Template diff detection
const {
  categoriesWithDiff,
  diffStats,
  bundleDiff,
  templateBundleMap,
  hasDiffComparison,
  isLoading: diffLoading,
  loadCurrentTemplates,
  isMainBranch,
  clearCache
} = useTemplateDiff()

const {
  isAvailable: nodeCompatAvailable,
  showNodeCompatFilter,
  scanStats: nodeCompatStats,
  isScanning: nodeCompatScanning,
  scanError: nodeCompatError,
  getTemplateCompat,
  scanNodeCompat,
  resetScan: resetNodeCompatScan
} = useNodeCompat()

const {
  isAvailable: modelLinkAvailable,
  showModelLinkFilter,
  scanStats: modelLinkStats,
  isScanning: modelLinkScanning,
  scanError: modelLinkError,
  getTemplateModelLinks,
  issueSummaries: modelLinkIssueSummaries,
  warningSummaries: modelLinkWarningSummaries,
  scanModelLinks,
  resetScan: resetModelLinkScan
} = useModelLinkScan()

const {
  isAvailable: ciAvailable,
  showCiFilter,
  scanStats: ciStats,
  isScanning: ciScanning,
  scanError: ciError,
  getTemplateCi,
  issueSummaries: ciIssueSummaries,
  hintSummaries: ciHintSummaries,
  scanCiChecks,
  resetScan: resetCiScan
} = useCiChecks()

const ciFilterStats = computed(() => {
  if (!ciAvailable.value) return null
  let errors = 0
  let hints = 0
  let passing = 0
  for (const template of allTemplates.value) {
    const bucket = getTemplateCi(template.name)
    if (bucket?.errors.length) errors += 1
    else if (bucket?.hints.length) hints += 1
    else passing += 1
  }
  return { errors, hints, passing }
})

const {
  contentLocale,
  availableLocales,
  translatedCategories,
  translationsLoading,
  loadTranslations,
  resetTranslations
} = useContentLocale()

const handleLocalSettingsSaved = () => {
  resetNodeCompatScan()
  resetModelLinkScan()
  resetCiScan()
  if (isLocalMode.value) {
    void scanNodeCompat(true)
    void scanModelLinks()
    void scanCiChecks(true)
  }
}

// State
const loading = ref(true)
const searchQuery = useLocalStorage('tmgr_searchQuery', '')
const selectedCategory = useLocalStorage('tmgr_selectedCategory', 'all')
const selectedModel = useLocalStorage('tmgr_selectedModel', 'all')
const selectedTag = useLocalStorage('tmgr_selectedTag', 'all')
const selectedRunsOn = useLocalStorage('tmgr_selectedRunsOn', 'all') // all, api, opensource
const selectedDiffStatus = useLocalStorage('tmgr_selectedDiffStatus', 'all') // all, changed (new+modified), new, modified, deleted, unchanged
const selectedMode = useLocalStorage('tmgr_selectedMode', 'all') // all, app, normal
const selectedThumbnailStatus = useLocalStorage('tmgr_selectedThumbnailStatus', 'all') // all, missing
const selectedCompatStatus = useLocalStorage('tmgr_selectedCompatStatus', 'all') // all, ok, warning
const selectedModelLinkStatus = useLocalStorage('tmgr_selectedModelLinkStatus', 'all') // all, ok, error
const selectedCiStatus = useLocalStorage('tmgr_selectedCiStatus', 'all') // all, errors, hints, ok
const sortBy = useLocalStorage('tmgr_sortBy', 'latest')
const noticeDismissed = ref(false)
const showTranslationManager = ref(false)
const showUsageUpdateModal = ref(false)
const showTagModelManager = ref(false)
const showCreatePRModal = ref(false)
const showLocalSettings = ref(false)
const showCreatorManager = ref(false)
const prNoticeDismissed = ref(false)
const isMounted = ref(false) // Track if component is mounted (client-side only)
const showThumbnailFieldEditor = ref(false)
const thumbnailFieldTemplate = ref<any>(null)

// Logo configuration
const logoMapping = ref<Record<string, string>>({})

// Creators data
const creatorsData = ref<Record<string, { displayName: string; handle: string; avatarUrl: string; summary?: string; social?: string | string[] }>>({})

// PR Status
const prStatus = ref<any>(null)
const showPRBrowser = ref(false)

// Create PR Modal data
const prModalData = ref({
  title: '',
  description: '',
  targetRepo: 'Comfy-Org/workflow_templates',
  targetBranch: 'main',
  head: ''
})

// PR Update Status
const prUpdateInfo = ref<any>(null)
const isUpdatingBranch = ref(false)

// Track if we're viewing a PR branch (for browsing PRs)
const viewingPRBranch = ref<string | null>(null)

// Load templates from selected repository and branch
// Load logo configuration
const loadLogoConfiguration = async (owner: string, repo: string, branch: string) => {
  try {
    const logoUrl = resolveRepoFileUrl(owner, repo, branch, 'templates/index_logo.json', { cacheBust: true })
    const logoResponse = await fetch(logoUrl)
    if (logoResponse.ok) {
      const logoData = await logoResponse.json()
      logoMapping.value = logoData
      console.log('[Index] Loaded logo providers:', Object.keys(logoData).length)
    }
  } catch (err) {
    console.warn('[Index] Failed to load index_logo.json:', err)
    // Not critical, just means no logos will be displayed
    logoMapping.value = {}
  }
}

// Load creators data from site/creators.json
const loadCreatorsData = async (owner: string, repo: string, branch: string) => {
  try {
    const creatorsUrl = resolveRepoFileUrl(owner, repo, branch, 'site/creators.json', { cacheBust: true })
    const response = await fetch(creatorsUrl)
    if (response.ok) {
      creatorsData.value = await response.json()
      console.log('[Index] Loaded creators:', Object.keys(creatorsData.value).length)
    }
  } catch (err) {
    console.warn('[Index] Failed to load creators.json:', err)
    creatorsData.value = {}
  }
}

/** Match displayed templates source: compare only when browsing a PR baseline. */
const resolveContentLocaleAtRef = (): 'working-tree' | 'compare' => {
  return isViewingPR.value ? 'compare' : 'working-tree'
}

const refreshContentLocale = async (owner: string, repo: string, branch: string) => {
  if (contentLocale.value === 'en') {
    resetTranslations()
    return
  }
  await loadTranslations(owner, repo, branch, resolveContentLocaleAtRef())
}

const loadTemplates = async (owner: string, repo: string, branch: string, forceRefresh = false) => {
  console.log(`[LoadTemplates] Loading from ${owner}/${repo}/${branch}`, forceRefresh ? '(force refresh)' : '')
  loading.value = true
  try {
    // Templates first — unblock UI as soon as index.json is available
    await loadCurrentTemplates(owner, repo, branch, forceRefresh)

    if (status.value === 'authenticated' && !isLocalMode.value) {
      await checkBranchPermission(owner, repo, branch)
    }

    // Logo/creators are optional — never block the template grid
    void Promise.all([
      loadLogoConfiguration(owner, repo, branch),
      loadCreatorsData(owner, repo, branch)
    ])

    // Content-locale overlay (skip fetch when English)
    void refreshContentLocale(owner, repo, branch)

    console.log('[LoadTemplates] Templates loaded successfully')
    console.log('[LoadTemplates] Categories with diff:', categoriesWithDiff.value?.length || 0)
    console.log('[LoadTemplates] Diff stats:', diffStats.value)
    console.log('[LoadTemplates] Branch permission:', branchPermission.value)
  } catch (error) {
    console.error('[LoadTemplates] Failed to load templates:', error)
  } finally {
    loading.value = false
    // Local scans (deprecated nodes, model/note checks) refresh the badges in the
    // background — never keep the template grid blocked on them.
    if (isLocalMode.value) {
      void Promise.all([scanNodeCompat(), scanModelLinks(), scanCiChecks()])
    }
  }
}

// Track page visibility for smart refresh
const lastVisitTime = ref(Date.now())

// Cache-busting timestamp (updated when we force refresh)
// We use commit SHA for better CDN cache busting
const cacheBustTimestamp = ref<number | undefined>(undefined)
const latestCommitSha = ref<string | undefined>(undefined)

// Fetch latest commit SHA for cache busting
const fetchLatestCommitSha = async (owner: string, repo: string, branch: string) => {
  try {
    if (status.value === 'authenticated') {
      // Use GitHub API with authentication
      const response = await $fetch(`/api/github/latest-commit`, {
        query: { owner, repo, branch }
      })
      return response.sha
    } else {
      // Fallback to public GitHub API
      const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${branch}`)
      if (response.ok) {
        const data = await response.json()
        return data.sha
      }
    }
  } catch (error) {
    console.error('[fetchLatestCommitSha] Failed to fetch commit SHA:', error)
  }
  return undefined
}

// Initial load - initialize GitHub and load templates
onMounted(async () => {
  // Check for error messages from redirects
  if (route.query.error === 'no_permission_create') {
    errorMessage.value = 'Cannot create templates on this branch. You need write access to create templates.'
    // Clear error message after 8 seconds
    setTimeout(() => {
      errorMessage.value = null
      // Clean up URL
      navigateTo('/', { replace: true })
    }, 8000)
  } else if (route.query.error === 'no_permission_edit') {
    errorMessage.value = 'Cannot edit templates on this branch. You need write access to edit templates.'
    // Clear error message after 8 seconds
    setTimeout(() => {
      errorMessage.value = null
      // Clean up URL
      navigateTo('/', { replace: true })
    }, 8000)
  }

  // Mark as mounted to enable client-only rendering
  isMounted.value = true

  // Initialize repo/branch management (local clone or GitHub)
  await initializeGitHub()

  // Check if we just saved a template (force refresh if so)
  let forceRefresh = false
  if (process.client && sessionStorage.getItem('template_just_saved') === 'true') {
    console.log('[Homepage] Detected recent template save, forcing refresh')
    forceRefresh = true
    sessionStorage.removeItem('template_just_saved')
  }

  // Load templates from selected repo/branch (or default to main)
  const repo = selectedRepo.value || 'Comfy-Org/workflow_templates'
  const branch = selectedBranch.value || 'main'
  const [owner, name] = repo.split('/')

  if (forceRefresh) {
    // Clear cache before loading
    clearCache(owner, name, branch)
    // Fetch latest commit SHA for stronger CDN cache busting
    const sha = await fetchLatestCommitSha(owner, name, branch)
    if (sha) {
      latestCommitSha.value = sha
      cacheBustTimestamp.value = Date.now() // Also set timestamp as fallback
      console.log('[Homepage] Using commit SHA for cache bust:', sha.substring(0, 8))
    } else {
      cacheBustTimestamp.value = Date.now() // Fallback to timestamp
    }
  }

  await loadTemplates(owner, name, branch, forceRefresh)

  // Check PR status after loading templates
  if (status.value === 'authenticated') {
    await checkPRStatus()
  }

  // Listen for page visibility changes (user returns to this page)
  if (process.client) {
    document.addEventListener('visibilitychange', handleVisibilityChange)
    // Listen for open-local-settings event from template cards
    window.addEventListener('open-local-settings', () => {
      showLocalSettings.value = true
    })
  }
})

// Clean up event listener
onBeforeUnmount(() => {
  if (process.client) {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    window.removeEventListener('open-local-settings', () => {})
  }
})

// Handle component activation (when kept-alive component is reused)
onActivated(async () => {
  console.log('[onActivated] Component activated, checking for template_just_saved flag')

  // Check if template was just saved
  if (process.client && sessionStorage.getItem('template_just_saved') === 'true') {
    console.log('[onActivated] Template just saved - forcing cache refresh')
    sessionStorage.removeItem('template_just_saved')

    if (selectedRepo.value && selectedBranch.value) {
      const [owner, name] = selectedRepo.value.split('/')
      // Clear cache for this specific repo/branch before refreshing
      clearCache(owner, name, selectedBranch.value)
      // Fetch latest commit SHA for stronger CDN cache busting
      const sha = await fetchLatestCommitSha(owner, name, selectedBranch.value)
      if (sha) {
        latestCommitSha.value = sha
        cacheBustTimestamp.value = Date.now()
        console.log('[onActivated] Using commit SHA for cache bust:', sha.substring(0, 8))
      } else {
        cacheBustTimestamp.value = Date.now()
      }
      await loadTemplates(owner, name, selectedBranch.value, true) // Force refresh
      // Also refresh PR status
      if (status.value === 'authenticated') {
        await checkPRStatus()
      }
    }
  } else if (isLocalMode.value) {
    await Promise.all([scanModelLinks(), scanCiChecks()])
  }
})

// Handle page becoming visible again (user returned from edit page)
const handleVisibilityChange = async () => {
  if (document.visibilityState === 'visible') {
    const timeSinceLastVisit = Date.now() - lastVisitTime.value

    // Check if template was just saved (even if returned quickly)
    const justSaved = process.client && sessionStorage.getItem('template_just_saved') === 'true'
    if (justSaved) {
      console.log('[Page Visible] Template just saved - forcing cache refresh')
      sessionStorage.removeItem('template_just_saved')
    }

    // Only refresh when a template was just saved, not on every tab switch
    if (justSaved) {
      console.log('[Page Visible] User returned after saving - refreshing data')

      if (selectedRepo.value && selectedBranch.value) {
        const [owner, name] = selectedRepo.value.split('/')
        // Clear cache for this specific repo/branch before refreshing
        clearCache(owner, name, selectedBranch.value)
        // Fetch latest commit SHA for stronger CDN cache busting
        const sha = await fetchLatestCommitSha(owner, name, selectedBranch.value)
        if (sha) {
          latestCommitSha.value = sha
          cacheBustTimestamp.value = Date.now()
          console.log('[Page Visible] Using commit SHA for cache bust:', sha.substring(0, 8))
        } else {
          cacheBustTimestamp.value = Date.now()
        }
        await loadTemplates(owner, name, selectedBranch.value, true) // Force refresh
        // Also refresh PR status
        if (status.value === 'authenticated') {
          await checkPRStatus()
        }
      }
    }

  }
}

// Watch for authentication status changes
watch(status, async (newStatus) => {
  if (newStatus === 'authenticated') {
    await initializeGitHub()
    await checkPRStatus()
  }
})

// Watch for repository or branch changes
watch([selectedRepo, selectedBranch], ([repo, branch], [oldRepo, oldBranch]) => {
  console.log('[Watch] Branch changed:', { oldRepo, oldBranch, repo, branch })

  // If user manually switches branch (not through PR browser), clear PR browsing mode
  const currentKey = `${repo}/${branch}`
  if (viewingPRBranch.value && viewingPRBranch.value !== currentKey) {
    console.log('[Watch] User manually switched branch, clearing PR browsing mode')
    viewingPRBranch.value = null
    prNoticeDismissed.value = false
  }

  if (repo && branch) {
    const [owner, name] = repo.split('/')
    console.log('[Watch] Loading templates for:', owner, name, branch)
    loadTemplates(owner, name, branch)
  }
}, { immediate: false })

// Manual refresh function (force refresh from API)
const refreshTemplates = async () => {
  if (selectedRepo.value && selectedBranch.value) {
    const [owner, name] = selectedRepo.value.split('/')
    console.log('[Manual Refresh] Clearing cache and reloading templates from:', owner, name, selectedBranch.value)
    // Clear cache first to ensure fresh data
    clearCache(owner, name, selectedBranch.value)
    // Fetch latest commit SHA for stronger CDN cache busting
    const sha = await fetchLatestCommitSha(owner, name, selectedBranch.value)
    if (sha) {
      latestCommitSha.value = sha
      cacheBustTimestamp.value = Date.now()
      console.log('[Manual Refresh] Using commit SHA for cache bust:', sha.substring(0, 8))
    } else {
      cacheBustTimestamp.value = Date.now()
    }
    await loadTemplates(owner, name, selectedBranch.value, true) // Force refresh
  }
}

// Handle usage data updated
const handleUsageUpdated = async () => {
  console.log('[Usage Update] Templates updated, refreshing data...')
  await refreshTemplates()
}

// Load PR details when prId is provided
const loadPRDetails = async (prNumber: string) => {
  if (!prNumber) return

  // Only load if authenticated
  if (status.value !== 'authenticated') {
    console.log('[PR Details] Skipping load - user not authenticated')
    prDetails.value = null
    return
  }

  prDetailsLoading.value = true
  try {
    const [owner, repo] = 'Comfy-Org/workflow_templates'.split('/')
    const response = await $fetch('/api/github/pr/details', {
      query: {
        owner,
        repo,
        prNumber
      }
    })

    if (response.success) {
      prDetails.value = response
      console.log('[PR Details] Loaded PR #' + prNumber, response)
    }
  } catch (error: any) {
    console.error('[PR Details] Error loading PR:', error)
    prDetails.value = null
  } finally {
    prDetailsLoading.value = false
  }
}

// Watch for PR ID changes and auth status
watch([prId, status], ([newPrId, newStatus]) => {
  if (newPrId && newStatus === 'authenticated') {
    loadPRDetails(newPrId)
  } else {
    prDetails.value = null
  }
}, { immediate: true })

// Check if we're viewing a PR branch (browsing mode, editing disabled)
const isViewingPR = computed(() => {
  return viewingPRBranch.value !== null
})

// Computed — overlay translated display fields when a non-English locale is selected
const categories = computed<any[]>(() => {
  const base = (categoriesWithDiff.value || []) as any[]
  if (contentLocale.value === 'en' || !translatedCategories.value) {
    return base
  }
  return applyContentLocale(base, translatedCategories.value) as any[]
})

// Category/tag filters are keyed by localized strings — reset on locale change
watch(contentLocale, async (lang, prev) => {
  if (lang === prev) return
  selectedCategory.value = 'all'
  selectedTag.value = 'all'

  if (!selectedRepo.value || !selectedBranch.value) return
  const [owner, name] = selectedRepo.value.split('/')
  await refreshContentLocale(owner, name, selectedBranch.value)
})

// Repo base URL for logos
const repoBaseUrl = computed(() => {
  const repo = selectedRepo.value || 'Comfy-Org/workflow_templates'
  const branch = selectedBranch.value || 'main'
  if (isLocalMode.value) {
    return ''
  }
  return `https://raw.githubusercontent.com/${repo}/${branch}/templates`
})

const categoryTitle = computed(() => {
  const cat = categories.value.find(c => c.title === selectedCategory.value)
  return cat?.title || ''
})

const isOnMainBranch = computed(() => {
  const repo = selectedRepo.value || 'Comfy-Org/workflow_templates'
  const branch = selectedBranch.value || 'main'
  const [owner, name] = repo.split('/')
  return isMainBranch(owner, name, branch)
})

const bundleLabelById = (bundleId: string) =>
  bundleMappingRules.bundles?.[bundleId as keyof typeof bundleMappingRules.bundles]?.label || bundleId

const isTemplateBundleAffected = (templateName: string) => {
  if (!bundleDiff.value?.changedBundleCount) return false
  return bundleDiff.value.bundles.some(bundle => {
    if (!bundle.hasChanges || bundle.frozen) return false
    return (
      bundle.addedTemplates.includes(templateName)
      || bundle.removedTemplates.includes(templateName)
      || bundle.contentChangedTemplates.some(t => t.name === templateName)
    )
  })
}

const allTemplates = computed(() => {
  const templates: any[] = []
  categories.value.forEach((category: any) => {
    category.templates?.forEach((template: any) => {
      const bundleId = templateBundleMap.value.get(template.name) || null
      const enrichedTemplate = {
        ...template,
        categoryTitle: category.title,
        bundleId,
        bundleLabel: bundleId ? bundleLabelById(bundleId) : null,
        bundleNeedsPublish: isTemplateBundleAffected(template.name)
      }
      templates.push(enrichedTemplate)
    })
  })

  return templates
})

const allModels = computed(() => {
  const models = new Set<string>()
  allTemplates.value.forEach(t => {
    if (t.models && Array.isArray(t.models)) {
      t.models.forEach((model: string) => models.add(model))
    }
  })
  return Array.from(models).sort()
})

const allTags = computed(() => {
  const tags = new Set<string>()
  allTemplates.value.forEach(t => {
    if (t.tags && Array.isArray(t.tags)) {
      t.tags.forEach((tag: string) => tags.add(tag))
    }
  })
  return Array.from(tags).sort()
})

const filteredTemplates = computed(() => {
  let templates = allTemplates.value

  // Filter by search (global — ignores sidebar category while searching)
  const activeSearch = normalizeTemplateSearchQuery(searchQuery.value)
  if (activeSearch) {
    templates = templates.filter(t => templateMatchesSearch(t, searchQuery.value))
  }

  // Filter by category (only when not searching)
  if (!activeSearch && selectedCategory.value !== 'all') {
    templates = templates.filter(t => t.categoryTitle === selectedCategory.value)
  }

  // Filter by model
  if (selectedModel.value !== 'all') {
    templates = templates.filter(t =>
      t.models && Array.isArray(t.models) && t.models.includes(selectedModel.value)
    )
  }

  // Filter by tag
  if (selectedTag.value !== 'all') {
    templates = templates.filter(t =>
      t.tags && Array.isArray(t.tags) && t.tags.includes(selectedTag.value)
    )
  }

  // Filter by runs on (API vs Open Source)
  if (selectedRunsOn.value === 'api') {
    templates = templates.filter(t => t.openSource === false)
  } else if (selectedRunsOn.value === 'opensource') {
    templates = templates.filter(t => t.openSource !== false)
  }

  // Filter by diff status
  if (selectedDiffStatus.value === 'changed') {
    // Combined filter: templates that are new or modified compared to main
    templates = templates.filter(t => t.diffStatus === 'new' || t.diffStatus === 'modified')
  } else if (selectedDiffStatus.value !== 'all') {
    templates = templates.filter(t => t.diffStatus === selectedDiffStatus.value)
  }

  // Filter by thumbnail status
  if (selectedThumbnailStatus.value === 'missing') {
    templates = templates.filter(t => !t.thumbnail?.length)
  }

  // Filter by deprecated nodes (local ComfyUI scan)
  if (nodeCompatAvailable.value && selectedCompatStatus.value !== 'all') {
    templates = templates.filter((t) => {
      const compat = getTemplateCompat(t.name)
      if (!compat) return selectedCompatStatus.value === 'ok'
      return compat.status === selectedCompatStatus.value
    })
  }

  if (modelLinkAvailable.value && selectedModelLinkStatus.value !== 'all') {
    templates = templates.filter((t) => {
      const modelLinks = getTemplateModelLinks(t.name)
      if (!modelLinks) return selectedModelLinkStatus.value === 'ok'
      return modelLinks.status === selectedModelLinkStatus.value
    })
  }

  if (ciAvailable.value && selectedCiStatus.value !== 'all') {
    templates = templates.filter((t) => {
      const bucket = getTemplateCi(t.name)
      const hasErrors = Boolean(bucket?.errors.length)
      const hasHints = Boolean(bucket?.hints.length)
      if (selectedCiStatus.value === 'errors') return hasErrors
      if (selectedCiStatus.value === 'hints') return !hasErrors && hasHints
      if (selectedCiStatus.value === 'ok') return !hasErrors && !hasHints
      return true
    })
  }

  // Filter by mode (app vs normal)
  if (selectedMode.value === 'app') {
    templates = templates.filter(t => t.name?.endsWith('.app'))
  } else if (selectedMode.value === 'normal') {
    templates = templates.filter(t => !t.name?.endsWith('.app'))
  }

  // Sort
  if (sortBy.value === 'default') {
    // Keep natural order from index.json (preserves the order from your branch)
    console.log('[filteredTemplates] Using default order from index.json. First 5 templates:',
      templates.slice(0, 5).map(t => t.name))
  } else if (sortBy.value === 'latest') {
    templates.sort((a, b) => {
      const dateA = new Date(a.date || 0).getTime()
      const dateB = new Date(b.date || 0).getTime()
      return dateB - dateA
    })
  } else if (sortBy.value === 'oldest') {
    templates.sort((a, b) => {
      const dateA = new Date(a.date || 0).getTime()
      const dateB = new Date(b.date || 0).getTime()
      return dateA - dateB
    })
  } else if (sortBy.value === 'usage') {
    templates.sort((a, b) => {
      const usageA = a.usage || 0
      const usageB = b.usage || 0
      return usageB - usageA
    })
  } else if (sortBy.value === 'name') {
    templates.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }

  return templates
})

// Note: displayCategories and getCategoryTemplates are no longer used
// since we now always show a flat grid for proper sorting functionality
// Keeping these commented out in case we want to restore category grouping in the future

// const displayCategories = computed(() => {
//   if (selectedCategory.value !== 'all') {
//     return categories.value.filter((c: any) => c.title === selectedCategory.value)
//   }
//
//   // Filter categories that have matching templates
//   return categories.value.filter((c: any) => {
//     return getCategoryTemplates(c).length > 0
//   })
// })

// const getCategoryTemplates = (category: any) => {
//   return filteredTemplates.value.filter(t => t.categoryTitle === category.title)
// }

// Methods
const showModelLinkIssues = () => {
  selectedModelLinkStatus.value = 'error'
  searchQuery.value = ''
}

const showModelLinkWarnings = () => {
  selectedModelLinkStatus.value = 'warning'
  searchQuery.value = ''
}

const jumpToModelLinkIssue = (templateName: string) => {
  const status = getTemplateModelLinks(templateName)?.status
  selectedModelLinkStatus.value = status === 'warning' ? 'warning' : 'error'
  searchQuery.value = templateName
}

const showCiErrors = () => {
  selectedCiStatus.value = 'errors'
  searchQuery.value = ''
}

const showCiHints = () => {
  selectedCiStatus.value = 'hints'
  searchQuery.value = ''
}

const jumpToCiIssue = (templateName: string) => {
  const bucket = getTemplateCi(templateName)
  selectedCiStatus.value = bucket?.errors.length ? 'errors' : 'hints'
  searchQuery.value = templateName
}

const clearFilters = () => {
  selectedModel.value = 'all'
  selectedTag.value = 'all'
  selectedRunsOn.value = 'all'
  selectedDiffStatus.value = 'all'
  selectedMode.value = 'all'
  selectedThumbnailStatus.value = 'all'
  selectedCompatStatus.value = 'all'
  selectedModelLinkStatus.value = 'all'
  selectedCiStatus.value = 'all'
  searchQuery.value = ''
}

const editTemplate = (template: any) => {
  if (!canManageTemplates.value) {
    alert('Please sign in to edit templates')
    return
  }
  navigateTo(`/admin/edit/${template.name}`)
}

const openThumbnailFieldEditor = (template: any) => {
  thumbnailFieldTemplate.value = template
  showThumbnailFieldEditor.value = true
}

const handleThumbnailFieldSaved = (updatedTemplate: any) => {
  // Update the template in-place so the badge disappears without a full reload
  for (const category of categories.value) {
    const t = category.templates?.find((t: any) => t.name === updatedTemplate.name)
    if (t) {
      t.thumbnail = updatedTemplate.thumbnail
      break
    }
  }
}

const scrollToSidebar = () => {
  const sidebar = document.getElementById('sidebar')
  if (sidebar) {
    sidebar.scrollIntoView({ behavior: 'smooth', block: 'start' })
    // Highlight the sidebar briefly
    sidebar.classList.add('ring-2', 'ring-blue-500', 'rounded-lg')
    setTimeout(() => {
      sidebar.classList.remove('ring-2', 'ring-blue-500', 'rounded-lg')
    }, 2000)
  }
}

const dismissNotice = () => {
  noticeDismissed.value = true
}

// PR Status Management
const checkPRStatus = async () => {
  if (status.value !== 'authenticated' || !selectedRepo.value || !selectedBranch.value) {
    prStatus.value = null
    prUpdateInfo.value = null
    return
  }

  try {
    const [owner, repo] = selectedRepo.value.split('/')
    const response = await $fetch('/api/github/pr/check', {
      query: {
        owner,
        repo,
        branch: selectedBranch.value
      }
    })
    prStatus.value = response
    console.log('[PR Status]', response)

    // If PR exists and is open, check if it needs update
    if (response.hasPR && response.status === 'open' && response.prNumber) {
      await checkPRNeedsUpdate(response.prNumber)
    } else {
      prUpdateInfo.value = null
    }
  } catch (error) {
    console.error('[PR Status] Failed to check:', error)
    prStatus.value = null
    prUpdateInfo.value = null
  }
}

// Check if PR needs update (has new commits)
const checkPRNeedsUpdate = async (prNumber: number) => {
  if (!selectedRepo.value || !selectedBranch.value) {
    prUpdateInfo.value = null
    return
  }

  try {
    const [owner, repo] = selectedRepo.value.split('/')
    const response = await $fetch('/api/github/pr/needs-update', {
      query: {
        owner,
        repo,
        branch: selectedBranch.value,
        pr_number: prNumber
      }
    })
    prUpdateInfo.value = response
    console.log('[PR Needs Update]', response)
  } catch (error) {
    console.error('[PR Needs Update] Failed to check:', error)
    prUpdateInfo.value = null
  }
}

// Computed: should show "Update Branch" button
const prNeedsUpdate = computed(() => {
  return prUpdateInfo.value?.needsUpdate && prUpdateInfo.value?.comparison?.aheadBy > 0
})

// Determine if we should show "Create PR" button
const shouldShowCreatePR = computed(() => {
  if (!selectedRepo.value || !selectedBranch.value) return false

  // Don't show if on main branch
  if (selectedBranch.value === 'main') return false

  // Don't show if PR already exists (open, merged, or closed)
  if (prStatus.value && prStatus.value.hasPR) return false

  // Only show if user has write access to the current repo/branch
  if (!canEditCurrentRepo.value) return false

  // Allow PR creation as long as above conditions are met
  // GitHub will handle validation if there are no commits to merge
  return true
})

// Tooltip message for Create PR button
const createPRTooltip = computed(() => {
  if (!selectedRepo.value || !selectedBranch.value) {
    return 'Select a repository and branch first'
  }

  if (selectedBranch.value === 'main') {
    return 'Cannot create PR from main branch - create a new branch first'
  }

  if (prStatus.value && prStatus.value.hasPR) {
    return `PR already exists for this branch (${prStatus.value.status})`
  }

  if (!canEditCurrentRepo.value) {
    return 'No write access to this branch'
  }

  // Show template changes info if available
  const hasTemplateChanges = diffStats.value.new > 0 || diffStats.value.modified > 0 || diffStats.value.deleted > 0
  if (hasTemplateChanges) {
    const changes = []
    if (diffStats.value.new > 0) changes.push(`${diffStats.value.new} new`)
    if (diffStats.value.modified > 0) changes.push(`${diffStats.value.modified} modified`)
    if (diffStats.value.deleted > 0) changes.push(`${diffStats.value.deleted} deleted`)
    return `Create PR with template changes: ${changes.join(', ')}`
  }

  return 'Create a pull request for this branch'
})

const handleCreatePR = () => {
  const { data: session } = useAuth()
  const username = session.value?.user?.login

  if (!username || !selectedRepo.value || !selectedBranch.value) {
    alert('Missing required information to create PR')
    return
  }

  // Determine the target repository (main repo)
  const targetRepo = 'Comfy-Org/workflow_templates'
  const [targetOwner, targetRepoName] = targetRepo.split('/')

  // Determine the head (source branch)
  const [currentOwner, currentRepoName] = selectedRepo.value.split('/')
  const head = currentOwner === targetOwner
    ? selectedBranch.value  // Same repo, just branch name
    : `${currentOwner}:${selectedBranch.value}` // Fork, need owner:branch format

  // Generate PR title based on diff stats
  let title = `Update templates from ${selectedBranch.value}`
  if (diffStats.value.new > 0 || diffStats.value.modified > 0) {
    const parts = []
    if (diffStats.value.new > 0) parts.push(`${diffStats.value.new} new`)
    if (diffStats.value.modified > 0) parts.push(`${diffStats.value.modified} modified`)
    if (diffStats.value.deleted > 0) parts.push(`${diffStats.value.deleted} deleted`)
    title = `Update templates: ${parts.join(', ')}`
  }

  // Get lists of changed templates by status
  const newTemplates: string[] = []
  const modifiedTemplates: string[] = []
  const deletedTemplates: string[] = []

  categories.value.forEach((category: any) => {
    category.templates?.forEach((template: any) => {
      if (template.diffStatus === 'new') {
        newTemplates.push(template.name)
      } else if (template.diffStatus === 'modified') {
        modifiedTemplates.push(template.name)
      } else if (template.diffStatus === 'deleted') {
        deletedTemplates.push(template.name)
      }
    })
  })

  // Generate PR body with file lists
  let body = `## Changes Summary\n\n`

  if (diffStats.value.new > 0) {
    body += `### ✨ New Templates (${diffStats.value.new})\n\n`
    newTemplates.forEach(name => {
      body += `- \`${name}\`\n`
    })
    body += '\n'
  }

  if (diffStats.value.modified > 0) {
    body += `### ✏️ Modified Templates (${diffStats.value.modified})\n\n`
    modifiedTemplates.forEach(name => {
      body += `- \`${name}\`\n`
    })
    body += '\n'
  }

  if (diffStats.value.deleted > 0) {
    body += `### 🗑️ Deleted Templates (${diffStats.value.deleted})\n\n`
    deletedTemplates.forEach(name => {
      body += `- \`${name}\`\n`
    })
    body += '\n'
  }

  if (bundleDiff.value?.changedBundleCount) {
    body += `### 📦 PyPI Bundles to Republish (${bundleDiff.value.changedBundleCount})\n\n`
    body += `Compared to \`Comfy-Org/workflow_templates@main\`:\n\n`
    bundleDiff.value.bundles
      .filter(bundle => bundle.hasChanges)
      .forEach(bundle => {
        body += `- **${bundle.label}** (\`${bundle.id}\`)`
        if (bundle.pypiPackage) body += ` → \`${bundle.pypiPackage}\``
        body += '\n'
        if (bundle.addedTemplates.length) {
          body += `  - Added: ${bundle.addedTemplates.map(n => `\`${n}\``).join(', ')}\n`
        }
        if (bundle.removedTemplates.length) {
          body += `  - Removed: ${bundle.removedTemplates.map(n => `\`${n}\``).join(', ')}\n`
        }
        if (bundle.contentChangedTemplates.length) {
          body += `  - Content changed: ${bundle.contentChangedTemplates.map(t => `\`${t.name}\` (${t.status})`).join(', ')}\n`
        }
      })
    body += '\n'
  }

  body += `## Details

This PR contains updates to the ComfyUI workflow templates.

---

📝 Created via [ComfyUI Template Manager](${window.location.origin})
Branch: \`${selectedBranch.value}\`
Repository: \`${selectedRepo.value}\``

  // Set modal data and open modal
  prModalData.value = {
    title,
    description: body,
    targetRepo,
    targetBranch: 'main',
    head
  }
  showCreatePRModal.value = true
}

// Handle PR created from modal
const handlePRCreated = async (pr: any) => {
  try {
    // Update PR description to add view link
    const viewLink = `${window.location.origin}/?pr=${pr.number}`
    const updatedBody = `${pr.body || prModalData.value.description}

---

📊 **View changes in Template Manager:** ${viewLink}`

    const [owner, repo] = prModalData.value.targetRepo.split('/')

    // Call update API to add the link
    await $fetch('/api/github/pr/update', {
      method: 'POST',
      body: {
        owner,
        repo,
        prNumber: pr.number,
        description: updatedBody
      }
    })

    console.log('[PR Created] Added view link to PR description')
  } catch (error) {
    console.error('[PR Created] Failed to update PR description:', error)
    // Don't fail the whole process if update fails
  }

  alert(`Pull request created successfully!\n\nPR #${pr.number}: ${pr.title}`)

  // Refresh PR status
  await checkPRStatus()

  // Open GitHub PR in new tab
  window.open(pr.url, '_blank')
}

// Handle Update Branch (pull new commits from PR)
const handleUpdateBranch = async () => {
  if (isUpdatingBranch.value || !prUpdateInfo.value?.prHeadSha) return

  if (!selectedRepo.value || !selectedBranch.value) {
    alert('Missing repository or branch information')
    return
  }

  const commitCount = prUpdateInfo.value.comparison?.aheadBy || 0
  const confirmed = confirm(
    `This will update your local branch with ${commitCount} new commit${commitCount !== 1 ? 's' : ''} from the PR.\n\n` +
    `Are you sure you want to continue?`
  )

  if (!confirmed) return

  isUpdatingBranch.value = true

  try {
    const [owner, repo] = selectedRepo.value.split('/')

    const response = await $fetch('/api/github/branch/update-from-pr', {
      method: 'POST',
      body: {
        owner,
        repo,
        branch: selectedBranch.value,
        targetSha: prUpdateInfo.value.prHeadSha
      }
    })

    if (response.success) {
      alert(`Branch updated successfully!\n\nYour branch is now up to date with the PR.`)

      // Refresh templates and PR status
      if (selectedRepo.value && selectedBranch.value) {
        const [owner, name] = selectedRepo.value.split('/')
        clearCache(owner, name, selectedBranch.value)
        // Fetch latest commit SHA for stronger CDN cache busting
        const sha = await fetchLatestCommitSha(owner, name, selectedBranch.value)
        if (sha) {
          latestCommitSha.value = sha
          cacheBustTimestamp.value = Date.now()
          console.log('[Update Branch] Using commit SHA for cache bust:', sha.substring(0, 8))
        } else {
          cacheBustTimestamp.value = Date.now()
        }
        await loadTemplates(owner, name, selectedBranch.value, true)
      }
      await checkPRStatus()
    }
  } catch (error: any) {
    console.error('[Update Branch] Error:', error)
    const message = error.data?.message || error.message || 'Failed to update branch'
    alert(`Error: ${message}\n\nThis might happen if there are conflicts. Please update your branch manually on GitHub.`)
  } finally {
    isUpdatingBranch.value = false
  }
}

const handleSwitchToPRBranch = async (pr: any) => {
  console.log('[Switch Branch] Switching to PR branch:', pr)

  // Determine the repository (might be a fork)
  const targetRepo = pr.head.repo
    ? pr.head.repo.full_name
    : 'Comfy-Org/workflow_templates' // Fallback if no head.repo

  const targetBranch = pr.head.ref

  console.log('[Switch Branch] Target:', { repo: targetRepo, branch: targetBranch })

  // Mark that we're viewing a PR branch (browsing mode)
  viewingPRBranch.value = `${targetRepo}/${targetBranch}`
  prNoticeDismissed.value = false // Show the notice again when switching to PR

  // Update selected repo and branch
  selectedRepo.value = targetRepo
  selectedBranch.value = targetBranch

  // The watch on [selectedRepo, selectedBranch] will automatically trigger loadTemplates
  // But we can also explicitly load to ensure it happens
  const [owner, name] = targetRepo.split('/')
  await loadTemplates(owner, name, targetBranch)

  // Check PR status after switching
  if (status.value === 'authenticated') {
    await checkPRStatus()
  }
}

// Reset notice when user gains write access to repository
watch(hasRepoWriteAccess, (hasAccess) => {
  if (hasAccess) {
    noticeDismissed.value = false
  }
})

// Watch for repo/branch changes to check PR status
watch([selectedRepo, selectedBranch], async () => {
  if (isMounted.value && status.value === 'authenticated') {
    await checkPRStatus()
  }
}, { immediate: false })

useHead({
  title: 'ComfyUI Templates - Browse & Manage'
})
</script>
