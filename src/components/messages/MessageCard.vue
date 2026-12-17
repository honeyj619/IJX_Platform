<script setup lang="ts">
import { ref } from 'vue'

type Action = { label: string; disabled?: boolean; run: () => void }
defineProps<{
  avatar?: string
  sender?: string
  title: string
  status?: string
  content?: string
  summary?: string
  fields?: { label: string; value?: string }[]
  items?: { id: string; title: string; description?: string; status?: string; open?: () => void }[]
  time?: string
  open?: () => void
  actions: Action[][]
}>()
defineOptions({ inheritAttrs: false })
const failed = ref(false)
</script>

<template>
  <div class="notice-row">
    <img v-if="avatar && !failed" class="notice-avatar" :src="avatar" :alt="sender" @error="failed = true" />
    <span v-else-if="avatar && sender" class="notice-avatar initials" :aria-label="sender">{{ sender.slice(0, 2) }}</span>
    <article v-bind="$attrs" class="notice-card" :class="{ clickable: open }" @click="open?.()">
      <div class="notice-heading">
        <h3>
          <button v-if="open" class="notice-title" type="button" @click.stop="open()">{{ title }}</button>
          <template v-else>{{ title }}</template>
        </h3>
        <span v-if="status?.trim()">{{ status }}</span>
      </div>
      <p v-if="content?.trim()">{{ content }}</p>
      <p v-if="summary?.trim()">{{ summary }}</p>
      <template v-for="field in fields" :key="field.label">
        <div v-if="field.value?.trim()" class="notice-field"><span>{{ field.label }}</span>{{ field.value }}</div>
      </template>
      <button v-for="item in items" :key="item.id" type="button" class="notice-item"
        :disabled="!item.open && !open" @click.stop="(item.open || open)?.()">
        <span class="notice-heading">{{ item.title }}<span v-if="item.status">{{ item.status }}</span></span>
        <small v-if="item.description">{{ item.description }}</small>
      </button>
      <time v-if="time">{{ time }}</time>
      <div v-for="(group, index) in actions" :key="index" class="notice-actions" @click.stop>
        <button v-for="(action, i) in group" :key="i" type="button" :disabled="action.disabled"
          @click="action.run()">{{ action.label }}</button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.notice-row {
  --ink: var(--color-text-primary, #323233);
  --muted: var(--color-text-secondary, #646566);
  --paper: var(--color-card-bg, white);
  --line: var(--n3, #ebedf0);
  --accent: var(--color-brand-primary, var(--theme-600));
}
.dark .notice-row {
  --ink: #f3f4f6;
  --muted: #cbd5e1;
  --paper: #1f2937;
  --line: #374151;
  --accent: var(--theme-300);
}
.notice-card {
  position: relative;
  flex: 1;
  min-width: 0;
  max-width: 480px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 0 12px 12px 12px;
  background: var(--paper);
  font-size: 14px;
  line-height: 20px;
  overflow-wrap: anywhere;
  color: var(--ink);
}
.notice-row { display: flex; align-items: flex-start; gap: 10px; }
.notice-row + .notice-row { margin-top: 20px; }
.notice-avatar { flex: none; width: 40px; height: 40px; border-radius: 8px; background: white; }
.notice-heading, .notice-field { display: flex; gap: 12px; }
.notice-heading { justify-content: space-between; align-items: baseline; }
.notice-heading h3 { font-size: 16px; line-height: 24px; font-weight: 600; }
.notice-heading span, .notice-field span, time { color: var(--muted); font-size: 13px; flex-shrink: 0; }
.notice-field span { min-width: 4em; max-width: 42%; }
.notice-card > * + * { margin-top: 8px; }
.notice-card time { display: block; }
.notice-card .notice-actions {
  display: flex;
  width: calc(100% + 32px);
  min-height: 44px;
  margin: 14px -16px -16px;
  border-top: 1px solid var(--line);
}
.notice-actions + .notice-actions { margin-top: 16px; }
.notice-actions button {
  flex: 1;
  min-height: 44px;
  color: var(--accent);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.clickable { cursor: pointer; }
.notice-title { text-align: left; font: inherit; }
.notice-actions button + button { border-left: 1px solid var(--line); }
.notice-actions button:enabled:hover { background: color-mix(in srgb, var(--accent) 6%, transparent); }

.initials { display: grid; place-items: center; background: var(--accent); color: white; font-size: 14px; }
.notice-card p { white-space: pre-line; }

.notice-item { display: block; width: 100%; text-align: left; padding-top: 8px; border-top: 1px solid var(--line); }
.notice-item small { color: var(--muted); font-size: 13px; }
.notice-item:enabled:hover { color: var(--accent); }
.notice-actions button:disabled { color: var(--muted); opacity: .65; cursor: default; }
.notice-actions button { min-width: 0; padding: 4px; overflow-wrap: anywhere; }
</style>
