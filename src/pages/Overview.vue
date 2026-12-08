<script setup lang="ts">
import { computed } from 'vue'
import { meta } from '../core/workspace'
import { evaluateBatch } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { positionSummaries } from '../core/records'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'

const app = useWorkspace()
const current = computed(() => app.state.runs[0]?.result ?? evaluateBatch(app.state.items, scenarios[0].values))
const positions = computed(() => positionSummaries(app.state.items))
const gapCount = computed(() => positions.value.filter(position => !position.usable).length)
const quarantinedCount = computed(() => app.state.items.filter(item => item.quarantined).length)
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <div class="overview-grid">
      <section class="panel"><h2>今日工作</h2><p>{{ meta.scenario }}</p><ol class="inline-list"><li v-for="step in meta.playbook.slice(0, 3)" :key="step">{{ step }}</li></ol></section>
      <section class="panel"><h2>工作区进度</h2>
        <p>{{ app.state.items.length }} 条读数 · {{ positions.length }} 处位置 · 隔离坏读数 {{ quarantinedCount }} 条 · 缺口位置 {{ gapCount }} 处</p>
        <p>{{ app.state.runs.filter(run => run.status === 'current').length }} 份当前演算 · {{ app.state.handoffs.length }} 份已签发交接凭证</p>
        <RouterLink class="app-link" to="/handoff">查看{{ meta.modules[3] }}</RouterLink>
      </section>
    </div>
  </main>
</template>
