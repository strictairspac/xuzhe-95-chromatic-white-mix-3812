<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords, positionSummaries } from '../core/records'
import { emptyRecord } from '../core/validation'
import type { Item } from '../core/types'
import { fields } from '../domain/records'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const scope = ref<'all' | 'quarantined'>('all')
const edited = ref<Item>()
const isolating = ref<Item>()
const reason = ref('')
const actionError = ref('')
const editable = computed(() => app.state.role === 'operator')
const visible = computed(() => {
  const matched = matchingRecords(app.state.items, query.value, group.value)
  return scope.value === 'quarantined' ? matched.filter(item => item.quarantined) : matched
})
const summaries = computed(() => positionSummaries(app.state.items))
function startQuarantine(item: Item) {
  isolating.value = item
  reason.value = ''
  actionError.value = ''
}
function confirmQuarantine() {
  if (!isolating.value) return
  actionError.value = workspace.quarantine(isolating.value.id, reason.value)
  if (!actionError.value) isolating.value = undefined
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="筛选本批资料。超范围读数可隔离留因，原值保留；同位置正常值归并后参与演算。">
      <AppButton v-if="editable" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>

    <section class="panel position-board">
      <h2>位置覆盖（同位置多次测量归并）</h2>
      <div class="position-grid">
        <div v-for="position in summaries" :key="position.key" class="position-card" :data-usable="position.usable">
          <strong>{{ position.name }}</strong>
          <small>{{ position.group }}</small>
          <StatusPill :tone="position.usable ? 'good' : 'warn'">{{ position.usable ? '有可用读数' : '缺口·无可用读数' }}</StatusPill>
          <small>正常 {{ position.active }} 条 · 隔离 {{ position.quarantined }} 条 / 共 {{ position.total }} 条</small>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <label class="field"><span>读数范围</span><select v-model="scope">
          <option value="all">全部读数</option><option value="quarantined">只看隔离读数</option>
        </select></label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 条</small>
      </div>
      <RecordTable :items="visible" :fields="fields" :editable="editable"
        @edit="edited = $event" @quarantine="startQuarantine" @restore="workspace.restore($event.id)" />
    </section>

    <RecordEditor v-if="edited && editable" :source="edited" :on-save="workspace.save" :on-remove="workspace.remove" @close="edited = undefined" />

    <div v-if="isolating" class="edit-layer" @keydown.esc="isolating = undefined">
      <section class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="quarantine-heading">
        <div class="editor-title"><h2 id="quarantine-heading">隔离读数</h2><AppButton @click="isolating = undefined">关闭</AppButton></div>
        <p>隔离后 <strong>{{ isolating.name }}（{{ isolating.id }}）</strong> 将保留原值但不参与同位置归并和演算，仅录入员可恢复。</p>
        <label class="field"><span>隔离留因</span>
          <textarea v-model="reason" rows="3" placeholder="例如：读数超出 0–1 线性响应范围，待补测" /></label>
        <p v-if="actionError" class="feedback" role="alert">{{ actionError }}</p>
        <div class="actions action-row"><AppButton primary @click="confirmQuarantine">确认隔离</AppButton></div>
      </section>
    </div>
  </main>
</template>
