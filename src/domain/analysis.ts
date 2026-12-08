import type { Item, Parameters, PositionCoverage, QuarantinedReading, Result } from '../core/types'

const channels = ['R', 'G', 'B'] as const
const read = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN
const format = (value: number) => value.toFixed(2)
const gainText = (gain: number) => Number.isFinite(gain) ? `${format(gain)} 倍` : '无法补足'

function positionKey(item: Item) {
  return item.name.trim() + '@' + item.group.trim()
}

/**
 * 同位置正常值归并：隔离读数先剔除，剩余读数按主灯/补灯各通道做算术平均。
 * 同位置全部读数被隔离时返回 undefined，由调用方按缺口处理，绝不写成已通过。
 */
function mergePosition(items: Item[]): { primary: number[]; fill: number[]; count: number } | undefined {
  const active = items.filter(item => !item.quarantined)
  if (!active.length) return undefined
  const primary = channels.map(channel => {
    const values = active.map(item => read(item.values[`primary${channel}`]))
    return values.reduce((sum, value) => sum + value, 0) / values.length
  })
  const fill = channels.map(channel => {
    const values = active.map(item => read(item.values[`fill${channel}`]))
    return values.reduce((sum, value) => sum + value, 0) / values.length
  })
  return { primary, fill, count: active.length }
}

/**
 * 按位置复核整批灰卡。
 * 隔离读数留因留原值、不参与演算；同位置正常值逐行计算后归并；
 * 无可用读数的位置标记为缺口；返回结论同时覆盖覆盖位置与缺口位置。
 */
export function evaluateBatch(allItems: Item[], parameters: Parameters): Result {
  const primaryWeight = read(parameters.primaryWeight)
  const fillWeight = read(parameters.fillWeight)
  const gainLimit = read(parameters.gainLimit)
  const exposure = read(parameters.exposure)
  const highlightFactor = read(parameters.highlightFactor)
  const totalWeight = primaryWeight + fillWeight
  const settingsValid = [primaryWeight, fillWeight, gainLimit, exposure, highlightFactor].every(Number.isFinite) &&
    primaryWeight >= 0 && fillWeight >= 0 && totalWeight > 0 && gainLimit >= 1 && exposure > 0 && highlightFactor >= 1

  // 隔离读数留档：保留原值与留因，不参与归并和演算。
  const quarantine: QuarantinedReading[] = allItems
    .filter(item => item.quarantined)
    .map(item => ({
      id: item.id,
      name: item.name,
      group: item.group,
      reason: item.quarantineReason || '读数已隔离',
      values: { ...item.values },
    }))

  // 按位置分组（同位置的多次测量归到一起）。
  const groups = new Map<string, Item[]>()
  for (const item of allItems) {
    const key = positionKey(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }

  const positions: PositionCoverage[] = [...groups.entries()].map(([key, items]) => {
    const first = items[0]
    const base = { key, name: first.name, group: first.group, quarantinedIds: items.filter(item => item.quarantined).map(item => item.id) }
    const merged = mergePosition(items)
    if (!merged || !settingsValid) return { ...base, covered: false, sampleCount: merged?.count ?? 0 }

    const { primary, fill, count } = merged
    if ([...primary, ...fill].some(value => !(value >= 0 && value <= 1))) return { ...base, covered: false, sampleCount: count }
    const mixed = channels.map((_, index) => (primary[index] * primaryWeight + fill[index] * fillWeight) / totalWeight)
    const target = Math.max(...mixed)
    if (!(target > 0)) return { ...base, covered: false, sampleCount: count }

    const detail = channels.map((channel, index) => {
      const response = mixed[index]
      const requestedGain = response > 0 ? target / response : Infinity
      const appliedGain = Math.min(gainLimit, requestedGain)
      const peakBefore = response * exposure * highlightFactor
      const peakAfter = peakBefore * appliedGain
      return { channel, response, requestedGain, appliedGain, peakBefore, peakAfter, gainLimited: requestedGain > gainLimit, clipped: peakBefore > 1 || peakAfter > 1 }
    })
    return { ...base, covered: true, sampleCount: count, detail }
  })

  const covered = positions.filter(position => position.covered)
  const gaps = positions.filter(position => !position.covered)
  const channelData = covered.flatMap(position => position.detail ?? [])
  const limited = channelData.filter(channel => channel.gainLimited)
  const clipped = channelData.filter(channel => channel.clipped)
  const maxGain = channelData.length ? Math.max(...channelData.map(channel => channel.requestedGain)) : null
  const minHeadroom = channelData.length ? Math.min(...channelData.map(channel => 1 - Math.max(channel.peakBefore, channel.peakAfter))) : null

  const headline = !settingsValid
    ? '双灯权重或曝光设置无效'
    : gaps.length
      ? covered.length ? '存在无可用读数位置，需裁决带缺口开拍或待补测' : '全部位置无可用读数，待补测停拍'
      : limited.length ? '存在通道增益受限'
        : clipped.length ? '模拟亮部超过满量程'
          : channelData.length ? '灰卡增益及亮部余量合格' : '暂无灰卡响应'

  const gapNames = gaps.map(position => position.name).join('、') || '无'
  const summary = `本批共 ${positions.length} 处位置：${covered.length} 处有可用读数并完成归并演算，${gaps.length} 处无可用读数（${gapNames}）；另隔离坏读数 ${quarantine.length} 条，原值与留因已保留。`

  const metrics = [
    { label: '有可用读数位置', value: `${covered.length} / ${positions.length} 处`, detail: '同位置正常值归并后逐行计算' },
    { label: '缺口位置', value: `${gaps.length} 处`, detail: '无可用读数，不写成通过：' + gapNames },
    { label: '隔离坏读数', value: `${quarantine.length} 条`, detail: '隔离留因，原值保留待补测' },
    { label: '最高所需增益', value: maxGain === null ? '待采样' : gainText(maxGain), detail: '以灰卡最强通道为归一目标' },
    { label: '最小亮部余量', value: minHeadroom === null ? '待采样' : `${(100 * minHeadroom).toFixed(1)}%`, detail: '模拟满量程扣除校正前后的最大响应' },
  ]

  const findings = [
    ...positions.map(position => {
      if (!position.covered) {
        return {
          id: position.key,
          title: position.name,
          detail: position.quarantinedIds.length
            ? `该位置 ${position.quarantinedIds.length} 条读数全部隔离（${position.quarantinedIds.join('、')}），无可用读数，按缺口处理，未参与演算。`
            : '该位置暂无可用读数，按缺口处理。',
          value: '缺口·无可用读数',
          tone: 'warn' as const,
        }
      }
      const detail = position.detail ?? []
      const flags = detail.flatMap(channel => [channel.gainLimited ? `${channel.channel} 增益受限` : '', channel.clipped ? `${channel.channel} 超量程` : '']).filter(Boolean)
      const desc = detail.map(channel => `${channel.channel} 混光 ${format(channel.response)}，所需 ${gainText(channel.requestedGain)}，实际 ${format(channel.appliedGain)} 倍，亮部 ${format(channel.peakAfter)}`)
      return {
        id: position.key,
        title: `${position.name}（${position.sampleCount} 条归并）`,
        detail: desc.join('；'),
        value: flags.length ? flags.join(' · ') : '三通道均可补偿',
        tone: flags.length ? 'warn' as const : 'good' as const,
      }
    }),
    ...quarantine.map(reading => ({
      id: 'quarantine-' + reading.id,
      title: reading.name + ' · ' + reading.id,
      detail: `隔离留因：${reading.reason}。原值保留：` + channels.map(channel => `主${channel} ${read(reading.values[`primary${channel}`])}，补${channel} ${read(reading.values[`fill${channel}`])}`).join('；'),
      value: '已隔离·待补测',
      tone: 'neutral' as const,
    })),
  ]

  return {
    headline,
    summary,
    metrics,
    findings,
    positions,
    quarantine,
    plot: {
      title: '各位置归并后实际 RGB 通道增益', unit: '倍', variant: 'bars',
      marks: covered.flatMap(position => (position.detail ?? []).map(channel => ({
        label: `${position.name} ${channel.channel}`,
        value: channel.appliedGain,
        limit: gainLimit,
        group: position.group,
      }))),
    },
  }
}
