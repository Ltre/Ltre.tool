<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import Drawer from 'primevue/drawer'
import SessionSidebar from '../components/SessionSidebar.vue'
import ResourcePanel from '../components/ResourcePanel.vue'
import ConnectionStatus from '../components/ConnectionStatus.vue'
import { usePlatform } from '../stores/platform'

const platform = usePlatform()
const router = useRouter()
const navigationOpen = ref(false)
const resourcesOpen = ref(false)
const display = ref<'native' | 'log'>('native')
watch(() => platform.previewActive, active => { if (!active && !platform.loading) void router.replace('/login') })
</script>
<template>
  <div class="workbench">
    <aside class="desktop-sidebar" aria-label="会话导航"><SessionSidebar /></aside>
    <main id="main-content" class="conversation">
      <header class="workbench-header">
        <div class="header-title"><Button class="mobile-navigation icon-button" text aria-label="打开会话导航" @click="navigationOpen = true"><i class="pi pi-bars" aria-hidden="true"></i></Button><span class="workspace-symbol"><i class="pi pi-sparkles" aria-hidden="true"></i></span><span>工作台<span class="header-separator">/</span><span class="muted">新对话</span></span></div>
        <div class="header-end"><span class="native-status"><span class="status-dot"></span>Codex 未连接</span><Button class="mobile-resources icon-button" text aria-label="打开文件与任务" @click="resourcesOpen = true"><i class="pi pi-objects-column" aria-hidden="true"></i></Button></div>
      </header>
      <div class="preview-banner" role="status"><i class="pi pi-info-circle" aria-hidden="true"></i><span>工作台预览 · 未登录 · 未连接真实 Codex</span></div>
      <div class="display-tabs" role="tablist" aria-label="回显视图">
        <button id="native-tab" role="tab" :aria-selected="display === 'native'" aria-controls="conversation-display" :class="{ active: display === 'native' }" @click="display = 'native'"><i class="pi pi-comment" aria-hidden="true"></i>原生回显</button>
        <button id="log-tab" role="tab" :aria-selected="display === 'log'" aria-controls="conversation-display" :class="{ active: display === 'log' }" @click="display = 'log'"><i class="pi pi-file" aria-hidden="true"></i>日志回显</button>
      </div>
      <section id="conversation-display" class="conversation-display" role="tabpanel" :aria-labelledby="display === 'native' ? 'native-tab' : 'log-tab'">
        <div v-if="display === 'native'" class="welcome">
          <span class="welcome-symbol"><i class="pi pi-sparkles" aria-hidden="true"></i></span>
          <span class="eyebrow">留出空间，开始创造</span><h1>把想法，推进一步。</h1><p>一个对话，一处工作区。<br class="mobile-break" />从这里开始你的下一件事。</p>
          <div class="welcome-options">
            <div><i class="pi pi-code" aria-hidden="true"></i><h2>构建与改进</h2><p>围绕项目探索、实现与验证</p></div>
            <div><i class="pi pi-file-edit" aria-hidden="true"></i><h2>整理与创作</h2><p>让材料与思路更清楚</p></div>
          </div>
          <span class="empty-hint">还没有会话 · 消息服务尚未接通</span>
        </div>
        <div v-else class="log-empty"><i class="pi pi-file" aria-hidden="true"></i><h2>暂无日志</h2><p>独立日志服务尚未接通。<br />这里没有用其他回显代替日志。</p></div>
      </section>
      <div class="composer-area">
        <div class="composer">
          <label for="message" class="sr-only">消息</label><Textarea id="message" rows="2" disabled placeholder="登录并连接后，即可在此描述任务…" class="message-input" />
          <div class="composer-controls"><div class="composer-tools"><button class="icon-button" disabled aria-label="附件尚未接通"><i class="pi pi-paperclip" aria-hidden="true"></i></button><button class="selector-button" disabled>模型待连接<i class="pi pi-angle-down" aria-hidden="true"></i></button><button class="selector-button effort-selector" disabled>推理强度<i class="pi pi-angle-down" aria-hidden="true"></i></button></div><Button class="send-button" aria-label="发送尚未接通" disabled><i class="pi pi-arrow-up" aria-hidden="true"></i></Button></div>
        </div>
        <div class="composer-footnote"><span><i class="pi pi-shield" aria-hidden="true"></i>执行模式待验证</span><span>发送、附件与任务均尚未接通</span></div>
        <div class="workspace-connection"><ConnectionStatus /></div>
      </div>
    </main>
    <aside class="desktop-resources"><ResourcePanel /></aside>
    <Drawer v-model:visible="navigationOpen" header="会话导航" aria-label="会话导航" :close-button-props="{ 'aria-label': '关闭会话导航' }" position="left" class="navigation-drawer"><SessionSidebar /></Drawer>
    <Drawer v-model:visible="resourcesOpen" header="文件与任务" aria-label="文件与任务" :close-button-props="{ 'aria-label': '关闭文件与任务' }" position="right" class="resources-drawer"><ResourcePanel /></Drawer>
  </div>
</template>
