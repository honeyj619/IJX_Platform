import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plane,
  Bot,
  Building2,
  CalendarDays,
  ChevronRight,
  FileText,
  ListTodo,
  MessageCircle,
  MessagesSquare,
  Search,
  Sparkles,
  UserRound,
  Workflow,
  X,
} from 'lucide-react';
import {
  GLOBAL_SEARCH_CATEGORY_LABELS,
  GLOBAL_SEARCH_CATEGORY_ORDER,
  buildScheduleTimeRange,
  filterScheduleItemsByRange,
  getScheduleDefaultWindow,
  searchGlobalItems,
  sortProcessSearchItems,
  sortProcessSystems,
  type GlobalSearchCategory,
  type GlobalSearchItem,
  type GlobalSearchNavigationState,
  type GlobalSearchTarget,
  type ScheduleTimeFilter,
  type ScheduleTimePreset,
} from '../data/globalSearch';
import { searchContacts } from '../utils/personSearch';

const webCategories = GLOBAL_SEARCH_CATEGORY_ORDER.filter(c =>
  !['groups', 'chat-records', 'message-apps', 'system-apps'].includes(c));

interface GlobalSearchDialogProps {
  showingDetail?: boolean;
  onWebResult?: (item: GlobalSearchItem) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onClose: () => void;
}

type SearchFilter = 'all' | GlobalSearchCategory;

// 分类结果分页：与全部视图「每类最多 3 条」规则同源，分类页按 10 条/页向下懒加载
const SEARCH_PAGE_SIZE = 10;

// 日程时间快捷选项：选中后自动带出开始/截止日期，仍可手工修改为自定义区间
const SCHEDULE_TIME_OPTIONS: Array<{ value: ScheduleTimePreset; label: string }> = [
  { value: 'today', label: '今天' },
  { value: 'week', label: '最近一周' },
  { value: 'month', label: '最近一个月' },
  { value: 'quarter', label: '最近三个月' },
];

const DEFAULT_SCHEDULE_RANGE = buildScheduleTimeRange('quarter');

const categoryIcons: Record<GlobalSearchCategory, typeof Search> = {
  people: UserRound,
  groups: MessagesSquare,
  'chat-records': MessageCircle,
  'message-apps': Sparkles,
  calendar: CalendarDays,
  documents: FileText,
  todos: ListTodo,
  processes: Workflow,
  'business-systems': Building2,
  'system-apps': Sparkles,
};

const createNavigationState = (
  query: string,
  target: GlobalSearchTarget,
  assistantQuery?: string,
): GlobalSearchNavigationState => ({
  globalSearch: {
    requestId: `search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    query,
    target,
    assistantQuery,
  },
});

function HighlightedText({ text, query }: { text: string; query: string }) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return <>{text}</>;
  const index = text.toLocaleLowerCase().indexOf(normalized);
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded bg-amber-100 px-0.5 text-inherit">{text.slice(index, index + normalized.length)}</mark>
      {text.slice(index + normalized.length)}
    </>
  );
}

function ResultRow({ item, query, onClick }: { item: GlobalSearchItem; query: string; onClick: () => void }) {
  const Icon = categoryIcons[item.category];
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 group-hover:bg-theme-50 group-hover:text-theme-600">
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-gray-900">
          <HighlightedText text={item.title} query={query} />
        </span>
        {(item.description || item.flowType) && (
          <span className="mt-0.5 block truncate text-xs text-gray-500">
            <HighlightedText text={item.flowType ? `${item.flowType} · ${item.description}` : item.description} query={query} />
          </span>
        )}
      </span>
      {item.occurredOn ? (
        <span className="shrink-0 text-xs tabular-nums text-gray-400">{item.occurredOn}</span>
      ) : (
        <ChevronRight size={16} className="shrink-0 text-gray-300 group-hover:text-theme-500" />
      )}
    </button>
  );
}

function ResultSection({
  category,
  items,
  query,
  onItemClick,
  onMore,
  totalCount,
  showCount = true,
}: {
  category: GlobalSearchCategory;
  items: GlobalSearchItem[];
  query: string;
  onItemClick: (item: GlobalSearchItem) => void;
  onMore?: () => void;
  totalCount?: number;
  showCount?: boolean;
}) {
  if (items.length === 0) return null;
  const Icon = categoryIcons[category];
  return (
    <section className="overflow-hidden border-b border-gray-100 last:border-b-0">
      <div className="flex items-center gap-2 bg-gray-50/70 px-4 py-2.5">
        <Icon size={15} className="text-gray-500" />
        <h3 className="text-sm font-semibold text-gray-800">{GLOBAL_SEARCH_CATEGORY_LABELS[category]}</h3>
        {showCount && <span className="text-xs text-gray-400">{totalCount ?? items.length} 条</span>}
      </div>
      <div className="divide-y divide-gray-100">
        {items.map(item => <ResultRow key={item.id} item={item} query={query} onClick={() => onItemClick(item)} />)}
      </div>
      {onMore && (
        <button
          type="button"
          onClick={onMore}
          className="flex w-full items-center justify-between border-t border-gray-100 px-4 py-2.5 text-sm font-medium text-theme-600 hover:bg-theme-50/60"
        >
          <span>在{GLOBAL_SEARCH_CATEGORY_LABELS[category]}中搜索更多</span>
          <ChevronRight size={15} />
        </button>
      )}
    </section>
  );
}

export default function GlobalSearchDialog({ query, onQueryChange, onClose, onWebResult, showingDetail }: GlobalSearchDialogProps) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SearchFilter>('all');
  const normalizedQuery = query.trim();
  const categories: readonly GlobalSearchCategory[] = onWebResult ? webCategories : GLOBAL_SEARCH_CATEGORY_ORDER;
  const results = useMemo(() => searchGlobalItems(query, categories), [query, categories]);
  const [visibleCount, setVisibleCount] = useState(SEARCH_PAGE_SIZE);
  const [processSystem, setProcessSystem] = useState<'all' | string>('all');
  // 日程筛选：组织人 / 参与人（单选人名）+ 时间区间（默认最近三个月 = 当前日期前后各一个月）
  const [scheduleOrganizer, setScheduleOrganizer] = useState('');
  const [scheduleParticipant, setScheduleParticipant] = useState('');
  const [scheduleTimePreset, setScheduleTimePreset] = useState<ScheduleTimeFilter>('quarter');
  const [scheduleStart, setScheduleStart] = useState(DEFAULT_SCHEDULE_RANGE.start);
  const [scheduleEnd, setScheduleEnd] = useState(DEFAULT_SCHEDULE_RANGE.end);

  // 搜索词、分类、流程系统或日程筛选变化时分页重新计数；搜索词与分类变化时流程系统筛选复位
  useEffect(() => {
    setVisibleCount(SEARCH_PAGE_SIZE);
  }, [normalizedQuery, filter, processSystem, scheduleOrganizer, scheduleParticipant, scheduleStart, scheduleEnd]);

  useEffect(() => {
    setProcessSystem('all');
  }, [normalizedQuery, filter]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showingDetail) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showingDetail]);

  const groupedResults = useMemo(() => new Map(
    categories.map(category => [
      category,
      results.filter(item => item.category === category),
    ]),
  ), [results, categories]);

  // 流程结果按模拟接口响应速度排序（OA系统最先），供全部视图前 3 条与流程 tab 分组复用
  const processResults = groupedResults.get('processes') ?? [];
  const sortedProcessResults = useMemo(
    () => sortProcessSearchItems(processResults),
    [processResults],
  );
  const processSystems = useMemo(
    () => sortProcessSystems([...new Set(sortedProcessResults
      .map(item => item.system)
      .filter((system): system is string => Boolean(system)))]),
    [sortedProcessResults],
  );

  // 日程：全部视图固定窗口（当前日期一个月前 ~ 当前日期所在自然周），按开始时间倒序取前 3 条
  const calendarResults = groupedResults.get('calendar') ?? [];
  const allViewCalendarResults = useMemo(() => {
    const defaultWindow = getScheduleDefaultWindow();
    return filterScheduleItemsByRange(calendarResults, defaultWindow.start, defaultWindow.end);
  }, [calendarResults]);

  const visibleFilteredResults = useMemo(() => {
    if (filter === 'all') return [];
    let categoryResults = groupedResults.get(filter) ?? [];
    if (filter === 'calendar') {
      const matchedByPeople = categoryResults.filter(item =>
        (!scheduleOrganizer || item.organizer === scheduleOrganizer)
        && (!scheduleParticipant || (item.participants ?? []).includes(scheduleParticipant)));
      return filterScheduleItemsByRange(matchedByPeople, scheduleStart, scheduleEnd);
    }
    if (filter === 'processes' && processSystem !== 'all') {
      categoryResults = categoryResults.filter(item => item.system === processSystem);
    }
    return categoryResults;
  }, [
    filter,
    groupedResults,
    processSystem,
    scheduleOrganizer,
    scheduleParticipant,
    scheduleStart,
    scheduleEnd,
  ]);

  const scheduleFiltersActive = Boolean(scheduleOrganizer || scheduleParticipant)
    || scheduleTimePreset !== 'quarter'
    || scheduleStart !== DEFAULT_SCHEDULE_RANGE.start
    || scheduleEnd !== DEFAULT_SCHEDULE_RANGE.end;

  const resetScheduleFilters = () => {
    setScheduleOrganizer('');
    setScheduleParticipant('');
    setScheduleTimePreset('quarter');
    setScheduleStart(DEFAULT_SCHEDULE_RANGE.start);
    setScheduleEnd(DEFAULT_SCHEDULE_RANGE.end);
  };

  const applySchedulePreset = (preset: ScheduleTimePreset) => {
    const range = buildScheduleTimeRange(preset);
    setScheduleTimePreset(preset);
    setScheduleStart(range.start);
    setScheduleEnd(range.end);
  };

  const pagedFilteredResults = useMemo(
    () => visibleFilteredResults.slice(0, visibleCount),
    [visibleCount, visibleFilteredResults],
  );
  const hasMoreFilteredResults = visibleFilteredResults.length > pagedFilteredResults.length;

  const handleResultsScroll = (event: React.UIEvent<HTMLDivElement>) => {
    if (!hasMoreFilteredResults) return;
    const el = event.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
      setVisibleCount(count => count + SEARCH_PAGE_SIZE);
    }
  };

  const openTarget = (target: GlobalSearchTarget, assistantQuery?: string) => {
    const path = target.type === 'message' ? '/pc_client' : target.path;
    navigate(path, { state: createNavigationState(normalizedQuery, target, assistantQuery) });
    onClose();
  };

  const handleItemClick = (item: GlobalSearchItem) => onWebResult ? onWebResult(item) : openTarget(item.target);
  const selectFilter = (nextFilter: SearchFilter) => setFilter(nextFilter);

  let body: ReactNode;
  if (!normalizedQuery) {
    body = (
      <div className="flex min-h-[360px] flex-col items-center justify-center px-6 text-center" data-requirement-id="custom-20261126-001">
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-gray-400">
          <Search size={22} />
        </span>
        <p className="text-sm font-medium text-gray-700">输入关键词搜索协同平台内容</p>
        <p className="mt-1 text-xs text-gray-400">{categories.map(c => GLOBAL_SEARCH_CATEGORY_LABELS[c]).join(' · ')}</p>
      </div>
    );
  } else if (results.length === 0) {
    body = (
      <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
        <p className="text-sm font-medium text-gray-700">未找到与“{normalizedQuery}”相关的结果</p>
        <p className="mt-1 text-xs text-gray-400">请尝试其他关键词</p>
      </div>
    );
  } else if (filter === 'all') {
    body = (
      <div>
        {categories.map(category => {
          // 流程按来源系统响应速度排序取前 3；日程按默认窗口（一个月前 ~ 本自然周）时间倒序取前 3
          const categoryResults = category === 'processes'
            ? sortedProcessResults
            : category === 'calendar'
              ? allViewCalendarResults
              : groupedResults.get(category) ?? [];
          return (
            <ResultSection
              key={category}
              category={category}
              items={categoryResults.slice(0, 3)}
              query={normalizedQuery}
              onItemClick={handleItemClick}
              totalCount={categoryResults.length}
              showCount={category !== 'processes'}
              onMore={categoryResults.length > 3 ? () => selectFilter(category) : undefined}
            />
          );
        })}
      </div>
    );
  } else if (filter === 'calendar') {
    // 日程：左侧结果（按时间倒序，10 条/页懒加载）+ 右侧筛选栏（组织人 / 参与人 / 时间）
    body = (
      <div className="flex items-start">
        <div className="min-w-0 flex-1">
          {visibleFilteredResults.length > 0 ? (
            <>
              <ResultSection
                category="calendar"
                items={pagedFilteredResults}
                query={normalizedQuery}
                onItemClick={handleItemClick}
                totalCount={visibleFilteredResults.length}
              />
              {hasMoreFilteredResults && (
                <div className="flex items-center justify-center gap-2 py-3 text-xs text-gray-400">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-200 border-t-theme-500" />
                  <span>加载中…（{pagedFilteredResults.length}/{visibleFilteredResults.length}）</span>
                </div>
              )}
            </>
          ) : (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 px-6 text-center">
              <p className="text-sm text-gray-500">当前筛选条件下暂无日程</p>
              {scheduleFiltersActive && (
                <button type="button" onClick={resetScheduleFilters} className="text-xs font-medium text-theme-600 hover:text-theme-700">
                  重置筛选条件
                </button>
              )}
            </div>
          )}
        </div>
        <aside
          className="sticky top-0 w-[214px] shrink-0 space-y-4 border-l border-gray-100 px-3.5 py-3"
          data-requirement-id="custom-20261202-001"
        >
          <section>
            <h4 className="mb-1.5 text-xs font-medium text-gray-700">组织人</h4>
            <SchedulePersonFilter
              placeholder="搜索组织人"
              value={scheduleOrganizer}
              onChange={setScheduleOrganizer}
            />
          </section>
          <section>
            <h4 className="mb-1.5 text-xs font-medium text-gray-700">参与人</h4>
            <SchedulePersonFilter
              placeholder="搜索参与人"
              value={scheduleParticipant}
              onChange={setScheduleParticipant}
            />
          </section>
          <section>
            <h4 className="mb-1.5 text-xs font-medium text-gray-700">时间</h4>
            <div className="space-y-1.5">
              {SCHEDULE_TIME_OPTIONS.map(option => (
                <button
                  type="button"
                  key={option.value}
                  onClick={() => applySchedulePreset(option.value)}
                  className="flex w-full items-center gap-2 text-left text-xs text-gray-600 hover:text-gray-900"
                >
                  <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${scheduleTimePreset === option.value ? 'border-theme-600' : 'border-gray-300'}`}>
                    {scheduleTimePreset === option.value && <span className="h-1.5 w-1.5 rounded-full bg-theme-600" />}
                  </span>
                  {option.label}
                </button>
              ))}
            </div>
            <div className="mt-2 space-y-1.5">
              <input
                type="date"
                value={scheduleStart}
                max={scheduleEnd}
                onChange={event => {
                  setScheduleStart(event.target.value);
                  setScheduleTimePreset('custom');
                }}
                aria-label="开始日期"
                className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none focus:border-theme-400"
              />
              <input
                type="date"
                value={scheduleEnd}
                min={scheduleStart}
                onChange={event => {
                  setScheduleEnd(event.target.value);
                  setScheduleTimePreset('custom');
                }}
                aria-label="截止日期"
                className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none focus:border-theme-400"
              />
            </div>
          </section>
          <button
            type="button"
            onClick={resetScheduleFilters}
            disabled={!scheduleFiltersActive}
            className="text-xs font-medium text-theme-600 hover:text-theme-700 disabled:cursor-not-allowed disabled:text-gray-300"
          >
            重置筛选
          </button>
        </aside>
      </div>
    );
  } else if (filter === 'processes' && processResults.length > 0) {
    body = (
      <div>
        {/* 系统类别二级筛选：全部系统 = 按来源系统分组，每组前 3 条；单系统 = 该系统全部结果（分页懒加载） */}
        <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-2.5">
          <span className="shrink-0 text-xs text-gray-400">系统类别</span>
          <button
            type="button"
            onClick={() => setProcessSystem('all')}
            className={`h-7 shrink-0 rounded-md px-2.5 text-xs font-medium ${processSystem === 'all' ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            全部系统
          </button>
          {processSystems.map(system => (
            <button
              type="button"
              key={system}
              onClick={() => setProcessSystem(system)}
              className={`h-7 shrink-0 rounded-md px-2.5 text-xs font-medium ${processSystem === system ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {system}
            </button>
          ))}
        </div>
        {processSystem === 'all' ? (
          processSystems.map(system => {
            const systemItems = sortedProcessResults
              .filter(item => item.system === system)
              .slice(0, 3);
            return (
              <section key={system} className="border-b border-gray-100 last:border-b-0">
                <div className="flex items-center justify-between bg-gray-50/70 px-4 py-2.5">
                  <span className="text-sm font-semibold text-gray-800">{system}</span>
                  <button
                    type="button"
                    onClick={() => setProcessSystem(system)}
                    className="flex items-center gap-0.5 text-xs font-medium text-theme-600 hover:text-theme-700"
                  >
                    查看更多
                    <ChevronRight size={12} />
                  </button>
                </div>
                <div className="divide-y divide-gray-100">
                  {systemItems.map(item => (
                    <ResultRow key={item.id} item={item} query={normalizedQuery} onClick={() => handleItemClick(item)} />
                  ))}
                </div>
              </section>
            );
          })
        ) : (
          <div>
            <ResultSection
              category="processes"
              items={pagedFilteredResults}
              query={normalizedQuery}
              onItemClick={handleItemClick}
              showCount={false}
            />
            {hasMoreFilteredResults && (
              <div className="flex items-center justify-center gap-2 py-3 text-xs text-gray-400">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-200 border-t-theme-500" />
                <span>加载中…（{pagedFilteredResults.length}/{visibleFilteredResults.length}）</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  } else {
    body = visibleFilteredResults.length > 0 ? (
      <div>
        <ResultSection
          category={filter}
          items={pagedFilteredResults}
          query={normalizedQuery}
          onItemClick={handleItemClick}
          showCount={filter !== 'processes'}
        />
        {hasMoreFilteredResults && (
          <div className="flex items-center justify-center gap-2 py-3 text-xs text-gray-400">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-200 border-t-theme-500" />
            <span>加载中…（{pagedFilteredResults.length}/{visibleFilteredResults.length}）</span>
          </div>
        )}
      </div>
    ) : (
      <div className="flex min-h-[260px] items-center justify-center text-sm text-gray-500">当前分类暂无匹配结果</div>
    );
  }

  if (onWebResult) {
    return (
      <>
        <div style={{position:'relative',overflow:'hidden',background:'linear-gradient(112deg,#4c3868,#955887 52%,#c58098)',padding:normalizedQuery?'38px 0':'76px 0'}}>
          <Plane aria-hidden="true" size={310} strokeWidth={0.65} style={{position:'absolute',right:'7%',top:-52,color:'#ffffff26',transform:'rotate(16deg)'}} />
          <form role="search" style={{display:'flex',position:'relative',width:'min(860px,78%)',margin:'auto',background:'white',height:56,borderRadius:6,overflow:'hidden',boxShadow:'0 6px 24px #32143624'}}
            onSubmit={e => { e.preventDefault(); onQueryChange(query.trim()); document.getElementById('portal-search')?.focus(); }}>
            <input id="portal-search" autoFocus type="search" aria-label="搜索关键词" placeholder="请输入关键词"
              style={{flex:1,padding:'0 22px'}} value={query} onChange={e=>onQueryChange(e.target.value)} />
            <button type="submit" style={{width:134,background:'#b52267',color:'white',fontWeight:600}}>搜索</button>
          </form>
        </div>
        <section aria-label="搜索结果" style={{maxWidth:1140,margin:'24px auto',background:'white',padding:'0 24px 20px'}}>
          <div style={{display:'flex',alignItems:'center',gap:30,borderBottom:'1px solid #eee'}}>
            {(['all',...categories] as SearchFilter[]).map(c=>
              <button key={c} aria-pressed={filter===c} onClick={()=>selectFilter(c)}
                style={{padding:'18px 4px 14px',borderBottom:'3px solid '+(filter===c?'#b52267':'transparent'),color:filter===c?'#b52267':'#484851',fontWeight:filter===c?600:400}}>
                {c==='all'?'全部':GLOBAL_SEARCH_CATEGORY_LABELS[c]}
              </button>)}
          </div>
          <div key={filter + normalizedQuery} style={{maxHeight:'max(360px, calc(100vh - 380px))',overflowY:'auto'}} onScroll={handleResultsScroll}>{body}</div>
        </section>
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/35 p-6 pt-[8vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索"
        className="flex max-h-[84vh] w-full max-w-[900px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        onMouseDown={event => event.stopPropagation()}
      >
        <div className="shrink-0 border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-3" data-requirement-id="custom-20261201-002">
            <Search size={19} className="shrink-0 text-gray-400" />
            <input
              type="search"
              placeholder={onWebResult ? '搜索人员、日程、文档、待办、流程或业务系统' : '搜索人员、群聊、消息应用、流程等'}
              className="h-10 min-w-0 flex-1 border-0 bg-transparent text-base text-gray-900 outline-none placeholder:text-gray-400"
              value={query}
              onChange={event => onQueryChange(event.target.value)}
              autoFocus
            />
            <button type="button" onClick={onClose} className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="关闭">
              <X size={18} />
            </button>
          </div>

          <div className="mt-3 flex gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => selectFilter('all')}
              className={`h-8 shrink-0 rounded-md px-3 text-sm font-medium ${filter === 'all' ? 'bg-theme-50 text-theme-700' : 'text-gray-500 hover:bg-gray-100'}`}
            >
              全部
            </button>
            {categories.map(category => (
              <button
                type="button"
                key={category}
                onClick={() => selectFilter(category)}
                className={`h-8 shrink-0 rounded-md px-3 text-sm font-medium ${filter === category ? 'bg-theme-50 text-theme-700' : 'text-gray-500 hover:bg-gray-100'}`}
              >
                {GLOBAL_SEARCH_CATEGORY_LABELS[category]}
              </button>
            ))}
          </div>

        </div>

        {!onWebResult && normalizedQuery && (
          <button
            type="button"
            onClick={() => openTarget({ type: 'message', conversationId: 1, conversationName: '如意助手', conversationKind: 'assistant' }, normalizedQuery)}
            className="group mx-5 mt-4 flex shrink-0 items-center gap-3 rounded-lg border border-theme-200 bg-theme-50/60 px-4 py-3 text-left hover:border-theme-300 hover:bg-theme-50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-theme-600 text-white">
              <Bot size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-gray-900">问问如意助手</span>
              <span className="block truncate text-xs text-gray-500">发送“{normalizedQuery}”并开始对话</span>
            </span>
            <ChevronRight size={16} className="text-theme-500" />
          </button>
        )}

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-gray-100" onScroll={handleResultsScroll}>{body}</div>
      </div>
    </div>
  );
}

/**
 * 日程筛选的人员输入框（组织人 / 参与人）：输入即展示匹配联系人，
 * 匹配口径与新建日程弹框的人员搜索一致（姓名精确/前缀优先，其次账号、邮箱、手机、部门、职务）。
 */
function SchedulePersonFilter({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (name: string) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => searchContacts(keyword, 6), [keyword]);
  const safeActiveIndex = matches.length > 0 ? Math.min(activeIndex, matches.length - 1) : -1;

  useEffect(() => { setActiveIndex(0); }, [keyword]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const select = (name: string) => {
    onChange(name);
    setKeyword('');
    setOpen(false);
  };

  if (value) {
    return (
      <span className="flex min-h-8 w-full items-center gap-1 rounded-md border border-theme-200 bg-theme-50 px-2 text-xs text-theme-700">
        <span className="truncate">{value}</span>
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={`移除${value}`}
          title="移除"
          className="ml-auto flex h-4 w-4 shrink-0 items-center justify-center rounded text-theme-500/70 hover:bg-theme-100 hover:text-theme-700"
        >
          <X size={11} />
        </button>
      </span>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        value={keyword}
        placeholder={placeholder}
        onChange={event => {
          setKeyword(event.target.value);
          setOpen(event.target.value.trim().length > 0);
        }}
        onFocus={() => setOpen(keyword.trim().length > 0)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            if (!open || matches.length === 0) return;
            event.preventDefault();
            const delta = event.key === 'ArrowDown' ? 1 : -1;
            setActiveIndex((safeActiveIndex + delta + matches.length) % matches.length);
          } else if (event.key === 'Enter') {
            if (!open || safeActiveIndex < 0) return;
            event.preventDefault();
            select(matches[safeActiveIndex].name);
          } else if (event.key === 'Escape' && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
        className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none placeholder:text-gray-400 focus:border-theme-400"
      />
      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-[calc(100%+4px)] z-40 max-h-64 w-[240px] overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {matches.length > 0 ? matches.map((person, index) => (
            <button
              key={person.id}
              type="button"
              role="option"
              aria-selected={index === safeActiveIndex}
              onMouseDown={event => event.preventDefault()}
              onClick={() => select(person.name)}
              className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left ${index === safeActiveIndex ? 'bg-theme-50' : 'hover:bg-gray-50'}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[10px] font-semibold text-gray-500">
                {person.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-gray-800">{person.name}</span>
                <span className="block truncate text-[11px] text-gray-400">
                  {person.department} · {person.title} · {person.email}
                </span>
              </span>
            </button>
          )) : (
            <div className="px-3 py-2 text-xs text-gray-400">未找到联系人</div>
          )}
        </div>
      )}
    </div>
  );
}
