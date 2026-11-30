<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import ConnectionStatus from '../components/ConnectionStatus.vue'
import { usePlatform } from '../stores/platform'
const platform = usePlatform()
const router = useRouter()
function preview() { if (platform.enterPreview()) void router.push('/workspace') }
</script>
<template>
  <main id="main-content" class="login-page">
    <div class="login-intro">
      <a href="/login" class="brand"><span class="brand-mark">O<span>h</span></span>OpenHarnessWeb</a>
      <div class="login-story"><span class="eyebrow">你的想法，一个工作台。</span><h1>从对话开始，<br />让事情向前。</h1><p>把会话、文件与任务放在一起。<br />在熟悉的浏览器里，专注于下一步。</p><div class="story-line"></div><div class="story-tags"><span><i class="pi pi-comments" aria-hidden="true"></i>独立会话</span><span><i class="pi pi-folder" aria-hidden="true"></i>工作区</span><span><i class="pi pi-list" aria-hidden="true"></i>任务</span></div></div>
      <span class="intro-footer">OpenHarnessWeb · 家庭 AI 工作台</span>
    </div>
    <section class="login-form-panel">
      <div class="login-card">
        <span class="eyebrow">欢迎回来</span><h2>登录工作台</h2><p class="muted">使用你的 Web 账号继续。</p>
        <form @submit.prevent>
          <label for="username">用户名</label><InputText id="username" autocomplete="username" placeholder="尚未开放登录" disabled class="w-full" />
          <label for="password">密码</label><InputText id="password" type="password" autocomplete="current-password" placeholder="等待初始化" disabled class="w-full" />
          <Button type="submit" label="登录尚未接通" icon="pi pi-lock" disabled class="w-full login-submit" />
        </form>
        <div class="notice"><i class="pi pi-info-circle" aria-hidden="true"></i><span>当前为工作台框架。Web 登录与会话保存尚未接通，请勿输入账号密码。</span></div>
        <Button v-if="platform.canPreview" label="预览工作台" icon="pi pi-arrow-right" icon-pos="right" severity="secondary" outlined class="w-full" @click="preview" />
        <p v-if="platform.canPreview" class="preview-caption">仅预览界面，不建立登录身份或连接真实 Codex。</p>
        <p v-else-if="!platform.loading && !platform.error" class="preview-caption">当前运行模式不开放界面预览。</p>
        <div class="login-status"><ConnectionStatus /></div>
      </div>
    </section>
  </main>
</template>
