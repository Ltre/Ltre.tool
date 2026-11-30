<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import ConnectionStatus from '../components/ConnectionStatus.vue'
import { usePlatform } from '../stores/platform'
const clientName = ref('')
const platform = usePlatform()
const router = useRouter()
watch(() => platform.previewActive, active => { if (!active && !platform.loading) void router.replace('/login') })
</script>
<template>
  <main id="main-content" class="admin-page">
    <RouterLink to="/workspace" class="back-link"><i class="pi pi-arrow-left" aria-hidden="true"></i>返回工作台</RouterLink>
    <div class="admin-heading"><span class="eyebrow">管理界面预览</span><h1>初始化工作台</h1><p>此处仅展示管理员初始化表单；管理权限与保存服务尚未接通。</p></div>
    <section class="setup-card">
      <div class="setup-title"><span class="empty-icon"><i class="pi pi-sliders-h" aria-hidden="true"></i></span><div><h2>客户端标识</h2><p>供整个安装统一使用</p></div><span class="subtle-label">待初始化</span></div>
      <label for="client-name">App Server 客户端名称 <code>clientInfo.name</code></label>
      <InputText id="client-name" v-model="clientName" maxlength="64" placeholder="例如 family-workbench" class="w-full" />
      <p class="field-help">可试填名称；本页不保存、不启动原生连接。正式初始化需管理员身份。</p>
      <div class="notice"><i class="pi pi-lock" aria-hidden="true"></i><span>首个原生账号成功登录后，名称将全局锁定。锁定、两次解锁确认和审计将在管理服务接通后生效。</span></div>
      <Button label="保存尚未接通" icon="pi pi-lock" disabled />
    </section>
    <section class="setup-card"><h2>连接与兼容状态</h2><ConnectionStatus /><div class="setup-status"><span>真实 Codex</span><strong>未连接</strong></div><div class="setup-status"><span>兼容基线</span><code>PENDING_VERIFICATION</code></div><p class="field-help">尚未采集版本与协议指纹，原生执行入口保持关闭。</p></section>
  </main>
</template>
