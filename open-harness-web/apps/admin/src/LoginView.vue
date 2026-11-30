<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import { bootstrap, request, setCsrfToken } from '../../../packages/ui/src/client'
const router = useRouter()
const username = ref(''), password = ref(''), error = ref(''), busy = ref(false), ready = ref(false), loading = ref(true)
onMounted(async () => { try { const state = await bootstrap(); ready.value = state.capabilities.login; if (state.user) await router.replace('/setup') } catch (cause) { error.value = (cause as Error).message } finally { loading.value = false } })
async function login() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { const result = await request<{ csrfToken: string }>('/api/v1/auth/login', 'POST', { username: username.value, password: password.value }); setCsrfToken(result.csrfToken); password.value = ''; await router.replace('/setup') }
  catch (cause) { error.value = (cause as Error).message; password.value = '' }
  finally { busy.value = false }
}
</script>
<template>
  <main id="main-content" class="login-page admin-login">
    <div class="login-intro"><a href="/login" class="brand"><span class="brand-mark">O<span>h</span></span>OpenHarnessWeb <span class="subtle-label">管理后台</span></a><div class="login-story"><span class="eyebrow">独立管理空间</span><h1>有序管理，<br />安心运行。</h1><p>这里负责平台初始化与管理。<br />成员工作台使用独立站点与登录会话。</p></div><span class="intro-footer">仅限获授权的管理员</span></div>
    <section class="login-form-panel"><div class="login-card"><span class="eyebrow">管理后台</span><h2>管理员登录</h2><p class="muted">使用管理员 Web 账号继续。</p>
      <form @submit.prevent="login"><label for="admin-username">管理员用户名</label><InputText id="admin-username" v-model="username" autocomplete="username" required :disabled="!ready || busy" class="w-full" /><label for="admin-password">密码</label><InputText id="admin-password" v-model="password" type="password" autocomplete="current-password" required :disabled="!ready || busy" class="w-full" /><Button type="submit" label="登录管理后台" :loading="busy" :disabled="!ready" class="w-full login-submit" /></form>
      <p v-if="error" role="alert" class="error-text form-message">{{ error }}</p><div v-if="!ready && !loading" class="notice"><i class="pi pi-lock" aria-hidden="true"></i><span>请由维护者先在本机运行初始化命令，创建首个管理员。此页不开放自助注册。</span></div>
      <p class="preview-caption">前台登录不自动取得后台身份。</p>
    </div></section>
  </main>
</template>
