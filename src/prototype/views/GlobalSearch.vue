<template>
  <div class="finder">
    <header>
      <label><ImIcon name="search" :size="17"/><input ref="field" v-model="query" type="search" :placeholder="active==='全部' ? '搜索人员、消息、流程、工作台应用等' : '搜索'+active" @keydown.enter="remember"></label>
      <button @click="router.back()">取消</button>
    </header>
    <nav aria-label="搜索分类">
      <button v-for="name in tabs" :key="name" :aria-pressed="active === name" @click="select(name,$event)">{{ name }}</button>
    </nav>
    <main ref="list">
      <template v-if="!term">
        <section v-if="history.length"><h3>最近搜索<button @click="save([])">清空</button></h3>
          <button v-for="word in history" :key="word" class="chip" @click="query=word">{{ word }}</button>
        </section>
      </template>
      <template v-else>
        <section v-if="active==='日程' || active==='流程'" class="filters">
          <template v-if="active==='日程'">
            <input v-model="person" placeholder="组织人或参与人">
            <input v-model="start" type="date" aria-label="开始日期"> 至 <input v-model="end" type="date" aria-label="结束日期">
          </template>
          <select v-else v-model="system"><option value="">全部系统</option><option v-for="s in systems" :key="s">{{ s }}</option></select>
          <button @click="reset">重置</button>
        </section>
        <section v-for="group in visible" :key="group.name">
          <h3>{{ group.name }}<span>{{ group.items.length }}</span></h3>
          <button v-for="(row,i) in group.items.slice(0,limit)" :key="i" class="hit" @click="open(row)">
            <img v-if="row.icon" :src="row.icon" alt="">
            <i v-else><ImIcon :name="icons[group.name] || 'file'" :size="19"/></i>
            <span><strong>{{ row.title }}</strong><small>{{ row.description }}</small></span><ImIcon name="chevron" :size="15"/>
          </button>
          <button v-if="group.items.length>limit" class="more" @click="more(group.name)">{{ active==='全部' && tabs.includes(group.name) ? '在'+group.name+'中搜索更多' : '加载更多' }}</button>
        </section>
        <p v-if="!visible.length">未找到相关结果，请尝试其他关键词</p>
      </template>
    </main>
    <div v-if="detail" class="shade" @click.self="detail=null">
      <section role="dialog"><h3>{{ detail.title }}</h3><p>{{ detail.description }}</p>
        <button v-if="detail.tile" class="more" @click="router.push({path:'/workspace',query:{q:detail.title}})">在工作台查看</button>
        <button class="more" @click="detail=null">返回结果</button>
      </section>
    </div>
  </div>
</template>
<script setup>
import { computed, ref, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ImIcon from '../components/im/ImIcon.vue'
import { useImState } from '../im/store'
import { searchContacts, searchRecords, searchSessions, sessionTitle } from '../im/selectors'
import { searchGlobalItems, GLOBAL_SEARCH_CATEGORY_LABELS } from '../../data/globalSearch'
import { noticeDirectory } from '../../data/noticeTemplates'
import { defaultApps, recoApps, svcApps } from '../data/tiles'
import { docLists, aboutEntries, mallGoods, travelPicks } from '../data/home'

const router=useRouter(), route=useRoute(), state=useImState()
const icons={人员:'contacts',消息:'chat',消息应用:'bell',日程:'schedule',文档:'file',待办:'check',流程:'chain',工作台应用:'apps'}
const tabs=['全部',...Object.keys(icons)]
const query=ref(String(route.query.q || '')), term=computed(()=>query.value.trim())
const active=ref(tabs.includes(route.query.tab)?route.query.tab:'全部')
const field=ref(), list=ref(), detail=ref(null), limit=ref(active.value==='全部'?3:10)
const person=ref(''),start=ref(''),end=ref(''),system=ref('')
const history=ref([])
const key='ijx.search.'+(state.value.meId || 'demo')
onMounted(()=>{
  field.value.focus()
  try { history.value=JSON.parse(sessionStorage.getItem(key)||'[]') } catch {}
})
function save(words){
  history.value=words
  try { sessionStorage.setItem(key,JSON.stringify(words)) } catch {}
}
function remember(){
  if(term.value) save([term.value,...history.value.filter(w=>w!==term.value)].slice(0,10))
}
function reset(){ person.value=start.value=end.value=system.value='' }
watch([term,active],reset)
watch([term,active,person,start,end,system],()=>{
  limit.value=active.value==='全部'?3:10
  if(list.value) list.value.scrollTop=0
})
function select(name,e){
  active.value=name
  if(e?.target) e.currentTarget.scrollIntoView({block:'nearest',inline:'center'})
  nextTick(()=>{ if(!term.value) field.value.focus() })
}
function more(name){
  if(!tabs.includes(name)) limit.value+=10
  else if(active.value==='全部') select(name)
  else limit.value+=10
}
const tiles=[...new Map([...svcApps,...recoApps,...defaultApps].map(a=>[a.name,a])).values()]
const business=computed(()=>searchGlobalItems(term.value,['calendar','documents','todos','processes']))
const systems=computed(()=>[...new Set(business.value.map(r=>r.system).filter(Boolean))])
const visible=computed(()=>{
  const q=term.value,s=state.value
  if(!q) return []
  const matches=v=>v?.toLowerCase().includes(q.toLowerCase())
  const groups=Object.fromEntries(Object.keys(icons).map(k=>[k,[]]))
  groups.人员=searchContacts(s,q).map(c=>({title:c.name,description:c.dept||c.job,path:'/message/contact/'+c.id}))
  groups.消息=[
    ...searchSessions(s,q).map(x=>({title:sessionTitle(s,x),description:'会话',path:'/message/chat/'+x.id})),
    ...searchRecords(s,q).map(h=>({title:h.title,description:h.text,path:'/message/chat/'+h.sessionId,args:{messageId:h.msgId}}))
  ]
  groups.消息应用=noticeDirectory.filter(a=>[a.name,a.desc,...a.keywords].some(matches)).map(a=>({
    title:a.name,description:a.desc,icon:a.avatar,path:'/message/app-notice',args:a.key==='ijx'?{}:{app:a.key}
  }))
  groups.工作台应用=tiles.filter(a=>matches(a.name)).map(a=>({title:a.name,description:'工作台应用',tile:true,icon:a.icon}))
  for(const row of business.value){
    if(row.category==='processes' && system.value && system.value!==row.system) continue
    if(row.category==='calendar'){
      const day=row.startAt?.slice(0,10)
      if((start.value && day<start.value)||(end.value && day>end.value)) continue
      if(person.value && ![row.organizer,...(row.participants||[])].some(v=>v?.includes(person.value))) continue
    }
    groups[GLOBAL_SEARCH_CATEGORY_LABELS[row.category]].push(row)
  }
  if(active.value==='全部'){
    groups.企业信息=Object.values(docLists).flat().filter(d=>matches(d.title))
    groups.内容推荐=[...aboutEntries,...mallGoods,...travelPicks].filter(d=>matches(d.title)||matches(d.sub))
  }
  return Object.entries(groups).filter(([k,v])=>v.length && (active.value==='全部'||active.value===k)).map(([name,items])=>({name,items}))
})
async function open(row){
  remember()
  if(!row.path){detail.value=row;return}
  await router.replace({path:'/search',query:{q:term.value,tab:active.value}})
  router.push({path:row.path,query:row.args})
}
</script>
<style scoped>
.finder{height:100dvh;min-height:0;display:flex;flex-direction:column;background:#f5f6f8;color:#232736;font-size:14px;position:relative;--accent:var(--color-brand-primary,#f53a71)}
button,input,select{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
header,nav,label,.hit,h3,.filters{display:flex;align-items:center;gap:10px}
header,nav{padding:12px 16px;background:white}
header button,h3 button,.more,.filters button{color:var(--accent)}
label{flex:1;min-width:0;background:#f3f4f6;border-radius:20px;padding:9px 13px;color:#777}
label input{width:100%;min-width:0;outline:none;color:#222}
nav{overflow:auto;white-space:nowrap;gap:20px;padding-block:0;scrollbar-width:none;flex:none}
nav button{padding:10px 0;border-bottom:2px solid transparent}
nav button[aria-pressed=true]{color:var(--accent);border-color:currentColor;font-weight:600}
main{flex:1;overflow:auto;padding-bottom:32px}
section{background:white;margin-top:9px;padding:14px 16px}
h3{margin:0 0 8px;font-size:14px;justify-content:space-between}
h3 span,small,p{color:#858893;font-size:13px;font-weight:400}
i{color:var(--accent)}
.chip{padding:6px 12px;background:#f5f6f8;margin:4px;border-radius:18px;max-width:100%;overflow-wrap:anywhere}
.hit{width:100%;padding:11px 0;text-align:left;border-bottom:1px solid #f2f3f6}
.hit span{min-width:0;flex:1}
strong,small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
strong{font-weight:500;font-size:15px}
small{margin-top:4px}
i,img{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#f7f3f5}
.more{width:100%;padding-top:12px}
.filters{flex-wrap:wrap}
.filters input,.filters select{max-width:100%;border-bottom:1px solid #eee;font-size:12px}
p{text-align:center;padding:25px 0}
.shade{position:absolute;inset:0;background:#0005;display:flex;align-items:end;z-index:10}
.shade section{width:100%;border-radius:18px 18px 0 0;padding:24px}
</style>
