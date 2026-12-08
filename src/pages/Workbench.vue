<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { positionSummaries } from '../core/records'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
// 排除清单默认包含隔离读数；隔离读数不参与同位置归并。
const excluded = ref<string[]>(app.state.items.filter(item => item.quarantined).map(item => item.id))
const error = ref('')
const run = computed(() => app.state.runs.find(row => row.status === 'current'))
const positions = computed(() => positionSummaries(app.state.items))
const gapPositions = computed(() => positions.value.filter(position => !position.usable).map(position => position.name))
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，生成可以复核的结果。隔离读数自动剔除，同位置正常值逐行归并。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist"><legend>输入记录（按位置归并，隔离读数不可选）</legend>
          <div v-for="position in positions" :key="position.key" class="checklist-position">
            <div class="checklist-head">
              <strong>{{ position.name }}</strong>
              <StatusPill :tone="position.usable ? 'good' : 'warn'">{{ position.usable ? '正常 ' + position.active + ' 条' : '缺口·无可用读数' }}</StatusPill>
            </div>
            <label v-for="item in app.state.items.filter(row => row.name === position.name && row.group === position.group)" :key="item.id"
              :class="{ 'is-quarantined': item.quarantined }">
              <input type="checkbox" :checked="!item.quarantined && !excluded.includes(item.id)" :disabled="item.quarantined" @change="toggle(item.id)" />
              {{ item.id }}<small v-if="item.quarantined">（已隔离：{{ item.quarantineReason }}）</small>
            </label>
          </div>
        </fieldset>
        <p v-if="gapPositions.length" class="feedback" role="status">无可用读数位置（缺口）：{{ gapPositions.join('、') }}，结论中按缺口标注，不会写成已通过。</p>
        <div class="actions"><AppButton primary type="submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
