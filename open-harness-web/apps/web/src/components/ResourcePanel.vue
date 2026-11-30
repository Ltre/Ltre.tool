<script setup lang="ts">
import { ref, useId } from 'vue'
const tab = ref<'files' | 'tasks'>('files')
const id = useId()
</script>
<template>
  <section class="resource-content" aria-label="文件与任务面板">
    <div class="panel-tabs" role="tablist" aria-label="资源面板">
      <button :id="id + '-files'" :class="{ active: tab === 'files' }" role="tab" :aria-selected="tab === 'files'" :aria-controls="id + '-panel'" @click="tab = 'files'"><i class="pi pi-folder" aria-hidden="true"></i>文件</button>
      <button :id="id + '-tasks'" :class="{ active: tab === 'tasks' }" role="tab" :aria-selected="tab === 'tasks'" :aria-controls="id + '-panel'" @click="tab = 'tasks'"><i class="pi pi-list" aria-hidden="true"></i>任务<span class="count-badge">0</span></button>
    </div>
    <div :id="id + '-panel'" class="resource-body" role="tabpanel" :aria-labelledby="id + (tab === 'files' ? '-files' : '-tasks')">
      <template v-if="tab === 'files'">
        <div class="resource-heading"><span>工作区</span><span class="subtle-label">待连接</span></div>
        <div class="empty-resource"><span class="empty-icon"><i class="pi pi-folder-open" aria-hidden="true"></i></span><h3>文件会在这里汇集</h3><p>查看工作区文件、预览内容，<br />与对话保持在同一个工作台。</p><button class="text-button" disabled><i class="pi pi-upload" aria-hidden="true"></i>上传尚未接通</button></div>
      </template>
      <template v-else>
        <div class="resource-heading"><span>任务队列</span><span class="subtle-label">未接通</span></div>
        <div class="empty-resource"><span class="empty-icon"><i class="pi pi-list-check" aria-hidden="true"></i></span><h3>暂无任务</h3><p>任务接通后，这里会显示<br />排队、运行与等待审批的状态。</p></div>
      </template>
    </div>
    <div class="panel-note"><i class="pi pi-shield" aria-hidden="true"></i><span>没有启动任务，也没有读取你的文件。</span></div>
  </section>
</template>
