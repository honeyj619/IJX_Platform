<template>
  <div class="im-avatar" :class="{ 'im-avatar--round': round, 'im-avatar--framed': framed }" :style="{ width: size + 'px', height: size + 'px', background: color }">
    <div v-if="members.length" class="im-mosaic" :style="{ '--cols': members.length > 4 ? 3 : Math.min(2, members.length) }">
      <span v-for="member in members" :key="member.id">
        <img v-if="member.src" :src="member.src" alt="">
        <template v-else>{{ shortName(member.name) }}</template>
      </span>
    </div>
    <ImIcon v-else-if="symbol" :name="symbol" :size="Math.round(size * .62)" />
    <img v-else-if="src && !failed" :src="src" :alt="name" @error="failed = true">
    <span v-else class="im-avatar__text" :style="{ fontSize: Math.round(size * .34) + 'px' }">{{ icon || shortName(name) }}</span>
    <span v-if="badge > 0" class="im-avatar__badge" :class="{ 'is-dot': session && session.type !== 'single' }" :aria-label="badge + '条未读'">{{ badge > 99 ? '99+' : badge }}</span>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import ImIcon from './ImIcon.vue'
import { displayName, getGroup } from '../../im/selectors'
import { getPersonAvatar } from '../../im/data/people'

const props = defineProps({
  session: Object,
  state: Object,
  name: { type: String, default: '' },
  src: { type: String, default: '' },
  icon: { type: String, default: '' },
  size: { type: Number, default: 44 },
  badge: { type: Number, default: 0 },
  round: { type: Boolean, default: false },
  /** 白底图片头像（如应用品牌 LOGO）在白色列表上需要一条细边框区分边界 */
  framed: { type: Boolean, default: false },
  /** 指定底色（应用标识等固定身份用它覆盖按名称散列出的颜色） */
  color: { type: String, default: '' }
})
const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
function shortName(name) {
  return Array.from(name.trim()).slice(-2).join('') || '人'
}
const members = computed(() => {
  if (props.session?.type !== 'group') return []
  return (getGroup(props.state, props.session.targetId)?.members || []).slice(0, 9).map(id => {
    const name = displayName(props.state, id)
    return { id, name, src: getPersonAvatar(name) }
  })
})
const symbol = computed(() => {
  if (props.session?.type === 'service-inbox') return 'send'
  if (props.session?.type === 'im-app') return props.session.targetId === 'app-todo' ? 'bell' : 'megaphone'
  return ''
})
const color = computed(() => failed.value ? 'var(--color-brand-link)' : props.color ||
  ({ send: 'var(--color-brand-primary-strong)', bell: 'var(--color-brand-gold)', megaphone: '#e9a23b' }[symbol.value] || 'var(--color-brand-link)'))
</script>
