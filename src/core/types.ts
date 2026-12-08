export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = {
  id: string
  name: string
  group: string
  values: Record<string, InputValue>
  note: string
  /** 是否被隔离：隔离读数保留原值与原因，但不参与同位置归并和演算。 */
  quarantined?: boolean
  /** 隔离留因，说明该读数为何不可用（如超出 0–1 线性响应范围）。 */
  quarantineReason?: string
}
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }

/** 同一位置归并后的通道演算明细。 */
export type PositionChannel = {
  channel: 'R' | 'G' | 'B'
  response: number
  requestedGain: number
  appliedGain: number
  peakBefore: number
  peakAfter: number
  gainLimited: boolean
  clipped: boolean
}

/** 同位置正常值归并后的覆盖情况；无可用读数时 covered=false，按缺口处理。 */
export type PositionCoverage = {
  key: string
  name: string
  group: string
  covered: boolean
  /** 参与归并的有效读数条数（隔离读数不计入）。 */
  sampleCount: number
  /** 该位置被隔离的读数 id。 */
  quarantinedIds: string[]
  detail?: PositionChannel[]
}

/** 被隔离读数的留档信息，原值保留，不参与演算。 */
export type QuarantinedReading = {
  id: string
  name: string
  group: string
  reason: string
  values: Record<string, InputValue>
}

export type Result = {
  headline: string
  summary: string
  metrics: Metric[]
  findings: Finding[]
  plot: Plot
  /** 按位置的覆盖与归并演算结论，缺口位置明确标注而非写成通过。 */
  positions?: PositionCoverage[]
  /** 本批被隔离读数的原值与留因。 */
  quarantine?: QuarantinedReading[]
}
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
/** 同一批重跑：current 为唯一当前结论，superseded 为被替代的历史结论（原值保留）。 */
export type RunStatus = 'current' | 'superseded'
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  result: Result
  /** 批次标识；同一批次重跑不新增第二份当前结论。 */
  batchId: string
  status: RunStatus
}
/** 交接裁决：retest 待补测停拍；gap-proceed 带缺口开拍；proceed 全覆盖可开拍。 */
export type Verdict = 'retest' | 'gap-proceed' | 'proceed'
export type Handoff = {
  runId: string
  at: string
  note: string
  verdict: Verdict
  /** 签发时确认的缺口位置（无可用读数），便于交接页面与凭证直接说明。 */
  gapPositions: string[]
  coveredPositions: string[]
}
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
