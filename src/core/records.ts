import type { Item } from './types'

export function groupNames(items: Item[]): string[] {
  return [...new Set(items.map(item => item.group))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function matchingRecords(items: Item[], query: string, group: string) {
  const term = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    const content = [item.id, item.name, item.group, item.note, ...Object.values(item.values)]
    return (!group || item.group === group) && content.some(value => String(value).toLocaleLowerCase().includes(term))
  })
}

/** 同位置归并键：以记录名称（位置）与分组共同确定一个灰卡位置。 */
export function positionKey(item: Item): string {
  return item.name.trim() + '@' + item.group.trim()
}

export type PositionSummary = {
  key: string
  name: string
  group: string
  total: number
  active: number
  quarantined: number
  /** 该位置是否还有可参与归并的正常读数。 */
  usable: boolean
}

/** 按位置汇总多次测量的正常/隔离读数数量，供台账与演算选样展示。 */
export function positionSummaries(items: Item[]): PositionSummary[] {
  const map = new Map<string, PositionSummary>()
  for (const item of items) {
    const key = positionKey(item)
    const existing = map.get(key) ?? { key, name: item.name, group: item.group, total: 0, active: 0, quarantined: 0, usable: false }
    existing.total += 1
    if (item.quarantined) existing.quarantined += 1
    else existing.active += 1
    existing.usable = existing.active > 0
    map.set(key, existing)
  }
  return [...map.values()]
}
