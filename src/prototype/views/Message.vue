<template>
  <div class="im-page im-inbox" @keydown.esc="closeMenu">
    <div class="im-message-hero">
      <img class="im-message-hero__bg" :src="messageHeaderBg" :srcset="`${messageHeaderBg2x} 2x, ${messageHeaderBg} 3x`" alt="">
      <div class="im-filters">
        <button v-for="f in FILTERS" :key="f.key" type="button" class="im-filter"
          :class="{ active: filter === f.key }" :aria-pressed="filter === f.key"
          @click="filter = f.key">
          <span>{{ f.label }}<i v-if="f.key === 'all' && (unreadTotal || appUnread)" class="im-unread-dot" aria-label="有未读消息" /></span>
          <img v-if="filter === f.key" :src="indicator" alt="">
        </button>
      </div>
      <button type="button" class="im-nav__btn" aria-label="搜索" @click="router.push('/message/search')"><ImIcon name="search" :size="20" /></button>
      <button ref="trigger" type="button" class="im-nav__btn" aria-label="新建" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"><img :src="addIcon" width="20" alt=""></button>
      <template v-if="menuOpen">
        <div class="im-dismiss" @click="closeMenu" />
        <div class="im-quick" @focusout="leaveMenu">
          <button v-for="item in quick" :key="item.label" type="button" @click="go(item)">
            <ImIcon v-if="item.svg" :name="item.svg" :size="16" /><img v-else :src="item.icon" alt="">{{ item.label }}
          </button>
        </div>
      </template>
    </div>

    <div class="im-scroll">
      <!-- 「i吉祥」应用消息（与管理后台审批动作共享同一份数据；点击进通知列表） -->
      <button type="button" class="im-session" v-if="filter === 'all' || (filter === 'unread' && appUnread)" @click="router.push('/message/app-notice')">
        <ImAvatar :name="noticeApps.ijx.name" :src="IJX_APP_AVATAR" :icon="IJX_APP_ICON" :badge="appUnread" :size="45" color="#fff" framed />
        <span class="im-session__main">
          <span class="im-session__top">
            <span class="im-session__name">{{ noticeApps.ijx.name }}</span>
            <span class="im-session__time">{{ appTime }}</span>
          </span>
          <span class="im-session__bottom">
            <span class="im-session__preview">{{ appPreview }}</span>
          </span>
        </span>
      </button>
      <template v-if="filter === 'all'">
        <button v-for="key in otherApps" :key="key" type="button" class="im-session"
          @click="router.push({ path: '/message/app-notice', query: { app: key } })">
          <ImAvatar :name="noticeApps[key].name" :src="noticeApps[key].avatar" :size="45" color="#fff" />
          <span class="im-session__main">
            <span class="im-session__top"><span class="im-session__name">{{ noticeApps[key].name }}</span></span>
            <span class="im-session__bottom"><span class="im-session__preview">{{ noticePreview(key) }}</span></span>
          </span>
        </button>
      </template>
      <!-- 反馈沟通会话（与管理后台/PC 客户端共享同一份模拟数据；点击进反馈详情） -->
      <button
        v-for="fc in feedbackConversations"
        :key="fc.id"
        type="button"
        class="im-session"
        @click="router.push(`/profile/feedback/${fc.feedbackId}`)"
      >
        <ImAvatar name="反馈" icon="馈" :size="45" />
        <span class="im-session__main">
          <span class="im-session__top">
            <span class="im-session__name">{{ fc.title }}</span>
            <span class="im-session__time">{{ fc.updatedAt.slice(11, 16) }}</span>
          </span>
          <span class="im-session__bottom">
            <span class="im-session__preview">{{ fc.messages[fc.messages.length - 1]?.text?.split('\n')[0] || '' }}</span>
          </span>
        </span>
      </button>
      <template v-if="list.length">
        <button
          v-for="s in list"
          :key="s.id"
          type="button"
          class="im-session"
          :class="{ pinned: s.pinned }"
          @click="router.push('/message/chat/' + s.id)"
        >
          <ImAvatar :name="sessionAvatarLabel(state, s)" :icon="sessionIcon(state, s)" :session="s" :state="state" :badge="s.unread || 0" :size="45" />
          <span class="im-session__main">
            <span class="im-session__top">
              <span class="im-session__name">{{ sessionTitle(state, s) }}</span>
              <span class="im-session__time">{{ sessionLastLabel(s.lastTs) || s.lastTime }}</span>
            </span>
            <span class="im-session__bottom">
              <span class="im-session__preview" :class="{ 'im-session__mention': hasUnreadMention(state, s) }">{{ sessionPreview(state, s.id) }}</span>
              <span class="im-session__flags">
                <ImIcon v-if="s.pinned" name="pin" :size="14" /> <ImIcon v-if="s.mute" name="mute" :size="14" /> <ImIcon v-if="s.starred" name="star" :size="14" />
              </span>
            </span>
          </span>
        </button>
      </template>
      <ImEmpty v-else-if="filter !== 'all' && !(filter === 'unread' && appUnread)" :title="emptyTitle" desc="切换筛选条件或发起新会话" :action-text="emptyActionText" @action="onEmptyAction" />
      <div class="im-extra-links">
        <button v-for="item in MENU" :key="item.label" type="button" @click="go(item)">{{ item.label }}</button>
      </div>
      <div class="im-tabbar-space" />
    </div>
  </div>
</template>

<script setup>
import ImIcon from '../components/im/ImIcon.vue'
import { computed, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import indicator from '../assets/message/indicator.png'
import addIcon from '../assets/message/add.png'
import startGroup from '../assets/message/start-group.png'
import groups from '../assets/message/groups.png'
import scan from '../assets/message/scan.png'
import ImAvatar from '../components/im/ImAvatar.vue'

import ImEmpty from '../components/im/ImEmpty.vue'
import messageHeaderBg2x from '../assets/message/pic-performance-bg@2x.png'
import messageHeaderBg from '../assets/message/header.png'
import { useImState, imStore, sessionLastLabel } from '../im/store'
import {
  filterSessions, hasUnreadMention, sessionAvatarLabel, sessionIcon, sessionPreview, sessionTitle
} from '../im/selectors'
import { totalUnread } from '../im/data/utils'
import { confirmBox, toast } from '../im/ui'
import { useImTask } from '../im/task'
import { noticePreview, noticeApps, noticeAppKeys } from '../../data/noticeTemplates'
import { getFeedbackConversations, subscribeFeedbackConversations } from '../../data/feedbackConversations'
import {
  IJX_APP_AVATAR, IJX_APP_ICON,
  getAppNotices, subscribeAppNotices
} from '../../data/appNotices'

const router = useRouter()
const state = useImState()
const filter = ref('all')
const menuOpen = ref(false)

/* 反馈沟通会话：与管理后台「联系用户」共享同一份数据 */
const feedbackConversations = ref([])
function refreshFeedbackConversations() {
  feedbackConversations.value = getFeedbackConversations()
}
refreshFeedbackConversations()
subscribeFeedbackConversations(refreshFeedbackConversations)

/* 「i吉祥」应用消息：与管理后台审批动作共享同一份数据，未读数由同一份记录派生 */
const otherApps = noticeAppKeys.filter(key => key !== 'ijx')
const appNotices = ref([])
const appUnread = computed(() => appNotices.value.filter(notice => !notice.read).length)
const appPreview = computed(() => noticePreview('ijx', appNotices.value))
const appTime = computed(() => appNotices.value[0]?.time?.slice(11, 16) || '')
function refreshAppNotices() {
  appNotices.value = getAppNotices()
}
refreshAppNotices()
const unsubscribeAppNotices = subscribeAppNotices(refreshAppNotices)
onUnmounted(() => unsubscribeAppNotices())
const trigger = ref(null)
function closeMenu() {
  if (!menuOpen.value) return
  menuOpen.value = false
  trigger.value?.focus()
}
function leaveMenu(event) {
  if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.value) menuOpen.value = false
}
const FILTERS = [
  { key: 'all', label: '消息' },
  { key: 'unread', label: '未读' },
  { key: 'mention', label: '@我' }
]
const quick = [
  { icon: startGroup, label: '发起群聊', path: '/message/group/create' },
  { icon: groups, label: '我的群聊', path: '/message/contacts?scope=groups' },
  { svg: 'contacts', label: '通讯录', path: '/message/contacts', toast: '已进入通讯录（原型演示）' },
  { icon: scan, label: '扫一扫', path: '/message/scan' }
]
const MENU = [
  { label: '通讯录', path: '/message/contacts' },
  { label: '员工服务', path: '/message/contacts?scope=service' },
  { label: '消息应用', path: '/message/contacts?scope=apps' },
  { label: '恢复演示数据', action: 'reset' }
]
const list = computed(() => filterSessions(state.value, filter.value))
const unreadTotal = computed(() => totalUnread(state.value.sessions.filter(s => s.type !== 'im-app')))
const emptyTitle = computed(() => filter.value === 'mention' ? '暂无未读的 @消息' : filter.value === 'unread' ? '暂无未读会话' : '暂无会话')
const emptyActionText = computed(() => filter.value === 'all' ? '发起新会话' : '查看全部会话')

const { run } = useImTask()

function onEmptyAction() {
  if (filter.value === 'all') router.push('/message/contacts')
  else filter.value = 'all'
}

async function resetDemo() {
  if (!await confirmBox('恢复演示数据', '将清除本机新增与修改的消息、会话、群资料，回到初始演示数据。', '恢复')) return
  await run('恢复演示数据', () => imStore.getState().resetDemoData(), '演示数据已恢复')
}

function go(item) {
  menuOpen.value = false
  if (item.action === 'reset') { resetDemo(); return }
  if (item.toast) toast(item.toast)
  router.push(item.path)
}
</script>
