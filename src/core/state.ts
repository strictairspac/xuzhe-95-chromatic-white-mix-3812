import { fields, seedRecords, outOfRangeReason } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluateBatch } from '../domain/analysis'
import { rangeViolations, validateFields, validateReadings } from './validation'
import type { Item, Parameters, Role, Snapshot, State, Verdict } from './types'

/** 当前批次标识。同一批重跑只替代当前结论，不产生第二份当前结论。 */
const batchId = 'current-batch'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      // 读数允许超范围录入：类型有效即可，超范围值自动隔离并留因，原值保留。
      const error = validateReadings(fields, item.values)
      if (error) return error
      const violations = rangeViolations(fields, item.values)
      if (violations.length) {
        item.quarantined = true
        item.quarantineReason = outOfRangeReason + '：' + violations.join('、')
      } else if (!item.quarantined) {
        item.quarantineReason = ''
      }
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    /** 手动隔离一条读数并记录原因；原值保留，演算时剔除。 */
    quarantine(id: string, reason: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (!reason.trim()) return '请填写隔离留因。'
      return commit({
        ...current,
        items: current.items.map(item => item.id === id ? { ...item, quarantined: true, quarantineReason: reason.trim() } : item),
      })
    },
    /** 解除隔离：读数重新参与同位置归并；若仍超范围会在下次保存或演算时被再次识别。 */
    restore(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({
        ...current,
        items: current.items.map(item => item.id === id ? { ...item, quarantined: false, quarantineReason: '' } : item),
      })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const selectedItems = current.items.filter(item => selected.includes(item.id))
      // 隔离读数不参与选样；同位置正常值仍逐行归并，整批不会因一条坏读数停摆。
      if (!selectedItems.some(item => !item.quarantined)) return '请至少选择一条未隔离的有效记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        // 同批重跑需要完整批次上下文才能给出缺口位置，隔离读数随结论留档但不参与演算。
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: selectedItems.map(item => item.name + ' · ' + item.id),
          result: evaluateBatch(selectedItems, parameters),
          status: 'current',
          batchId,
        }
        // 同一批重跑：旧的当前结论转为历史（superseded）保留，新结论是唯一当前结论。
        const runs = [run, ...current.runs.map(existing => existing.batchId === batchId && existing.status === 'current' ? { ...existing, status: 'superseded' as const } : existing)]
        return commit({ ...current, runs })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string, verdict: Verdict) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (run.status !== 'current') return '历史结论仅供对照，请选择当前结论签发。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const gapPositions = (run.result.positions ?? []).filter(position => !position.covered).map(position => position.name)
      const coveredPositions = (run.result.positions ?? []).filter(position => position.covered).map(position => position.name)
      if (verdict === 'proceed' && gapPositions.length) return '存在缺口位置时不能按全覆盖签发，请选择待补测或带缺口开拍。'
      if (verdict === 'gap-proceed' && !gapPositions.length) return '当前没有缺口位置，应按全覆盖可开拍签发。'
      const handoffs = [{
        runId,
        at: new Date().toISOString(),
        note: note.trim(),
        verdict,
        gapPositions,
        coveredPositions,
      }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
