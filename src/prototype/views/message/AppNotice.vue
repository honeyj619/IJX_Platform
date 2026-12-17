<template>
  <div class="im-page">
    <ImNavBar :title="noticeApps[app].name" />
    <NoticeFeed :key="app" :app="app" :notices="notices" @open="openSchedule" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { noticeApps, noticeAppKeys } from '../../../data/noticeTemplates'
import ImNavBar from '../../components/im/ImNavBar.vue'
import NoticeFeed from '../../../components/messages/NoticeFeed.vue'
import {
  getAppNotices, markAppNoticesRead, subscribeAppNotices
} from '../../../data/appNotices'

const route = useRoute()
const router = useRouter()
const app = computed(() => {
  const key = route.query.app
  if (key === 'meeting') return 'schedule'
  if (key === 'benefits' || key === 'report') return 'service'
  if (key === 'data') return 'ijx'
  return noticeAppKeys.includes(key) ? key : 'ijx'
})
const notices = ref([])

watch(app, (key, _, onCleanup) => {
  notices.value = []
  if (key !== 'ijx') return
  markAppNoticesRead()
  const refresh = () => { notices.value = getAppNotices() }
  refresh()
  onCleanup(subscribeAppNotices(refresh))
}, { immediate: true })

function openSchedule(card) {
  router.push({ path: '/schedule', query: { notice: card.messageId } })
}
</script>
