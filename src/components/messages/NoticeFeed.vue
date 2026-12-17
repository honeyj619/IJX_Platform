<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { noticeApps, noticeCards, noticeToast, type NoticeApp, type NoticeCard } from '../../data/noticeTemplates'
import MessageCard from './MessageCard.vue'
import type { AppNotice } from '../../data/appNotices'

const props = defineProps<{ app: NoticeApp; notices: AppNotice[] }>()
const emit = defineEmits<{ open: [card: NoticeCard] }>()
const feed = ref<HTMLElement>()
const cards = computed(() => noticeCards(props.app, props.notices))
const replies = { 拒绝: '已拒绝', 待定: '已待定', 接受: '已接受' }
const toast = ref('')
let timer: number

function actionsFor(card: NoticeCard) {
  const groups = []
  if (card.eventType === 'invite') {
    groups.push(Object.entries(replies).map(([label, message]) => ({ label, run: () => showToast(message) })))
  }
  if (card.action) groups.push([{ label: card.action, run: () => open(card) }])
  return groups
}

function open(card: NoticeCard) {
  if (card.target) {
    emit('open', card)
    return
  }
  showToast(noticeToast(card))
}

function showToast(message: string) {
  toast.value = message
  window.clearTimeout(timer)
  timer = window.setTimeout(() => { toast.value = '' }, 2200)
}

function followLatest() {
  const el = feed.value
  if (el) el.scrollTop = el.scrollHeight
}
watch(() => props.notices[0]?.id, () => {
  const el = feed.value
  if (el && el.scrollHeight - el.clientHeight - el.scrollTop < 120) nextTick(followLatest)
})

onMounted(followLatest)
onUnmounted(() => window.clearTimeout(timer))
</script>

<template>
  <div class="notice-panel">
    <div ref="feed" class="notice-feed">
      <MessageCard v-for="card in cards" :key="card.messageId" :data-notice="card.messageId"
        :avatar="noticeApps[app].avatar" :sender="noticeApps[app].name"
        :title="card.title" :status="card.status" :content="card.content" :summary="card.summary"
        :fields="Object.entries(card.fields ?? {}).map(([label, value]) => ({ label, value }))"
        :time="card.time" :open="() => open(card)" :actions="actionsFor(card)" />
    </div>
    <div v-if="toast" class="notice-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.notice-panel { position: relative; height: 100%; flex: 1; min-height: 0; }
.notice-feed {
  height: 100%;
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px var(--gutter, 24px) calc(20px + env(safe-area-inset-bottom));
}
.notice-toast {
  position: absolute;
  inset-inline: 0;
  bottom: 16px;
  width: fit-content;
  margin: 0 auto;
  padding: 10px 16px;
  border-radius: 8px;
  background: rgb(0 0 0 / 78%);
  color: white;
  font-size: 14px;
  line-height: 20px;
  pointer-events: none;
}
</style>
