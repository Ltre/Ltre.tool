<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import ConnectionStatus from '../components/ConnectionStatus.vue'
import { usePlatform } from '../stores/platform'
const platform = usePlatform(), router = useRouter()
const username = ref(''), password = ref(''), busy = ref(false), error = ref('')
async function login() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { await platform.login(username.value, password.value); password.value = ''; await router.replace('/workspace') }
  catch (cause) { error.value = (cause as Error).message; password.value = '' }
  finally { busy.value = false }
}
</script>
<template>
  <main id="main-content" class="login-page">
    <div class="login-intro"><a href="/login" class="brand"><span class="brand-mark">O<span>h</span></span>OpenHarnessWeb</a>
      <div class="login-story"><span class="eyebrow">你的想法，一个工作台。</span><h1>从对话开始，<br />让事情向前。</h1><p>把会话、文件与任务放在一起。<br />在熟悉的浏览器里，专注于下一步。</p><div class="story-line"></div><div class="story-tags"><span><i class="pi pi-comments" aria-hidden="true"></i>独立会话</span><span><i class="pi pi-folder" aria-hidden="true"></i>工作区</span><span><i class="pi pi-list" aria-hidden="true"></i>任务</span></div></div><span class="intro-footer">OpenHarnessWeb · 家庭 AI 工作台</span>
    </div>
    <section class="login-form-panel"><div class="login-card"><span class="eyebrow">欢迎回来</span><h2>登录工作台</h2><p class="muted">使用你的 Web 账号继续。</p>
      <form @submit.prevent="login"><label for="username">用户名</label><InputText id="username" v-model="username" autocomplete="username" required :disabled="!platform.bootstrap?.capabilities.login || busy" class="w-full" /><label for="password">密码</label><InputText id="password" v-model="password" type="password" autocomplete="current-password" required :disabled="!platform.bootstrap?.capabilities.login || busy" class="w-full" /><Button type="submit" label="登录" icon="pi pi-arrow-right" :loading="busy" :disabled="!platform.bootstrap?.capabilities.login" class="w-full login-submit" /></form>
      <p v-if="error" role="alert" class="error-text form-message">{{ error }}</p>
      <div v-if="platform.bootstrap?.authentication === 'setup_required'" class="notice"><i class="pi pi-info-circle" aria-hidden="true"></i><span>工作台尚未初始化。请联系维护者在本机创建管理员与成员账号。</span></div>
      <p class="preview-caption">登录后可保存会话。消息、文件与真实 Codex 尚未接通。</p><div class="login-status"><ConnectionStatus /></div>
    </div></section>
  </main>
</template>
