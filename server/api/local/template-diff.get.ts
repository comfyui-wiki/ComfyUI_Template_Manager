/**
 * GET /api/local/template-diff?name=<template>
 *
 * Local-repo only. Diffs templates/<name>.json working tree vs compare ref
 * (resolveCompareRef), returning structured note/widget/model/node changes.
 */
import {
  isLocalRepoMode,
  readFileAtRef,
  readRepoText,
  repoFileExists,
  resolveCompareRef
} from '~/server/utils/local-repo'
import { diffTemplateWorkflow } from '~/lib/template-workflow-diff'

const SAFE_NAME_RE = /^[A-Za-z0-9_.-]+$/

function normalizeTemplateName(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/\.json$/i, '')
}

export default defineEventHandler(async (event) => {
  if (!isLocalRepoMode()) {
    throw createError({ statusCode: 404, statusMessage: 'Local repo mode is not enabled' })
  }

  const name = normalizeTemplateName(getQuery(event).name)

  if (!name || !SAFE_NAME_RE.test(name) || name.includes('..') || name.includes('/') || name.includes('\\')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid template name'
    })
  }

  const compareRef = await resolveCompareRef()
  const relativePath = `templates/${name}.json`

  const [baseText, currentExists] = await Promise.all([
    readFileAtRef(compareRef, relativePath),
    repoFileExists(relativePath)
  ])

  let currentText: string | null = null
  if (currentExists) {
    try {
      currentText = await readRepoText(relativePath)
    } catch (error: any) {
      return {
        success: false,
        name,
        compareRef,
        error: error?.message || 'Failed to read working-tree template'
      }
    }
  }

  if (baseText == null && currentText == null) {
    throw createError({
      statusCode: 404,
      statusMessage: `Template not found: ${name}`
    })
  }

  let baseDoc: unknown | null = null
  let currentDoc: unknown | null = null

  if (baseText != null) {
    try {
      baseDoc = JSON.parse(baseText)
    } catch (error: any) {
      return {
        success: false,
        name,
        compareRef,
        error: `Failed to parse base JSON (${compareRef}): ${error?.message || 'invalid JSON'}`
      }
    }
  }

  if (currentText != null) {
    try {
      currentDoc = JSON.parse(currentText)
    } catch (error: any) {
      return {
        success: false,
        name,
        compareRef,
        error: `Failed to parse working-tree JSON: ${error?.message || 'invalid JSON'}`
      }
    }
  }

  const diff = diffTemplateWorkflow(baseDoc, currentDoc)

  return {
    success: true,
    name,
    compareRef,
    status: diff.status,
    summary: diff.summary,
    changes: diff.changes,
    overview: diff.overview
  }
})
