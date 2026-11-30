<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import { bootstrap, request } from '../../../packages/ui/src/client'
import type { AdminSettings } from '../../../packages/contracts/src/index'
const router = useRouter()
const username = ref(''), settings = ref<AdminSettings | null>(null), clientName = ref(''), error = ref(''), saved = ref(false), busy = ref(false)
onMounted(async () => { try { const state = await bootstrap(); username.value = state.user?.username ?? ''; settings.value = await request<AdminSettings>('/api/v1/admin/settings'); clientName.value = settings.value.clientName } catch (cause) { error.value = (cause as Error).message } })
async function save() {
  if (!settings.value || busy.value) return
  busy.value = true; error.value = ''; saved.value = false
  try { settings.value = await request<AdminSettings>('/api/v1/admin/settings', 'PATCH', { clientName: clientName.value, revision: settings.value.revision }); clientName.value = settings.value.clientName; saved.value = true }
  catch (cause) { error.value = (cause as Error).message }
  finally { busy.value = false }
}
async function logout() { try { await request('/api/v1/auth/logout', 'POST', {}); await router.replace('/login') } catch (cause) { error.value = (cause as Error).message } }
</script>
<template>
  <main id="main-content" class="admin-page">
    <header class="admin-topbar"><span class="brand"><span class="brand-mark">O<span>h</span></span>管理后台</span><span class="admin-user">{{ username }}<Button label="退出登录" text size="small" @click="logout" /></span></header>
    <div class="admin-heading"><span class="eyebrow">平台设置</span><h1>让工作台准备就绪</h1><p>管理员身份已验证。成员工作台与此处独立运行。</p></div>
    <p v-if="error" class="error-text form-message" role="alert">{{ error }}</p>
    <section class="setup-card"><div class="setup-title"><span class="empty-icon"><i class="pi pi-sliders-h" aria-hidden="true"></i></span><div><h2>客户端标识</h2><p>供整个安装统一使用</p></div><span class="subtle-label">{{ settings?.locked ? '已锁定' : '原生认证前可设置' }}</span></div>
      <form @submit.prevent="save"><label for="client-name">App Server 客户端名称 <code>clientInfo.name</code></label><InputText id="client-name" v-model="clientName" required pattern="[A-Za-z][A-Za-z0-9_-]{2,63}" maxlength="64" :disabled="!settings || settings.locked || busy" class="w-full" />
      <p class="field-help">当前仅保存平台设置，不启动原生连接。首个原生账号认证成功后的锁定与双确认解锁将在认证服务接通时启用。</p><Button label="保存客户端名称" type="submit" :loading="busy" :disabled="!settings || settings.locked" /><p v-if="saved" class="success-text form-message" role="status">设置已保存</p></form>
    </section>
    <section class="setup-card"><h2>连接与兼容状态</h2><div class="setup-status"><span>真实 Codex</span><strong>未连接</strong></div><div class="setup-status"><span>兼容基线</span><code>PENDING_VERIFICATION</code></div><p class="field-help">原生认证、身份绑定、用户管理、配额与审计控制台尚待后续接通。</p></section>
  </main>
</template>
