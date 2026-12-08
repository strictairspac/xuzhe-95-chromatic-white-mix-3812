import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'primaryR', label: '主灯 R', type: 'number', min: 0, max: 1, step: 0.01 },
  { key: 'primaryG', label: '主灯 G', type: 'number', min: 0, max: 1, step: 0.01 },
  { key: 'primaryB', label: '主灯 B', type: 'number', min: 0, max: 1, step: 0.01 },
  { key: 'fillR', label: '补灯 R', type: 'number', min: 0, max: 1, step: 0.01 },
  { key: 'fillG', label: '补灯 G', type: 'number', min: 0, max: 1, step: 0.01 },
  { key: 'fillB', label: '补灯 B', type: 'number', min: 0, max: 1, step: 0.01 },
]

/** 自动隔离原因：读数超出 0–1 的线性响应范围，逐行计算前先隔离。 */
export const outOfRangeReason = '读数超出 0–1 线性响应范围，隔离待补测'

export const seedRecords: Item[] = [
  // 一号灰卡位：重复测三次，三条全坏（整处无可用读数，只能按缺口或整处隔离待补测）。
  { id: 'P1-1', name: '一号灰卡位', group: '一号台', values: { primaryR: 1.42, primaryG: 0.43, primaryB: 0.27, fillR: 0.32, fillG: 0.5, fillB: 0.7 }, note: '同位置第 1 次测量，主灯 R 超范围。', quarantined: true, quarantineReason: outOfRangeReason },
  { id: 'P1-2', name: '一号灰卡位', group: '一号台', values: { primaryR: 0.67, primaryG: 0.43, primaryB: 0.27, fillR: 1.18, fillG: 0.5, fillB: 0.7 }, note: '同位置第 2 次测量，补灯 R 超范围。', quarantined: true, quarantineReason: outOfRangeReason },
  { id: 'P1-3', name: '一号灰卡位', group: '一号台', values: { primaryR: -0.21, primaryG: 0.43, primaryB: 0.27, fillR: 0.32, fillG: 0.5, fillB: 0.7 }, note: '同位置第 3 次测量，主灯 R 为负值。', quarantined: true, quarantineReason: outOfRangeReason },
  // 二号灰卡位：三条中两条正常、一条坏，同位置正常值先归并。
  { id: 'P2-1', name: '二号灰卡位', group: '二号台', values: { primaryR: 0.63, primaryG: 0.42, primaryB: 0.3, fillR: 0.34, fillG: 0.47, fillB: 0.65 }, note: '同位置第 1 次测量，读数正常。' },
  { id: 'P2-2', name: '二号灰卡位', group: '二号台', values: { primaryR: 0.66, primaryG: 0.44, primaryB: 0.31, fillR: 0.35, fillG: 0.49, fillB: 0.67 }, note: '同位置第 2 次测量，读数正常。' },
  { id: 'P2-3', name: '二号灰卡位', group: '二号台', values: { primaryR: 0.64, primaryG: 1.27, primaryB: 0.3, fillR: 0.34, fillG: 0.48, fillB: 0.66 }, note: '同位置第 3 次测量，主灯 G 超范围。', quarantined: true, quarantineReason: outOfRangeReason },
  // 三号灰卡位：三条中两条正常、一条坏，同位置正常值先归并。
  { id: 'P3-1', name: '三号灰卡位', group: '三号台', values: { primaryR: 0.55, primaryG: 0.38, primaryB: 0.23, fillR: 0.25, fillG: 0.43, fillB: 0.61 }, note: '同位置第 1 次测量，读数正常。' },
  { id: 'P3-2', name: '三号灰卡位', group: '三号台', values: { primaryR: 0.57, primaryG: 0.39, primaryB: 0.24, fillR: 0.26, fillG: 0.44, fillB: 0.62 }, note: '同位置第 2 次测量，读数正常。' },
  { id: 'P3-3', name: '三号灰卡位', group: '三号台', values: { primaryR: 0.56, primaryG: 0.38, primaryB: 0.23, fillR: 0.25, fillG: -0.12, fillB: 0.6 }, note: '同位置第 3 次测量，补灯 G 为负值。', quarantined: true, quarantineReason: outOfRangeReason },
]
