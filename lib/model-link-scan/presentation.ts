import type { ModelLinkIssue, ModelLinkIssueDetail, ModelLinkIssueKind, ModelLinkIssueSeverity } from './types'

export interface IssuePresentation {
  title: string
  description?: string
  location?: string
  severity: ModelLinkIssueSeverity
  details: ModelLinkIssueDetail[]
}

interface KindCopy {
  title: string
  description?: string
}

const KIND_COPY: Record<ModelLinkIssueKind, KindCopy> = {
  subgraph_missing_urls: {
    title: 'Subgraph model has no download URL',
    description: 'The subgraph definition documents no properties.models URL for a model the instance loads.'
  },
  subgraph_stale_definition: {
    title: 'Subgraph definition still points at an old model',
    description: 'The instance loads one file, but the inner loader definition documents a different one.'
  },
  widget_property_mismatch: {
    title: 'Loader value and properties.models disagree',
    description: 'widgets_values and properties.models list different model files.'
  },
  widget_named_mismatch: {
    title: 'widgets_values_named is out of sync',
    description: 'The node loads the file in widgets_values, but its named widget map (widgets_values_named) points at a different file.'
  },
  missing_properties: {
    title: 'Missing download URL metadata',
    description: 'Loader node has no properties.models entry, so the frontend cannot show a download link.'
  },
  note_missing_model: {
    title: 'Model note is missing loaded models',
    description: 'The workflow loads these files, but the model note never mentions them.'
  },
  note_not_written: {
    title: 'No model note',
    description: 'The workflow loads models but has no model note. This is a hint, not an error — add a Model Links note when convenient.'
  },
  invalid_json: {
    title: 'Invalid workflow JSON'
  }
}

const NOTE_KINDS = new Set<ModelLinkIssueKind>([
  'note_missing_model',
  'note_not_written'
])

function shortScope(scope: string): string {
  if (!scope || scope === 'top-level') return ''
  if (scope.startsWith('subgraph ')) {
    const id = scope.slice('subgraph '.length)
    return `Subgraph ${id.length > 8 ? `${id.slice(0, 8)}…` : id}`
  }
  return scope
}

export function describeIssue(issue: ModelLinkIssue): IssuePresentation {
  const copy = KIND_COPY[issue.kind] ?? { title: issue.kind }
  const severity: ModelLinkIssueSeverity = issue.severity === 'warning' ? 'warning' : 'error'

  const parts: string[] = []
  if (!NOTE_KINDS.has(issue.kind)) {
    if (issue.nodeId && issue.nodeId !== '-') {
      parts.push(issue.nodeType && issue.nodeType !== '-' ? `${issue.nodeType} #${issue.nodeId}` : `Node #${issue.nodeId}`)
    }
    const scope = shortScope(issue.scope)
    if (scope) parts.push(scope)
    if (issue.innerNodeType) {
      parts.push(`inner ${issue.innerNodeType}${issue.innerNodeId ? ` #${issue.innerNodeId}` : ''}`)
    }
  }

  const details = issue.details?.length
    ? issue.details
    : (issue.models?.length ? [{ label: 'Models', values: issue.models }] : [])

  return {
    title: copy.title,
    description: issue.kind === 'invalid_json' ? (issue.message || copy.description) : copy.description,
    location: parts.join(' · ') || undefined,
    severity,
    details
  }
}

export function describeIssueText(issue: ModelLinkIssue): string {
  const p = describeIssue(issue)
  const lines: string[] = [p.title]
  if (p.location) lines.push(p.location)
  if (p.description) lines.push(p.description)
  for (const detail of p.details) {
    lines.push(`${detail.label}: ${detail.values.join(', ')}`)
  }
  return lines.join('\n')
}
