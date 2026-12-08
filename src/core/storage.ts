import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v2'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    // 隔离字段与批次状态为后续版本新增，缺省时按未隔离、当前结论兼容。
    for (const item of data.items) {
      item.quarantined = item.quarantined === true
      item.quarantineReason = typeof item.quarantineReason === 'string' ? item.quarantineReason : ''
    }
    for (const run of data.runs) {
      if (typeof run.batchId !== 'string') run.batchId = run.id
      if (!['current', 'superseded'].includes(run.status)) run.status = 'current'
    }
    return data
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
