<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import type { Verdict } from '../core/types'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const verdictOptions: { value: Verdict; label: string; hint: string }[] = [
  { value: 'retest', label: '待补测·停拍', hint: '存在缺口，补测完成前不开拍（补测约 40 分钟）。' },
  { value: 'gap-proceed', label: '带缺口·可开拍', hint: '布光只使用有可用读数的位置，缺口位置留空开拍。' },
  { value: 'proceed', label: '全覆盖·可开拍', hint: '所有位置均有可用读数，无缺口。' },
]

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const verdict = ref<Verdict>('retest')
const error = ref('')
const currentRun = computed(() => app.state.runs.find(row => row.status === 'current'))
const activeRun = computed(() => app.state.runs.find(row => row.id === selected.value) ?? currentRun.value)
const signed = computed(() => app.state.handoffs.find(item => item.runId === activeRun.value?.id))
const gapPositions = computed(() => (activeRun.value?.result.positions ?? []).filter(position => !position.covered).map(position => position.name))
const coveredPositions = computed(() => (activeRun.value?.result.positions ?? []).filter(position => position.covered).map(position => position.name))
const quarantined = computed(() => activeRun.value?.result.quarantine ?? [])
const verdictLabel = (value?: Verdict) => verdictOptions.find(option => option.value === value)?.label ?? '未裁决'
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
  verdict.value = gapPositions.value.length ? 'retest' : 'proceed'
}
function submit() {
  if (!activeRun.value) return
  error.value = workspace.sign(activeRun.value.id, note.value, verdict.value)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查位置覆盖与隔离留因，选择交接裁决并签发。缺口位置不会写成已通过。" />
    <div v-if="activeRun" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="activeRun.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}
              <StatusPill :tone="row.status === 'current' ? 'good' : 'neutral'">{{ row.status === 'current' ? '当前结论' : '历史结论' }}</StatusPill>
            </strong>
            <small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入 · 批次 {{ row.batchId }}</small>
          </button>
        </div></section>

        <section class="panel">
          <div class="actions"><h2>位置覆盖裁决</h2>
            <StatusPill :tone="gapPositions.length ? 'warn' : 'good'">{{ gapPositions.length ? '存在缺口' : '全覆盖' }}</StatusPill>
          </div>
          <ul class="coverage-list">
            <li><strong>有可用读数（可布光）：</strong>{{ coveredPositions.length ? coveredPositions.join('、') : '无' }}</li>
            <li class="coverage-gap"><strong>无可用读数（缺口）：</strong>{{ gapPositions.length ? gapPositions.join('、') : '无' }}</li>
            <li><strong>隔离坏读数：</strong>{{ quarantined.length }} 条（原值与留因保留在结论与凭证中）</li>
          </ul>

          <div class="actions"><h2>交接凭证</h2>
            <StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill>
          </div>
          <p v-if="signed" class="signed-note">
            <StatusPill :tone="signed.verdict === 'retest' ? 'warn' : 'good'">{{ verdictLabel(signed.verdict) }}</StatusPill><br />
            {{ signed.note }}<br />
            <small>{{ rowTime(signed.at) }} · 缺口位置：{{ signed.gapPositions.length ? signed.gapPositions.join('、') : '无' }}</small>
          </p>
          <template v-else>
            <label class="field"><span>交接裁决</span>
              <select v-model="verdict" :disabled="app.state.role !== 'reviewer'">
                <option v-for="option in verdictOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
              <small>{{ verdictOptions.find(option => option.value === verdict)?.hint }}</small>
            </label>
            <p class="verdict-constraint" role="status">
              当前缺口 {{ gapPositions.length }} 处：选择「待补测·停拍」则整批等待补测；选择「带缺口·可开拍」则仅用
              {{ coveredPositions.length ? coveredPositions.join('、') : '—' }} 布光，{{ gapPositions.length ? gapPositions.join('、') : '缺口位置' }}留空开拍。
            </p>
            <label class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
            <div class="actions action-row">
              <AppButton primary :disabled="app.state.role !== 'reviewer'" @click="submit">{{ meta.handoff }}</AppButton>
              <AppButton :disabled="app.state.role === 'reader'" @click="exportHandoff(activeRun, signed)">导出凭证</AppButton>
            </div>
            <p v-if="error" class="feedback" role="alert">{{ error }}</p>
            <p v-if="app.state.role !== 'reviewer'">请切换到复核员签发。</p>
          </template>
          <div v-if="signed" class="actions action-row">
            <AppButton :disabled="app.state.role === 'reader'" @click="exportHandoff(activeRun, signed)">导出凭证</AppButton>
          </div>
        </section>
      </div>
      <ResultPanel v-if="activeRun" :result="activeRun.result" />
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
