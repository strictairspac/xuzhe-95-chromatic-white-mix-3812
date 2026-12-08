import type { Field, InputValue, Item, Parameters } from './types'

/** 演算参数校验：类型、有限数值与字段范围全部强制，参数不允许超范围。 */
export function validateFields(fields: Field[], values: Parameters) {
  for (const field of fields) {
    const value = values[field.key]
    if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return field.label + '需要填写有效数值。'
      if (field.min !== undefined && value < field.min) return field.label + '应至少为 ' + field.min + '。'
      if (field.max !== undefined && value > field.max) return field.label + '应至多为 ' + field.max + '。'
    } else if (typeof value !== 'string' || !value.trim()) {
      return '请填写' + field.label + '。'
    } else if (field.type === 'select' && !field.options?.includes(value)) {
      return '请重新选择' + field.label + '。'
    }
  }
  return ''
}

/**
 * 读数录入校验：只保证字段类型与数值有效，不阻断超范围录入。
 * 超范围读数由隔离流程处理，原值保留并留因，而不是让整条记录无法保存。
 */
export function validateReadings(fields: Field[], values: Parameters) {
  for (const field of fields) {
    const value = values[field.key]
    if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return field.label + '需要填写有效数值。'
    } else if (typeof value !== 'string' || !value.trim()) {
      return '请填写' + field.label + '。'
    } else if (field.type === 'select' && !field.options?.includes(value)) {
      return '请重新选择' + field.label + '。'
    }
  }
  return ''
}

/** 找出超出字段 min/max 的字段标签，用于自动隔离并生成留因。 */
export function rangeViolations(fields: Field[], values: Parameters): string[] {
  const labels: string[] = []
  for (const field of fields) {
    if (field.type !== 'number') continue
    const value = values[field.key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    if (field.min !== undefined && value < field.min) labels.push(field.label)
    else if (field.max !== undefined && value > field.max) labels.push(field.label)
  }
  return labels
}

export function emptyRecord(fields: Field[]): Item {
  const values: Record<string, InputValue> = {}
  for (const field of fields) {
    values[field.key] = field.type === 'select' ? (field.options?.[0] ?? '') : ''
  }
  return { id: '', name: '', group: '', values, note: '' }
}

export function fieldValue(raw: string, field: Field): InputValue {
  return field.type === 'number' && raw.trim() !== '' ? Number(raw) : raw
}
