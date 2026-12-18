export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ModelLinkIssueKind =
  | 'subgraph_missing_urls'
  | 'subgraph_stale_definition'
  | 'widget_property_mismatch'
  | 'widget_named_mismatch'
  | 'missing_properties'
  | 'note_missing_model'
  | 'note_not_written'
  | 'invalid_json'

export type ModelLinkIssueSeverity = 'error' | 'warning'

export interface ModelLinkIssueDetail {
  label: string
  values: string[]
}

export interface ModelLinkIssue {
  kind: ModelLinkIssueKind
  nodeId: string
  nodeType: string
  scope: string
  message: string
  models?: string[]
  innerNodeId?: string
  innerNodeType?: string
  severity?: ModelLinkIssueSeverity
  details?: ModelLinkIssueDetail[]
}

export type TemplateModelLinkStatus = 'ok' | 'warning' | 'error'

export interface TemplateModelLinkResult {
  status: TemplateModelLinkStatus
  issueCount: number
  issues: ModelLinkIssue[]
  errorCount?: number
  warningCount?: number
}

export interface ModelLinkScanResult {
  available: boolean
  checkedWorkflows?: number
  issueTemplates?: number
  warningTemplates?: number
  results?: Record<string, TemplateModelLinkResult>
}

export interface ModelLinkWhitelist {
  ignoreNodeTypes: string[]
}
