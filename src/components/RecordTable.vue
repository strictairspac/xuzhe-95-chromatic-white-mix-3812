<script setup lang="ts">
import type { Field, Item } from '../core/types'
defineProps<{ items: Item[]; fields: Field[]; editable: boolean }>()
defineEmits<{ edit: [item: Item]; quarantine: [item: Item]; restore: [item: Item] }>()
</script>

<template>
  <div v-if="!items.length" class="empty">没有符合条件的记录。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="业务记录">
    <thead><tr><th scope="col">记录名称</th><th scope="col">分组</th>
      <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }} <small v-if="field.unit">{{ field.unit }}</small></th>
      <th scope="col">状态</th><th scope="col">备注</th><th v-if="editable" scope="col">操作</th>
    </tr></thead>
    <tbody><tr v-for="item in items" :key="item.id" :class="{ 'row-quarantined': item.quarantined }"><th scope="row">{{ item.name }}<small>{{ item.id }}</small></th><td>{{ item.group }}</td>
      <td v-for="field in fields" :key="field.key">{{ item.values[field.key] }}</td>
      <td><StatusPill :tone="item.quarantined ? 'warn' : 'good'">{{ item.quarantined ? '已隔离' : '正常' }}</StatusPill>
        <small v-if="item.quarantineReason" class="quarantine-reason">{{ item.quarantineReason }}</small></td>
      <td>{{ item.note || '—' }}</td>
      <td v-if="editable" class="row-actions">
        <AppButton class="small-button" :aria-label="'编辑 ' + item.name" @click="$emit('edit', item)">编辑</AppButton>
        <AppButton v-if="!item.quarantined" class="small-button" :aria-label="'隔离 ' + item.name" @click="$emit('quarantine', item)">隔离</AppButton>
        <AppButton v-else class="small-button" :aria-label="'恢复 ' + item.name" @click="$emit('restore', item)">恢复</AppButton>
      </td>
    </tr></tbody>
  </table></div>
</template>
