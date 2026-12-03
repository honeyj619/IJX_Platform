<template>
  <div class="im-page">
    <ImNavBar :title="IJX_APP_NAME" />
    <div class="im-scroll">
      <section v-for="notice in notices" :key="notice.id" class="im-card notice__card">
        <p class="notice__text">{{ notice.text }}</p>
        <p class="notice__time">{{ notice.time }}</p>
      </section>

      <ImEmpty v-if="!notices.length" title="暂无通知" desc="卡片申请审批、上架与停用结果会在这里推送" />
      <p v-else class="notice__foot">通知由平台自动推送，无需回复</p>
      <div class="im-tabbar-space" />
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import ImNavBar from '../../components/im/ImNavBar.vue'
import ImEmpty from '../../components/im/ImEmpty.vue'
import {
  IJX_APP_NAME,
  getAppNotices, markAppNoticesRead, subscribeAppNotices
} from '../../../data/appNotices'

/**
 * 「i吉祥」应用消息（App 端）：
 * 与 PC 客户端消息页、管理后台审批动作共享 src/data/appNotices.ts 同一份数据，
 * 进入页面即标记已读（消息列表的红点由 Message.vue 读取未读数渲染）。
 */
const notices = ref([])
const refresh = () => { notices.value = getAppNotices() }

refresh()
markAppNoticesRead()

let unsubscribe = null
onMounted(() => { unsubscribe = subscribeAppNotices(refresh) })
onUnmounted(() => { if (unsubscribe) unsubscribe() })
</script>

<style scoped>
.notice__card {
  padding: 14px 16px;
}

.notice__text {
  font-size: var(--t3-size);
  line-height: 1.65;
  color: var(--color-text-primary);
  word-break: break-word;
}

.notice__time {
  margin-top: 8px;
  font-size: var(--t2-size);
  color: var(--color-text-muted);
}

.notice__foot {
  margin: 14px var(--gutter) 0;
  text-align: center;
  font-size: var(--t2-size);
  color: var(--color-text-muted);
}
</style>
