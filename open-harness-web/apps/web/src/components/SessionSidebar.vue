<script setup lang="ts">
import Button from 'primevue/button'
import { usePlatform } from '../stores/platform'
const platform = usePlatform()
function leave() { platform.exitPreview() }
</script>
<template>
  <div class="sidebar-content">
    <a class="brand" href="/workspace"><span class="brand-mark">O<span>h</span></span><span>OpenHarness<span class="brand-web">Web</span></span></a>
    <div class="sidebar-actions">
      <Button class="new-session" label="新建会话" icon="pi pi-plus" disabled title="会话创建尚未接通" />
      <button class="search-placeholder" disabled><i class="pi pi-search" aria-hidden="true"></i><span>搜索会话</span><kbd>⌘ K</kbd></button>
    </div>
    <div class="section-caption"><span>会话</span><span class="count-badge">0</span></div>
    <div class="sidebar-empty"><i class="pi pi-comments" aria-hidden="true"></i><p>还没有会话</p><span>登录功能接通后，<br />你的对话会保存在这里。</span></div>
    <div class="sidebar-footer">
      <RouterLink to="/admin/setup" class="sidebar-link"><i class="pi pi-sliders-h" aria-hidden="true"></i>管理界面预览<i class="pi pi-angle-right trailing" aria-hidden="true"></i></RouterLink>
      <RouterLink to="/login" class="preview-account" @click="leave"><span class="avatar"><i class="pi pi-user" aria-hidden="true"></i></span><span><strong>界面预览</strong><small>未登录 · 退出预览</small></span><i class="pi pi-sign-out trailing" aria-hidden="true"></i></RouterLink>
    </div>
  </div>
</template>
