import { Bell, TrendingUp, LayoutGrid, FileText, Calendar as CalendarIcon, Settings, Edit3, Plus, X, CheckCircle2, EyeOff, Layout, ChevronRight, MoreHorizontal, ClipboardList, Sparkles, Target } from 'lucide-react';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, GripVertical, ChevronLeft } from 'lucide-react';
import { Ticket, WalletCards, Plane, BadgeCheck, CheckSquare, ListTodo, BarChart3, UserPlus, Link2, Save, CircleDot, CircleCheckBig } from 'lucide-react';
import { Landmark, Brain, Receipt, FileSignature, Calculator, Workflow, Users, LayoutDashboard, GraduationCap, Award, ClipboardCheck, Database, FileCheck, FolderKanban, Server, LineChart, Blocks, PieChart, Gauge, HardDrive, ShieldCheck, Truck, Hexagon, Shirt, Car, MessageSquare, Wrench, Fuel, BookMarked, Network, AlertTriangle, IterationCw, Shield, Clock, Zap, Volume2, Crown, Package, PackagePlus, Tag, Wallet, BarChart2, Activity, Globe, Smartphone, ShoppingBag, GitBranch, Phone, UserCheck, Repeat, Star, Briefcase, Sun, BookOpen, Paperclip, Send, Smile, AtSign, ImageIcon } from 'lucide-react';
import { MAIN_USER_NAME, getDemoPerson, getPersonAvatar } from '../data/people';
import {
  getPcCards,
  subscribePcCards,
  canUserAccessCard,
  findTemplate,
  getMyCardRequests,
  submitCardRequest,
  resubmitPcCard,
  deletePcCard,
  getMyRequestState,
  type MyCardRequestState,
  type PcWorkbenchCardConfig,
  type UserAccessContext,
} from '../data/pcWorkbenchCards';
import { findContactByName } from '../data/contactDirectory';
import {
  getApprovedFeatureEntries,
  getMyFeatureEntryRequests,
  resubmitFeatureEntryRequest,
  submitFeatureEntryRequest,
  subscribeFeatureEntryRequests,
  withdrawFeatureEntryRequest,
  FEATURE_ENTRY_MODULES,
  FEATURE_ENTRY_STATUS_LABEL,
  type FeatureEntryApprovalStatus,
  type FeatureEntryModule,
  type FeatureEntryRequestRecord,
} from '../data/featureEntryRequests';
import { getUserGroups } from '../data/userGroups';
import { workItems, WorkItem, WorkItemTask, WorkItemType } from '../data/workItems';
import { buildAdvisorUrl } from '../data/advisor';
import { openPortalLink, type LinkOpenMode } from '../utils/linkOpening';
import { CARD_ICON_ACCEPT_ATTR, isValidCardAddress, readCardIconAsDataUrl } from '../utils/cardIcon';

// 定义卡片类型
type CardType = 'stats' | 'process' | 'documents' | 'projects' | 'calendar' | 'systems' | 'officeApps' | 'duty' | 'courses' | 'link';

// 卡片配置接口
interface CardConfig {
  id: CardType;
  name: string;
  icon: React.ReactNode;
  visible: boolean;
  order: number;
  /** 目录卡片引用（组件卡=componentKey；应用入口卡=pc-card id，用 CardType 'link' 渲染） */
  catalogId?: string;
  /**
   * 偏好唯一键：组件卡=componentKey（兼容旧偏好），应用入口卡=目录卡片 id。
   * link 卡的 id 固定为 'link'，直接用它做键会让多张 link 卡勾选/排序互相串号。
   */
  prefKey?: string;
  /** 应用入口卡片配置（仅 link 卡） */
  linkCard?: { entryUrl: string; detailUrl?: string; iconUrl?: string; description: string };
  /** 后台覆盖的标题/图标（组件卡） */
  override?: { title: string; iconUrl?: string; detailUrl?: string };
}

/** 页面内卡片身份键（无 prefKey 时回退到 id，兼容 initialCards 等本地卡片） */
const cardKey = (card: CardConfig): string => card.prefKey ?? card.id;

/** 编辑布局「应用卡片」区展示的内置组件卡（link 卡单独按 id === 'link' 放行） */
const BASE_APP_CARD_IDS: CardType[] = ['documents', 'calendar', 'systems', 'officeApps', 'duty', 'courses'];

/** 「我的申请」四态徽标（与后台列表同一套语义色） */
const MY_REQUEST_STATE_META: Record<MyCardRequestState, { label: string; className: string }> = {
  pending: { label: '待审批', className: 'bg-amber-50 text-amber-700' },
  approved: { label: '已通过', className: 'bg-emerald-50 text-emerald-700' },
  disabled: { label: '已停用', className: 'bg-gray-100 text-gray-500' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700' },
};

type System = {
  id: string;
  name: string;
  icon: React.ReactNode;
  bgColor?: string;
  category?: string;
  source?: string;
  description?: string;
  openMode?: PortalOpenMode;
};

type StatKey = 'approval' | 'revenue' | 'todo' | 'progress';
type DialogType = 'dataCardConfig' | 'todoSources' | 'newTodo' | 'commonSystems' | 'commonFeatures' | 'cardRequest' | 'cardRequests' | 'featureRequest' | null;
type PersonalView = 'dashboard' | 'dataCardDetail' | 'todo' | 'workItemBoard' | 'itemCreate' | 'itemDetail' | 'taskDetail' | 'taskCreate' | 'reportSubmit' | 'evaluationSubmit';
type WorkItemReturnView = 'todo' | 'workItemBoard' | 'itemDetail' | 'taskDetail';
type WorkItemCreateReturnView = 'todo' | 'workItemBoard';
type PortalOpenMode = LinkOpenMode;

type StatConfig = {
  key: StatKey;
  title: string;
  count?: string;
  amount?: string;
  change?: string;
  color: 'pink' | 'green' | 'amber' | 'blue';
  summary: string;
};

type CommonFeature = {
  id: string;
  name: string;
  icon: React.ReactNode;
  tone: string;
  category: string;
  openMode?: PortalOpenMode;
  path?: string;
  destination?: string;
};

type TodoSource = {
  id: string;
  name: string;
  enabled: boolean;
};

type TodoItem = {
  id: string;
  title: string;
  source: string;
  owner: string;
  due: string;
  status: string;
  progress?: number;
  subtasks?: { name: string; owner: string; progress: number }[];
};

type TrackedItem = {
  id: string;
  title: string;
  source: 'okr' | 'project';
  owner: string;
  progress: number;
  status: string;
  tasks: { name: string; owner: string; progress: number }[];
};

type MyTodoAction = {
  id: string;
  itemId: string;
  title: string;
  itemTitle: string;
  source: string;
  due: string;
  status: string;
  progress: number;
  actionLabel: string;
  kind: 'report' | 'task' | 'evaluation';
  taskId?: string;
};

type TodoQueueEntry = {
  id: string;
  title: string;
  source: string;
  due: string;
  status: string;
  actionLabel: string;
  group: string;
  relation: string;
  kind: 'report' | 'task' | 'evaluation' | 'external';
  progress?: number;
  itemId?: string;
  taskId?: string;
};

type ProgressFilter = '全部' | '我负责' | '我参与' | '风险' | '待填报' | '已完成';
type ProgressSort = '风险优先' | '截止时间' | '进度最低' | '最近更新';
type DetailContext = {
  returnView: 'todo' | 'workItemBoard';
  focusTaskId?: string;
  focusActionId?: string;
};

type WorkItemActivity = {
  id: string;
  type: '事项汇报' | '团队评价' | '任务' | '子任务' | '执行记录' | '数据来源' | '动态';
  title: string;
  actor: string;
  time: string;
  tone: string;
  order: number;
  targetTaskId?: string;
  actionLabel?: string;
  taskLinkLabel?: string;
};

type ApprovalProcess = {
  id: string;
  title: string;
  code: string;
  creator: string;
  time: string;
  location: string;
  sourceSystem: string;
};

type DutyItem = {
  post: string;
  user: string;
};

type RequestDraft = {
  /** 卡片申请：字段与后台「工作台-应用管理-新增卡片」保持一致 */
  title: string;
  description: string;
  iconUrl: string;
  entryUrl: string;
  detailUrl: string;
  /** 功能入口申请：字段与生产「添加特定模块」一致（名称/所属模块/地址/图标/描述/排序） */
  module: string;
  address: string;
  sort: string;
};

type WorkItemCreateSourceKind = 'manual' | 'okr' | 'project';

type WorkItemCreateSourceOption = {
  id: string;
  kind: WorkItemCreateSourceKind;
  label: string;
  sourceType: '任务执行记录' | 'OKR' | '项目系统';
  title: string;
  description: string;
  workItemType: WorkItemType;
  deadline: string;
  teamType: WorkItem['teamType'];
  teamName: string;
  taskTemplates: Array<{ title: string; owner: string; due: string; progress: number; status: WorkItemTask['status'] }>;
};

type WorkItemCreateDraft = {
  sourceKind: WorkItemCreateSourceKind;
  sourceId: string;
  matchTasks: boolean;
  title: string;
  description: string;
  type: WorkItemType;
  deadline: string;
  owner: string;
  assistant: string;
  teamType: WorkItem['teamType'];
  teamName: string;
  reportCycle: string;
  membersText: string;
};

// 初始化卡片配置
const initialCards: CardConfig[] = [
  { id: 'stats', name: '数据概览', icon: <TrendingUp size={20} />, visible: true, order: 0 },
  { id: 'documents', name: '今日未读文档', icon: <FileText size={20} />, visible: true, order: 1 },
  { id: 'calendar', name: '周历', icon: <CalendarIcon size={20} />, visible: true, order: 2 },
  { id: 'systems', name: '常用系统', icon: <Layout size={20} />, visible: true, order: 3 },
  { id: 'officeApps', name: '常用功能', icon: <ClipboardList size={20} />, visible: true, order: 4 },
  { id: 'duty', name: '今日值班', icon: <Bell size={20} />, visible: true, order: 5 },
  { id: 'courses', name: '临期课程', icon: <FileText size={20} />, visible: true, order: 6 },
];

const businessSystems: System[] = [
  { id: 'bip', name: 'BIP系统', icon: <Landmark size={16} />, bgColor: 'bg-amber-500', category: '财务系统', source: '业务系统', description: '财务综合管理平台' },
  { id: 'fai', name: '财翼融合智能平台FAI', icon: <Brain size={16} />, bgColor: 'bg-amber-500', category: '财务系统', source: '业务系统', description: '财务智能分析平台' },
  { id: 'expense', name: '费控商旅系统', icon: <Receipt size={16} />, bgColor: 'bg-orange-500', category: '财务系统', source: '业务系统', description: '费控与商旅管理' },
  { id: 'contract', name: '合同管理系统', icon: <FileSignature size={16} />, bgColor: 'bg-yellow-500', category: '财务系统', source: '业务系统', description: '合同审批和履约管理' },
  { id: 'tax', name: '税务管理系统', icon: <Calculator size={16} />, bgColor: 'bg-amber-600', category: '财务系统', source: '业务系统', description: '税务申报管理' },
  { id: 'seeyon', name: '致远系统', icon: <Workflow size={16} />, bgColor: 'bg-orange-600', category: '财务系统', source: '业务系统', description: '协同办公系统' },
  { id: 'nc', name: 'NC系统', icon: <BookOpen size={16} />, bgColor: 'bg-yellow-600', category: '财务系统', source: '业务系统', description: '财务核算系统' },
  { id: 'ehr', name: '人力资源E-HR系统', icon: <Users size={16} />, bgColor: 'bg-blue-500', category: '人力系统', source: '业务系统', description: '员工信息、考勤、薪资等人力服务' },
  { id: 'ioffice', name: 'ioffice', icon: <LayoutDashboard size={16} />, bgColor: 'bg-indigo-500', category: '人力系统', source: '业务系统', description: '办公协同入口' },
  { id: 'school', name: '梧桐云学堂', icon: <GraduationCap size={16} />, bgColor: 'bg-violet-500', category: '人力系统', source: '业务系统', description: '企业在线学习平台' },
  { id: 'performance', name: '绩效系统', icon: <Award size={16} />, bgColor: 'bg-purple-500', category: '人力系统', source: '业务系统', description: '员工绩效考核管理' },
  { id: 'performance-nj', name: '绩效系统南京分公司', icon: <Award size={16} />, bgColor: 'bg-pink-500', category: '人力系统', source: '业务系统', description: '南京分公司绩效管理' },
  { id: 'performance-af', name: '绩效系统航服子公司', icon: <Award size={16} />, bgColor: 'bg-rose-500', category: '人力系统', source: '业务系统', description: '航服子公司绩效管理' },
  { id: 'assessment', name: '考评系统', icon: <ClipboardCheck size={16} />, bgColor: 'bg-violet-600', category: '人力系统', source: '业务系统', description: '员工考评管理系统' },
  { id: 'referral', name: '内推系统', icon: <UserPlus size={16} />, bgColor: 'bg-indigo-600', category: '人力系统', source: '业务系统', description: '内部推荐管理系统' },
  { id: 'hr-digital', name: '人力数字平台管理系统', icon: <Database size={16} />, bgColor: 'bg-blue-600', category: '人力系统', source: '业务系统', description: '人力资源数字化管理平台' },
  { id: 'oa', name: 'OA', icon: <FileCheck size={16} />, bgColor: 'bg-purple-500', category: '综合系统', source: '业务系统', description: '办公自动化系统' },
  { id: 'pm', name: '企业项目管理平台', icon: <FolderKanban size={16} />, bgColor: 'bg-indigo-500', category: '综合系统', source: '业务系统', description: '项目计划和进度管理' },
  { id: 'itops', name: '运维管理平台', icon: <Server size={16} />, bgColor: 'bg-sky-500', category: '综合系统', source: '业务系统', description: 'IT运维管理平台' },
  { id: 'data-portal', name: '公司数据门户', icon: <BarChart3 size={16} />, bgColor: 'bg-blue-500', category: '综合系统', source: '业务系统', description: '公司数据统一入口' },
  { id: 'bi', name: '公司BI平台', icon: <LineChart size={16} />, bgColor: 'bg-cyan-500', category: '综合系统', source: '业务系统', description: '经营分析平台' },
  { id: 'lowcode', name: '低代码平台', icon: <Blocks size={16} />, bgColor: 'bg-emerald-500', category: '综合系统', source: '业务系统', description: '低代码应用搭建' },
  { id: 'analysis', name: '综合数据分析平台', icon: <PieChart size={16} />, bgColor: 'bg-teal-500', category: '综合系统', source: '业务系统', description: '综合数据分析' },
  { id: 'dap', name: '聚数搭数据分析平台', icon: <Gauge size={16} />, bgColor: 'bg-cyan-600', category: '综合系统', source: '业务系统', description: '数据分析平台' },
  { id: 'dw', name: '数据仓库管理系统', icon: <HardDrive size={16} />, bgColor: 'bg-slate-600', category: '综合系统', source: '业务系统', description: '数据仓库管理' },
  { id: 'data-govern', name: '荆棘数据治理平台', icon: <ShieldCheck size={16} />, bgColor: 'bg-emerald-600', category: '综合系统', source: '业务系统', description: '数据治理平台' },
  { id: 'logistics-data', name: '物流数据中台', icon: <Truck size={16} />, bgColor: 'bg-green-600', category: '综合系统', source: '业务系统', description: '物流数据中台' },
  { id: 'csa', name: 'CSA系统', icon: <Hexagon size={16} />, bgColor: 'bg-indigo-600', category: '综合系统', source: '业务系统', description: '综合业务支撑' },
  { id: 'clothing', name: '服装模具管理系统', icon: <Shirt size={16} />, bgColor: 'bg-pink-600', category: '综合系统', source: '业务系统', description: '服装模具资产管理' },
  { id: 'vehicle', name: '车辆管理系统', icon: <Car size={16} />, bgColor: 'bg-gray-600', category: '综合系统', source: '业务系统', description: '车辆资产管理' },
  { id: 'sms', name: 'SMS系统', icon: <MessageSquare size={16} />, bgColor: 'bg-emerald-500', category: '运行系统', source: '业务系统', description: '短信服务管理系统' },
  { id: 'prepare', name: '网上准备', icon: <ClipboardList size={16} />, bgColor: 'bg-teal-500', category: '运行系统', source: '业务系统', description: '网上准备工作管理' },
  { id: 'flight', name: '航班动态', icon: <Plane size={16} />, bgColor: 'bg-cyan-500', category: '运行系统', source: '业务系统', description: '航班实时动态查询' },
  { id: 'maintenance', name: '机务维修', icon: <Wrench size={16} />, bgColor: 'bg-green-500', category: '运行系统', source: '业务系统', description: '机务维修管理' },
  { id: 'fuel', name: '燃油监控系统', icon: <Fuel size={16} />, bgColor: 'bg-lime-500', category: '运行系统', source: '业务系统', description: '燃油消耗监控' },
  { id: 'manual', name: '维修手册系统', icon: <BookMarked size={16} />, bgColor: 'bg-emerald-600', category: '运行系统', source: '业务系统', description: '维修手册查阅' },
  { id: 'self-check', name: '法定自查', icon: <Search size={16} />, bgColor: 'bg-teal-600', category: '运行系统', source: '业务系统', description: '法定自查管理' },
  { id: 'operation-net', name: '运行网', icon: <Network size={16} />, bgColor: 'bg-green-600', category: '运行系统', source: '业务系统', description: '运行网络管理' },
  { id: 'eg-admin', name: 'e吉祥管理后台', icon: <Settings size={16} />, bgColor: 'bg-cyan-600', category: '运行系统', source: '业务系统', description: '管理后台系统' },
  { id: 'risk', name: '运行风控系统', icon: <AlertTriangle size={16} />, bgColor: 'bg-emerald-700', category: '运行系统', source: '业务系统', description: '风险控制管理' },
  { id: 'plm', name: 'PLM系统', icon: <IterationCw size={16} />, bgColor: 'bg-teal-700', category: '运行系统', source: '业务系统', description: '产品生命周期管理' },
  { id: 'security', name: '航空安保管理系统', icon: <Shield size={16} />, bgColor: 'bg-green-700', category: '运行系统', source: '业务系统', description: '航空安保管理' },
  { id: 'punctuality', name: '航班正常性管理平台', icon: <Clock size={16} />, bgColor: 'bg-sky-600', category: '运行系统', source: '业务系统', description: '航班正常性管理' },
  { id: 'emergency', name: '应急管理平台', icon: <Zap size={16} />, bgColor: 'bg-red-500', category: '运行系统', source: '业务系统', description: '应急管理平台' },
  { id: 'market-admin', name: '营销服务后台管理系统', icon: <Volume2 size={16} />, bgColor: 'bg-pink-500', category: '营销系统', source: '业务系统', description: '营销服务后台' },
  { id: 'member', name: '会员管理系统', icon: <Crown size={16} />, bgColor: 'bg-rose-500', category: '营销系统', source: '业务系统', description: '会员管理' },
  { id: 'air-product', name: '航空业务产品管理平台', icon: <Package size={16} />, bgColor: 'bg-pink-600', category: '营销系统', source: '业务系统', description: '航空业务产品管理' },
  { id: 'nonair-product', name: '非航业务产品管理系统', icon: <PackagePlus size={16} />, bgColor: 'bg-rose-600', category: '营销系统', source: '业务系统', description: '非航产品管理' },
  { id: 'precision', name: '精准营销', icon: <Target size={16} />, bgColor: 'bg-pink-700', category: '营销系统', source: '业务系统', description: '精准营销触达' },
  { id: 'domestic-price', name: '国内运价管理系统', icon: <Tag size={16} />, bgColor: 'bg-rose-500', category: '营销系统', source: '业务系统', description: '国内运价管理' },
  { id: 'settlement', name: '收入结算系统', icon: <Wallet size={16} />, bgColor: 'bg-pink-500', category: '营销系统', source: '业务系统', description: '收入结算' },
  { id: 'revenue', name: '收益管理系统', icon: <TrendingUp size={16} />, bgColor: 'bg-rose-600', category: '营销系统', source: '业务系统', description: '收益管理' },
  { id: 'report', name: '吉祥报表系统', icon: <BarChart2 size={16} />, bgColor: 'bg-pink-600', category: '营销系统', source: '业务系统', description: '营销报表' },
  { id: 'dynamic', name: '吉祥动态运行系统', icon: <Activity size={16} />, bgColor: 'bg-rose-700', category: '营销系统', source: '业务系统', description: '动态运行监控' },
  { id: 'message', name: '统一消息平台', icon: <Bell size={16} />, bgColor: 'bg-pink-500', category: '营销系统', source: '业务系统', description: '统一消息平台' },
  { id: 'cn-site', name: '中文网站', icon: <Globe size={16} />, bgColor: 'bg-rose-500', category: '营销系统', source: '业务系统', description: '中文官网' },
  { id: 'intl-site', name: '国际网站', icon: <Globe size={16} />, bgColor: 'bg-pink-600', category: '营销系统', source: '业务系统', description: '国际官网' },
  { id: 'm-site', name: '吉祥航空M网站', icon: <Smartphone size={16} />, bgColor: 'bg-rose-600', category: '营销系统', source: '业务系统', description: '移动官网' },
  { id: 'mall', name: '吉祥航空生活电商平台', icon: <ShoppingBag size={16} />, bgColor: 'bg-pink-700', category: '营销系统', source: '业务系统', description: '生活电商平台' },
  { id: 'pipeline', name: '研发流水线', icon: <GitBranch size={16} />, bgColor: 'bg-rose-500', category: '营销系统', source: '业务系统', description: '研发流水线' },
  { id: 'call', name: '呼叫中心系统', icon: <Phone size={16} />, bgColor: 'bg-pink-500', category: '营销系统', source: '业务系统', description: '呼叫中心' },
  { id: 'passenger', name: '旅客服务系统', icon: <UserCheck size={16} />, bgColor: 'bg-rose-600', category: '营销系统', source: '业务系统', description: '旅客服务' },
  { id: 'transfer', name: '中转管理系统', icon: <Repeat size={16} />, bgColor: 'bg-pink-600', category: '营销系统', source: '业务系统', description: '中转管理' },
  { id: 'vip-room', name: '智慧贵宾室系统', icon: <Star size={16} />, bgColor: 'bg-rose-700', category: '营销系统', source: '业务系统', description: '贵宾室管理' },
  { id: 'baggage', name: '行李全流程跟踪系统', icon: <Briefcase size={16} />, bgColor: 'bg-pink-700', category: '营销系统', source: '业务系统', description: '行李全流程跟踪' },
];

const defaultSystemIds = [
  'oa',
  'bip',
  'fai',
  'expense',
  'flight',
  'maintenance',
  'data-portal',
  'pm',
  'itops',
  'bi',
  'ehr',
  'ioffice',
  'school',
  'revenue',
  'member',
];
const selectedSystemsPresetKey = 'selectedSystemsPreset20260703v2';
const defaultFeaturePresetKey = 'pinnedCommonFeatures20260705v2';

const dashboardStats: StatConfig[] = [
  { key: 'approval', title: '流程审批', count: '21', color: 'pink', summary: '待批阅流程' },
  { key: 'revenue', title: '业务收入', amount: '¥12,580,000', change: '+12.5%', color: 'green', summary: '业务收入明细' },
  { key: 'todo', title: '待办事项', count: '10', color: 'amber', summary: '事项列表' },
  { key: 'progress', title: '事项进度', count: '15', color: 'blue', summary: '关注事项进度' },
];

const defaultDataCardDisplayCounts: Record<StatKey, number> = {
  approval: 3,
  revenue: 3,
  todo: 3,
  progress: 2,
};

/** 7 日内点击频率：id → {count, updatedAt}；窗口外记录清零 */
type ClickFreqMap = Record<string, { count: number; updatedAt: number }>;
const CLICK_FREQ_KEY = 'portalClickFrequency7d';
const CLICK_WINDOW_MS = 7 * 24 * 3600 * 1000;

const readClickFreq = (): ClickFreqMap => {
  try {
    const saved = localStorage.getItem(CLICK_FREQ_KEY);
    if (!saved) return {};
    const parsed = JSON.parse(saved) as ClickFreqMap;
    const now = Date.now();
    const valid: ClickFreqMap = {};
    Object.entries(parsed).forEach(([id, entry]) => {
      if (entry && now - entry.updatedAt <= CLICK_WINDOW_MS && entry.count > 0) valid[id] = entry;
    });
    return valid;
  } catch { return {}; }
};

const recordClickFreq = (id: string): ClickFreqMap => {
  const map = readClickFreq();
  const prev = map[id] || { count: 0, updatedAt: Date.now() };
  map[id] = { count: prev.count + 1, updatedAt: Date.now() };
  localStorage.setItem(CLICK_FREQ_KEY, JSON.stringify(map));
  return map;
};

/** 按点击频次降序稳定排序（无记录保持原顺序） */
const sortByFreq = <T,>(items: T[], getId: (item: T) => string, freq: ClickFreqMap): T[] =>
  items
    .map((item, index) => ({ item, index, count: freq[getId(item)]?.count || 0 }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map(entry => entry.item);

const commonFeatures: CommonFeature[] = [
  { id: 'flight-status', name: '航班动态', icon: <Plane size={17} />, tone: 'bg-cyan-50 text-cyan-700', category: '办公协同', openMode: 'auto', path: '/pc_client/business' },
  { id: 'work-report', name: '工作汇报', icon: <FileText size={17} />, tone: 'bg-pink-50 text-pink-700', category: '办公协同', openMode: 'auto', path: '/pc_client/work-report' },
  { id: 'okr', name: 'OKR', icon: <Target size={17} />, tone: 'bg-blue-50 text-blue-700', category: '办公协同', openMode: 'auto', path: '/pc_client/okr' },
  { id: 'discount-ticket', name: '优惠票', icon: <Ticket size={17} />, tone: 'bg-amber-50 text-amber-700', category: '员工服务', openMode: 'native', destination: '优惠票' },
  { id: 'salary', name: '我的薪酬', icon: <WalletCards size={17} />, tone: 'bg-emerald-50 text-emerald-700', category: '员工服务', openMode: 'native', destination: '我的薪酬' },
  { id: 'leave', name: '我的休假', icon: <Sun size={17} />, tone: 'bg-sky-50 text-sky-700', category: '员工服务', openMode: 'native', destination: '我的休假' },
  { id: 'certificate', name: '证明开具', icon: <BadgeCheck size={17} />, tone: 'bg-violet-50 text-violet-700', category: '员工服务', openMode: 'native', destination: '证明开具' },
];

const defaultPinnedFeatureIds = ['flight-status', 'work-report', 'okr', 'discount-ticket', 'salary', 'leave', 'certificate'];
const systemPickerCategories = ['财务系统', '人力系统', '综合系统', '运行系统', '营销系统'];
const featurePickerCategories = ['办公协同', '员工服务'];

/** 功能入口申请状态徽标（与卡片申请、业务系统申请同一套语义色） */
const featureRequestStatusBadge: Record<FeatureEntryApprovalStatus, string> = {
  none: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-600',
};

/** 审批通过的功能入口在常用功能中的展示元数据（按所属模块取图标与配色，均复用已导入图标） */
const featureEntryModuleMeta: Record<FeatureEntryModule, { icon: React.ReactNode; tone: string }> = {
  '首页-快捷入口模块': { icon: <ClipboardList size={17} />, tone: 'bg-indigo-50 text-indigo-700' },
  '首页-常用业务系统模块': { icon: <LayoutGrid size={17} />, tone: 'bg-emerald-50 text-emerald-700' },
  '首页-数据看板': { icon: <BarChart3 size={17} />, tone: 'bg-sky-50 text-sky-700' },
};

/** 审批通过的功能入口 → 常用功能可选条目（携带申请地址；无地址时按客户端原生能力提示） */
const toCommonFeature = (record: FeatureEntryRequestRecord): CommonFeature => ({
  id: `feature-req-${record.id}`,
  name: record.name,
  icon: featureEntryModuleMeta[record.module].icon,
  tone: featureEntryModuleMeta[record.module].tone,
  category: record.module.replace('首页-', ''),
  openMode: record.address ? 'auto' : undefined,
  path: record.address || undefined,
  destination: record.name,
});

/** 常用功能全量可选池 = 内置功能 + 审批通过的功能入口申请（按申请排序值升序追加） */
const getMergedCommonFeatures = (): CommonFeature[] => [
  ...commonFeatures,
  ...getApprovedFeatureEntries()
    .sort((a, b) => a.sort - b.sort || a.seq - b.seq)
    .map(toCommonFeature),
];

const defaultTodoSources: TodoSource[] = [
  { id: 'task', name: '任务', enabled: true },
  { id: 'report', name: '工作汇报', enabled: true },
  { id: 'okr', name: 'OKR填报', enabled: true },
  { id: 'project', name: '项目任务', enabled: false },
];

const workItemCreateSourceKinds: Array<{ id: WorkItemCreateSourceKind; label: string; description: string }> = [
  { id: 'manual', label: '手动任务创建', description: '由负责人手动创建事项和任务' },
  { id: 'okr', label: 'OKR同步', description: '从 OKR 目标或 KR 带入事项名称' },
  { id: 'project', label: '项目管理平台项目同步', description: '从项目平台带入项目事项' },
];

const workItemCreateSourceOptions: WorkItemCreateSourceOption[] = [
  {
    id: 'okr-service-efficiency',
    kind: 'okr',
    label: 'KR：提升 IT 服务需求闭环效率',
    sourceType: 'OKR',
    title: 'IT 服务需求响应闭环',
    description: '围绕 IT 服务需求响应效率，对受理、派单、处理、反馈和评价形成闭环跟踪。',
    workItemType: '跨部门协同',
    deadline: '2026-08-30',
    teamType: '处室',
    teamName: 'IT服务处',
    taskTemplates: [
      { title: '梳理服务需求受理入口', owner: MAIN_USER_NAME, due: '2026-08-12', progress: 20, status: '未开始' },
      { title: '制定派单处理时限规则', owner: getDemoPerson(9), due: '2026-08-18', progress: 10, status: '未开始' },
      { title: '补充反馈评价看板口径', owner: getDemoPerson(14), due: '2026-08-25', progress: 0, status: '未开始' },
    ],
  },
  {
    id: 'okr-report-data',
    kind: 'okr',
    label: 'O：汇报与 OKR 数据联动试点',
    sourceType: 'OKR',
    title: '汇报与 OKR 数据联动试点',
    description: '以工作汇报和 OKR 为数据来源，统一事项汇报口径并验证取数链路。',
    workItemType: '专项推进',
    deadline: '2026-08-20',
    teamType: '项目组',
    teamName: '汇报与OKR联动项目组',
    taskTemplates: [
      { title: '确认 KR 进度字段口径', owner: getDemoPerson(12), due: '2026-08-12', progress: 30, status: '进行中' },
      { title: '补充汇报取数样例', owner: MAIN_USER_NAME, due: '2026-08-15', progress: 0, status: '未开始' },
    ],
  },
  {
    id: 'project-knowledge-quality',
    kind: 'project',
    label: '项目：客服知识库质检闭环',
    sourceType: '项目系统',
    title: '客服知识库质检闭环',
    description: '围绕客服知识库内容质量，建立问题样本归类、知识条目补齐和质检回归验证流程。',
    workItemType: '项目事项',
    deadline: '2026-08-28',
    teamType: '项目团队',
    teamName: '客服知识库质检团队',
    taskTemplates: [
      { title: '问题样本归类', owner: getDemoPerson(16), due: '2026-08-10', progress: 40, status: '进行中' },
      { title: '知识条目补齐', owner: getDemoPerson(17), due: '2026-08-18', progress: 20, status: '未开始' },
      { title: '质检回归验证', owner: MAIN_USER_NAME, due: '2026-08-25', progress: 0, status: '未开始' },
    ],
  },
  {
    id: 'project-portal-mobile',
    kind: 'project',
    label: '项目：工作门户移动端体验优化',
    sourceType: '项目系统',
    title: '工作门户常用功能体验优化',
    description: '围绕员工高频入口、数据卡片和移动适配完成门户体验优化。',
    workItemType: '项目事项',
    deadline: '2026-08-22',
    teamType: '部门',
    teamName: '信息管理部',
    taskTemplates: [
      { title: '梳理门户卡片配置项', owner: MAIN_USER_NAME, due: '2026-08-12', progress: 50, status: '进行中' },
      { title: '验证常用功能固定入口', owner: getDemoPerson(3), due: '2026-08-16', progress: 20, status: '未开始' },
      { title: '补充移动端适配检查', owner: getDemoPerson(8), due: '2026-08-20', progress: 0, status: '未开始' },
    ],
  },
];

const todoItems: TodoItem[] = [
  { id: 'todo-1', title: '完成本周工作汇报', source: '工作汇报', owner: MAIN_USER_NAME, due: '今天 18:00', status: '待提交', progress: 30 },
  { id: 'todo-2', title: '补充二季度OKR进展', source: 'OKR填报', owner: MAIN_USER_NAME, due: '明天 12:00', status: '进行中', progress: 60 },
  { id: 'todo-3', title: '处理服务台权限审批', source: '任务', owner: MAIN_USER_NAME, due: '今天 17:30', status: '待处理', progress: 20 },
  { id: 'todo-4', title: '数据看板需求评审纪要确认', source: '项目任务', owner: MAIN_USER_NAME, due: '周五', status: '待确认', progress: 45 },
];

const approvalProcesses: ApprovalProcess[] = [
  { id: 'approval-1', title: '关于开展2026年第二期黄沙活动的预告', code: 'TSP-2026-0073', creator: getDemoPerson(0), time: '2026-05-10 12:42:33', location: '4执行', sourceSystem: 'OA系统' },
  { id: 'approval-2', title: '关于高乐飞机涂装宣传', code: 'TSP-2026-0074', creator: getDemoPerson(0), time: '2026-05-10 15:11:53', location: '4执行', sourceSystem: 'IT需求提报' },
  { id: 'approval-3', title: '关于航空安保系统的上传固件申请', code: 'TSP-2026-0075', creator: getDemoPerson(2), time: '2026-05-10 13:36:19', location: '4执行', sourceSystem: 'SMS安全管理系统' },
  { id: 'approval-4', title: '差旅费用报销审批', code: 'FEE-2026-0311', creator: getDemoPerson(3), time: '2026-05-10 16:22:48', location: '部门负责人审批', sourceSystem: '费控商旅' },
  { id: 'approval-5', title: '知识库内容发布复核', code: 'KB-2026-0198', creator: getDemoPerson(17), time: '2026-05-11 09:18:02', location: '内容管理员审批', sourceSystem: '吉祥知识平台' },
];

const dutySchedule: Record<number, { date: string; label: string; items: DutyItem[] }> = {
  [-1]: {
    date: '2026年5月20日',
    label: '昨天',
    items: [
      { post: '公司值班领导', user: getDemoPerson(5) },
      { post: '公司总值班', user: getDemoPerson(6) },
      { post: '签派带班主任', user: getDemoPerson(7) },
      { post: '维修技术支持经理', user: getDemoPerson(8) },
      { post: '飞行技术支持经理', user: getDemoPerson(12) },
      { post: '服务保障支持经理', user: getDemoPerson(16) },
      { post: '江苏分公司', user: getDemoPerson(10) },
      { post: '飞行部', user: getDemoPerson(13) },
      { post: '工程部', user: getDemoPerson(11) },
    ],
  },
  0: {
    date: '2026年5月21日',
    label: '今天',
    items: [
      { post: '公司值班领导', user: MAIN_USER_NAME },
      { post: '公司总值班', user: getDemoPerson(12) },
      { post: '签派带班主任', user: getDemoPerson(13) },
      { post: '维修技术支持经理', user: getDemoPerson(14) },
      { post: '飞行技术支持经理', user: getDemoPerson(16) },
      { post: '服务保障支持经理', user: getDemoPerson(7) },
      { post: '江苏分公司', user: getDemoPerson(15) },
      { post: '飞行部', user: getDemoPerson(8) },
      { post: '工程部', user: getDemoPerson(11) },
    ],
  },
  1: {
    date: '2026年5月22日',
    label: '明天',
    items: [
      { post: '公司值班领导', user: getDemoPerson(12) },
      { post: '公司总值班', user: getDemoPerson(13) },
      { post: '签派带班主任', user: getDemoPerson(7) },
      { post: '维修技术支持经理', user: getDemoPerson(11) },
      { post: '飞行技术支持经理', user: MAIN_USER_NAME },
      { post: '服务保障支持经理', user: getDemoPerson(10) },
      { post: '江苏分公司', user: getDemoPerson(6) },
      { post: '飞行部', user: getDemoPerson(15) },
      { post: '工程部', user: getDemoPerson(14) },
    ],
  },
};

const revenueDetails = [
  { name: '客运收入', value: '¥8,920,000', change: '+9.8%', owner: '市场收益中心' },
  { name: '辅营收入', value: '¥2,140,000', change: '+15.6%', owner: '产品运营中心' },
  { name: '会员营销收入', value: '¥1,520,000', change: '+18.2%', owner: '会员运营组' },
];

const defaultTrackedItems: TrackedItem[] = [
  {
    id: 'track-1',
    title: 'O1 客服知识库质检闭环',
    source: 'okr',
    owner: getDemoPerson(16),
    progress: 68,
    status: '关联OKR',
    tasks: [
      { name: '问题样本归类', owner: getDemoPerson(16), progress: 100 },
      { name: '知识条目补齐', owner: getDemoPerson(17), progress: 70 },
      { name: '质检回归验证', owner: MAIN_USER_NAME, progress: 35 },
    ],
  },
  {
    id: 'track-2',
    title: '项目：数据看板改版验收',
    source: 'project',
    owner: MAIN_USER_NAME,
    progress: 75,
    status: '项目进展',
    tasks: [
      { name: 'KR1 A产品营收8000万元', owner: getDemoPerson(18), progress: 95 },
      { name: 'KR2 优化营业成本结构', owner: getDemoPerson(19), progress: 50 },
      { name: 'KR3 规范内部审批制度', owner: getDemoPerson(20), progress: 60 },
    ],
  },
];

const statToneMap = {
  pink: { border: 'border-pink-200', text: 'text-pink-700', bg: 'bg-pink-50', gradient: 'from-pink-700 to-pink-900', ring: 'ring-pink-100' },
  green: { border: 'border-green-200', text: 'text-green-700', bg: 'bg-green-50', gradient: 'from-green-600 to-green-800', ring: 'ring-green-100' },
  amber: { border: 'border-amber-200', text: 'text-amber-700', bg: 'bg-amber-50', gradient: 'from-amber-600 to-amber-800', ring: 'ring-amber-100' },
  blue: { border: 'border-blue-200', text: 'text-blue-700', bg: 'bg-blue-50', gradient: 'from-blue-600 to-blue-800', ring: 'ring-blue-100' },
};

function deriveMyTodoActions(items: WorkItem[]): MyTodoAction[] {
  const actions: MyTodoAction[] = [];

  items.forEach(item => {
    if (item.members.includes(MAIN_USER_NAME) && item.status === '待填报') {
      actions.push({
        id: `report-${item.id}`,
        itemId: item.id,
        title: `提交“${item.title}”事项汇报`,
        itemTitle: item.title,
        source: '事项',
        due: item.deadline,
        status: '待填报',
        progress: item.progress,
        actionLabel: '提交事项汇报',
        kind: 'report',
      });
    }

    item.tasks
      .filter(task => task.assignee === MAIN_USER_NAME && task.status !== '已完成')
      .forEach(task => {
        actions.push({
          id: `task-${task.id}`,
          itemId: item.id,
          taskId: task.id,
          title: task.title,
          itemTitle: item.title,
          source: '事项',
          due: task.due,
          status: task.status,
          progress: task.progress,
          actionLabel: task.status === '延期' ? '处理延期' : '去处理',
          kind: 'task',
        });
      });

    if (
      item.members.includes(MAIN_USER_NAME) &&
      !item.comments.some(comment => comment.author === MAIN_USER_NAME && comment.targetType === '事项' && comment.targetId === item.id)
    ) {
      actions.push({
        id: `eval-${item.id}`,
        itemId: item.id,
        title: `评价“${item.title}”本期推进`,
        itemTitle: item.title,
        source: '事项',
        due: item.reportCycle,
        status: '待评价',
        progress: item.progress,
        actionLabel: '写评价',
        kind: 'evaluation',
      });
    }
  });

  return actions.sort((a, b) => {
    const score = (action: MyTodoAction) => (action.status.includes('延期') ? 0 : action.due.includes('今天') ? 1 : 2);
    return score(a) - score(b);
  });
}

function deriveMyTrackedWorkItems(items: WorkItem[]) {
  return items
    .filter(item => item.owner === MAIN_USER_NAME || item.members.includes(MAIN_USER_NAME))
    .sort((a, b) => {
      const riskScore = { 风险: 0, 关注: 1, 正常: 2 } as Record<WorkItem['riskLevel'], number>;
      return riskScore[a.riskLevel] - riskScore[b.riskLevel] || b.progress - a.progress;
    });
}

function getRiskTone(riskLevel: WorkItem['riskLevel']) {
  if (riskLevel === '风险') return 'bg-red-50 text-red-700 border-red-100';
  if (riskLevel === '关注') return 'bg-amber-50 text-amber-700 border-amber-100';
  return 'bg-emerald-50 text-emerald-700 border-emerald-100';
}

function getWorkItemActivities(item: WorkItem): WorkItemActivity[] {
  const taskActivities = item.tasks.flatMap((task, index) => {
    const baseOrder = 800 - index * 20;
    const createdActivity: WorkItemActivity = {
      id: `${task.id}-create`,
      type: task.parentId ? '子任务' : '任务',
      title: task.title,
      actor: task.assigner || task.owner,
      time: task.due,
      tone: task.parentId ? 'bg-violet-50 text-violet-700' : 'bg-amber-50 text-amber-700',
      order: baseOrder,
      targetTaskId: task.id,
      actionLabel: task.parentId ? '设置了子任务' : '添加了任务',
      taskLinkLabel: task.title,
    };
    const timeActivity: WorkItemActivity = {
      id: `${task.id}-due`,
      type: '动态',
      title: task.title,
      actor: task.assigner || task.owner,
      time: task.due,
      tone: 'bg-blue-50 text-blue-700',
      order: baseOrder - 1,
      targetTaskId: task.id,
      actionLabel: `将任务时间设置为 ${task.due}`,
    };
    const completeActivity: WorkItemActivity | null = task.status === '已完成' ? {
      id: `${task.id}-complete`,
      type: '动态',
      title: task.title,
      actor: task.owner,
      time: task.due,
      tone: 'bg-emerald-50 text-emerald-700',
      order: baseOrder - 2,
      targetTaskId: task.id,
      actionLabel: '完成了任务',
    } : null;
    return completeActivity ? [createdActivity, timeActivity, completeActivity] : [createdActivity, timeActivity];
  });

  return taskActivities
    .sort((a, b) => b.order - a.order);
}

function getWorkItemCollaborationStats(item: WorkItem) {
  return {
    tasks: item.tasks.filter(task => !task.parentId).length,
    subtasks: item.tasks.filter(task => task.parentId).length,
    reports: item.reports.length,
    comments: item.comments.length,
    unfinished: item.tasks.filter(task => task.status !== '已完成').length,
    sources: item.sourceRefs.length,
    executionReports: item.tasks.reduce((sum, task) => sum + task.executionReports.length, 0),
  };
}

export default function Personal_Enterprise() {
  const navigate = useNavigate();
  const location = useLocation();
  const handledAdvisorResult = useRef<string | null>(null);
  // 用户偏好（仅 visible/order 持久化；icon 等 JSX 字段由 initialCards 提供）
  const readCardPreference = (): Array<{ id: string; visible: boolean; order: number }> => {
    const saved = localStorage.getItem('dashboardCards');
    if (!saved) return [];
    try {
      const savedCards = JSON.parse(saved);
      if (!Array.isArray(savedCards)) return [];
      return savedCards
        .filter((entry): entry is { id: string; visible?: boolean; order?: number } => Boolean(entry?.id))
        .map(entry => ({ id: entry.id, visible: entry.visible ?? true, order: typeof entry.order === 'number' ? entry.order : 99 }));
    } catch {
      return [];
    }
  };

  // 卡片目录（后台配置，可更新：订阅自定义事件与跨标签 storage）→ 权限过滤 → 偏好合并
  const [pcCardCatalog, setPcCardCatalog] = useState<PcWorkbenchCardConfig[]>(getPcCards);
  useEffect(() => subscribePcCards(() => {
    setPcCardCatalog(getPcCards());
    setCards(buildCardsFromCatalog(getPcCards()));
    setMyCardRequests(getMyCardRequests(MAIN_USER_NAME));
  }), []);

  // 功能入口申请（常用功能「没有我想要的功能入口」链路）：提交 / 后台审批后实时同步
  useEffect(() => subscribeFeatureEntryRequests(() => {
    setMyFeatureRequests(getMyFeatureEntryRequests(MAIN_USER_NAME));
    setApprovedFeatureEntries(getApprovedFeatureEntries());
  }), []);

  // 当前用户访问上下文（人员 ID + 部门路径 + 用户组展开）
  const buildAccessContext = (): UserAccessContext => {
    const person = findContactByName(MAIN_USER_NAME);
    const department = person?.department || '';
    const departmentPaths = department ? department.split('/').map(part => part.trim()).filter(Boolean) : [];
    return {
      personId: person?.id || '',
      name: MAIN_USER_NAME,
      departmentPaths,
      userGroups: getUserGroups().map(group => ({ id: group.id, name: group.name, members: group.members.map(member => ({ userId: member.userId, name: member.name, department: member.department, kind: member.kind })) })),
    };
  };

  const buildCardsFromCatalog = (catalog: PcWorkbenchCardConfig[]): CardConfig[] => {
    const preference = readCardPreference();
    const context = buildAccessContext();
    return catalog
      // 展示门禁：仅「已通过 / 无需审批」且已上架（enabled）的卡片进入门户；
      // 待审批/已驳回/已停用的卡片不进「添加卡片」，停用后由此自动移除
      .filter(card => (card.approvalStatus === 'approved' || card.approvalStatus === 'none')
        && card.enabled
        && canUserAccessCard(card, context))
      .map(card => {
        // 偏好键：组件卡=componentKey（旧偏好兼容）；应用入口卡=卡片 ID
        const prefKey = card.kind === 'component' ? card.componentKey : card.id;
        const pref = preference.find(item => item.id === prefKey);
        if (card.kind === 'component') {
          if (!findTemplate(card.componentKey)) return null; // 未注册模板不渲染
          const base = initialCards.find(item => item.id === card.componentKey) ?? initialCards[0];
          return {
            ...base,
            name: card.title || base.name,
            visible: pref ? pref.visible : card.defaultVisible,
            order: pref ? pref.order : card.sort - 1,
            catalogId: card.id,
            prefKey,
            override: { title: card.title, iconUrl: card.iconUrl || undefined, detailUrl: card.detailUrl || undefined },
            __catalogDetail__: card.detailUrl || undefined,
          } as CardConfig & { __catalogDetail__?: string };
        }
        return {
          id: 'link' as CardType,
          name: card.title,
          icon: <LayoutGrid size={20} />,
          visible: pref ? pref.visible : card.defaultVisible,
          order: pref ? pref.order : card.sort - 1,
          catalogId: card.id,
          prefKey,
          linkCard: { entryUrl: card.entryUrl, detailUrl: card.detailUrl || undefined, iconUrl: card.iconUrl || undefined, description: card.description },
        } as CardConfig;
      })
      .filter((card): card is CardConfig => card !== null)
      .sort((a, b) => a.order - b.order);
  };

  const [cards, setCards] = useState<CardConfig[]>(() => buildCardsFromCatalog(getPcCards()));
  
  // 系统选择状态
  const [systems] = useState<System[]>(() => {
    return businessSystems;
  });
  
  const [showSettings, setShowSettings] = useState(false);
  const [activeStatKey, setActiveStatKey] = useState<StatKey>('approval');
  const [activeDialog, setActiveDialog] = useState<DialogType>(null);
  const [personalView, setPersonalView] = useState<PersonalView>('dashboard');
  const [workItemList, setWorkItemList] = useState<WorkItem[]>(workItems);
  const [selectedWorkItemId, setSelectedWorkItemId] = useState(workItems[0]?.id ?? '');
  const [selectedWorkItemTaskId, setSelectedWorkItemTaskId] = useState(workItems[0]?.tasks[0]?.id ?? '');
  const [detailContext, setDetailContext] = useState<DetailContext>({ returnView: 'workItemBoard' });
  const [workItemFlowReturnView, setWorkItemFlowReturnView] = useState<WorkItemReturnView>('workItemBoard');
  const [workItemCreateReturnView, setWorkItemCreateReturnView] = useState<WorkItemCreateReturnView>('workItemBoard');
  const [layoutCategory, setLayoutCategory] = useState<'data' | 'app'>('data');
  const [systemPickerKeyword, setSystemPickerKeyword] = useState('');
  const [featurePickerKeyword, setFeaturePickerKeyword] = useState('');
  const [activeSystemPickerCategory, setActiveSystemPickerCategory] = useState('全部');
  const [activeFeaturePickerCategory, setActiveFeaturePickerCategory] = useState('全部');
  const layoutContentRef = useRef<HTMLDivElement>(null);
  const systemPickerContentRef = useRef<HTMLDivElement>(null);
  const featurePickerContentRef = useRef<HTMLDivElement>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [jumpTip, setJumpTip] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dutyDayOffset, setDutyDayOffset] = useState<keyof typeof dutySchedule>(0);
  const [dutyKeyword, setDutyKeyword] = useState('');
  const [requestDraft, setRequestDraft] = useState<RequestDraft>({
    title: '',
    description: '',
    iconUrl: '',
    entryUrl: '',
    detailUrl: '',
    module: '首页-快捷入口模块',
    address: '',
    sort: '',
  });
  /** 我的卡片申请记录（客户端来源 + 本人提交），随卡片目录变更实时刷新 */
  const [myCardRequests, setMyCardRequests] = useState(() => getMyCardRequests(MAIN_USER_NAME));
  /** 表单脏数据保护：待确认关闭申请表单 */
  const [discardRequestConfirm, setDiscardRequestConfirm] = useState(false);
  /** 撤回申请二次确认 */
  const [withdrawRequestId, setWithdrawRequestId] = useState<string | null>(null);
  /** 重新提交二次确认 */
  const [resubmitRequestId, setResubmitRequestId] = useState<string | null>(null);
  /** 功能入口申请记录（常用功能「没有我想要的功能入口」链路），随申请与审批变更实时刷新 */
  const [myFeatureRequests, setMyFeatureRequests] = useState(() => getMyFeatureEntryRequests(MAIN_USER_NAME));
  /** 审批通过的功能入口（全量），进入「常用功能」可选功能列表 */
  const [approvedFeatureEntries, setApprovedFeatureEntries] = useState(() => getApprovedFeatureEntries());
  /** 功能入口「我的申请」浮层（叠在申请弹框上层） */
  const [featureRequestsOpen, setFeatureRequestsOpen] = useState(false);
  /** 撤回功能入口申请二次确认 */
  const [withdrawFeatureRequestId, setWithdrawFeatureRequestId] = useState<string | null>(null);
  /** 重新提交目标：我的申请里点击「重新提交」后进入申请弹框，预填原内容，提交时复用同 id */
  const [resubmitFeatureTargetId, setResubmitFeatureTargetId] = useState<string | null>(null);
  const [dataCardDisplayCounts, setDataCardDisplayCounts] = useState<Record<StatKey, number>>(() => {
    const saved = localStorage.getItem('dataCardDisplayCounts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<Record<StatKey, number>>;
        return { ...defaultDataCardDisplayCounts, ...parsed };
      } catch {
        return defaultDataCardDisplayCounts;
      }
    }
    const legacyApprovalCount = Number(localStorage.getItem('approvalDisplayCount'));
    return {
      ...defaultDataCardDisplayCounts,
      approval: Number.isFinite(legacyApprovalCount) && legacyApprovalCount > 0 ? legacyApprovalCount : defaultDataCardDisplayCounts.approval,
    };
  });
  const [configuringStatKey, setConfiguringStatKey] = useState<StatKey>('approval');
  // 未读文档展示数量
  const [documentsDisplayCount, setDocumentsDisplayCount] = useState<number>(() => {
    const saved = localStorage.getItem('documentsDisplayCount');
    const parsed = saved ? Number(saved) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 4;
  });
  useEffect(() => { localStorage.setItem('documentsDisplayCount', String(documentsDisplayCount)); }, [documentsDisplayCount]);
  // 临期课程展示数量
  const [coursesDisplayCount, setCoursesDisplayCount] = useState<number>(() => {
    const saved = localStorage.getItem('coursesDisplayCount');
    const parsed = saved ? Number(saved) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 3;
  });
  useEffect(() => { localStorage.setItem('coursesDisplayCount', String(coursesDisplayCount)); }, [coursesDisplayCount]);
  // 通用展示数量编辑目标（documents/courses）
  const [countEditTarget, setCountEditTarget] = useState<'documents' | 'courses' | null>(null);
  const [customTodos, setCustomTodos] = useState<TodoItem[]>(() => {
    const saved = localStorage.getItem('customDashboardTodos');
    if (!saved) return [];
    try {
      return JSON.parse(saved) as TodoItem[];
    } catch {
      return [];
    }
  });
    // 数据卡片排序（展示键序，持久化）
  const [statOrder, setStatOrder] = useState<StatKey[]>(() => {
    const saved = localStorage.getItem('dashboardStatOrder');
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((k): k is StatKey => typeof k === 'string') : [];
    } catch { return []; }
  });
  useEffect(() => {
    localStorage.setItem('dashboardStatOrder', JSON.stringify(statOrder));
  }, [statOrder]);
  // 编辑布局：拖拽排序
  const [draggingLayout, setDraggingLayout] = useState<{ list: 'data' | 'app'; id: string } | null>(null);
  // 添加官方卡片面板（分类目标）
  const [addingCategory, setAddingCategory] = useState<'data' | 'app' | null>(null);
  const [pendingAdds, setPendingAdds] = useState<string[]>([]);

  const [hiddenStatKeys, setHiddenStatKeys] = useState<StatKey[]>(() => {
    const saved = localStorage.getItem('hiddenDashboardStats');
    if (!saved) return [];
    try {
      return JSON.parse(saved) as StatKey[];
    } catch {
      return [];
    }
  });
  const [newTodoDraft, setNewTodoDraft] = useState({
    title: '手动新增任务',
    owner: MAIN_USER_NAME,
    progress: '20',
    subtasks: [
      { name: '拆解子任务', owner: '待指派', progress: '0' },
      { name: '同步任务进展', owner: '协作人', progress: '40' },
    ],
  });
  const [workItemCreateDraft, setWorkItemCreateDraft] = useState<WorkItemCreateDraft>({
    sourceKind: 'manual' as WorkItemCreateSourceKind,
    sourceId: '',
    matchTasks: false,
    title: '',
    description: '',
    type: '专项推进' as WorkItemType,
    deadline: '2026-08-15',
    owner: MAIN_USER_NAME,
    assistant: MAIN_USER_NAME,
    teamType: '项目组' as WorkItem['teamType'],
    teamName: '我关注的项目组',
    reportCycle: '本周',
    membersText: MAIN_USER_NAME,
  });
  const [workItemReportDraft, setWorkItemReportDraft] = useState({
    thisPeriod: '',
    nextPlan: '',
    risk: '',
    progress: 70,
  });
  const [workItemReportTaskId, setWorkItemReportTaskId] = useState<string | undefined>(undefined);
  const [workItemTaskDraft, setWorkItemTaskDraft] = useState({
    title: '',
    owner: MAIN_USER_NAME,
    due: '',
  });
  const [workItemCommentDraft, setWorkItemCommentDraft] = useState('');
  const [workItemTaskParentId, setWorkItemTaskParentId] = useState<string | undefined>(undefined);
  const [todoSources, setTodoSources] = useState<TodoSource[]>(() => {
    const saved = localStorage.getItem('dashboardTodoSources');
    if (!saved) return defaultTodoSources;
    try {
      const parsed = JSON.parse(saved) as TodoSource[];
      return defaultTodoSources.map(source => parsed.find(item => item.id === source.id) || source);
    } catch {
      return defaultTodoSources;
    }
  });
  const [trackedItems] = useState<TrackedItem[]>(() => {
    const saved = localStorage.getItem('dashboardTrackedItems');
    if (!saved) return defaultTrackedItems;
    try {
      const parsed = JSON.parse(saved) as TrackedItem[];
      return parsed.length > 0 ? parsed : defaultTrackedItems;
    } catch {
      return defaultTrackedItems;
    }
  });
  // 7 日点击频次（常用系统/常用功能排序依据）
  const [clickFreq, setClickFreq] = useState<ClickFreqMap>(() => readClickFreq());
  const handleClickTracked = (id: string) => {
    setClickFreq(recordClickFreq(id));
  };

  const [pinnedFeatureIds, setPinnedFeatureIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('pinnedCommonFeatures');
    if (!saved) return defaultPinnedFeatureIds;
    try {
      const parsed = JSON.parse(saved) as string[];
      const valid = parsed.filter(id => getMergedCommonFeatures().some(feature => feature.id === id));
      if (localStorage.getItem(defaultFeaturePresetKey) === '1') {
        return valid.length > 0 ? valid : defaultPinnedFeatureIds;
      }
      return Array.from(new Set([...valid, ...defaultPinnedFeatureIds]));
    } catch {
      return defaultPinnedFeatureIds;
    }
  });
  const [selectedSystems, setSelectedSystems] = useState<string[]>(() => {
    const saved = localStorage.getItem('selectedSystems');
    if (!saved) return defaultSystemIds;
    const parsed = JSON.parse(saved) as string[];
    const valid = Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string' && businessSystems.some(system => system.id === id)) : [];
    if (localStorage.getItem(selectedSystemsPresetKey) === '1') {
      return valid.length > 0 ? valid : defaultSystemIds;
    }
    const merged = Array.from(new Set([...valid, ...defaultSystemIds]));
    return merged.length > 0 ? merged : defaultSystemIds;
  });

  // 切换菜单显示
  const toggleMenu = useCallback((id: string) => {
    setMenuId(prev => prev === id ? null : id);
  }, []);

  const showJumpTip = useCallback((destination: string) => {
    setJumpTip(destination);
    window.setTimeout(() => setJumpTip(null), 1800);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => setToastMessage(null), 1800);
  }, []);

  // 保存卡片配置：只落偏好三元组（id/visible/order），避免把 JSX 与 'link' 重复键写进本地存储
  useEffect(() => {
    const preference = cards.map((card, index) => ({ id: cardKey(card), visible: card.visible, order: index }));
    localStorage.setItem('dashboardCards', JSON.stringify(preference));
  }, [cards]);

  // 保存系统选择
  useEffect(() => {
    localStorage.setItem('dashboardSystems', JSON.stringify(systems));
    localStorage.setItem('selectedSystems', JSON.stringify(selectedSystems));
    localStorage.setItem(selectedSystemsPresetKey, '1');
  }, [systems, selectedSystems]);

  useEffect(() => {
    localStorage.setItem('dashboardTodoSources', JSON.stringify(todoSources));
  }, [todoSources]);

  useEffect(() => {
    localStorage.setItem('dashboardTrackedItems', JSON.stringify(trackedItems));
  }, [trackedItems]);

  useEffect(() => {
    localStorage.setItem('dataCardDisplayCounts', JSON.stringify(dataCardDisplayCounts));
  }, [dataCardDisplayCounts]);

  useEffect(() => {
    localStorage.setItem('customDashboardTodos', JSON.stringify(customTodos));
  }, [customTodos]);

  useEffect(() => {
    localStorage.setItem('hiddenDashboardStats', JSON.stringify(hiddenStatKeys));
  }, [hiddenStatKeys]);

  useEffect(() => {
    localStorage.setItem('pinnedCommonFeatures', JSON.stringify(pinnedFeatureIds));
    localStorage.setItem(defaultFeaturePresetKey, '1');
  }, [pinnedFeatureIds]);

  // 切换卡片可见性（按偏好键匹配，避免多张 link 卡互相串号）
  const toggleCard = useCallback((key: string) => {
    setCards(prev => prev.map(card =>
      cardKey(card) === key ? { ...card, visible: !card.visible } : card
    ));
  }, []);

  // 切换系统选择
  const toggleSystem = useCallback((id: string) => {
    setSelectedSystems(prev => 
      prev.includes(id) 
        ? prev.filter(s => s !== id)
        : [...prev, id]
    );
  }, []);

  // 过滤可见的卡片并排序
  const visibleCards = cards
    .filter(card => card.visible)
    .sort((a, b) => a.order - b.order);

  // 过滤显示的系统
  const displayedSystems = sortByFreq(systems.filter(sys => selectedSystems.includes(sys.id)), sys => sys.id, clickFreq);
  const systemPickerSearch = systemPickerKeyword.trim().toLowerCase();
  const featurePickerSearch = featurePickerKeyword.trim().toLowerCase();
  // 常用功能全量池：内置功能 + 审批通过的功能入口申请（通过/后台直增即进入可选列表，按所属模块归类）
  const allCommonFeatures = getMergedCommonFeatures();
  const approvedModuleCategories = [...new Set(approvedFeatureEntries.map(record => record.module.replace('首页-', '')))];
  const allFeaturePickerCategories = [
    ...featurePickerCategories,
    ...approvedModuleCategories.filter(category => !featurePickerCategories.includes(category)),
  ];
  const systemPickerSections = systemPickerCategories
    .map(category => ({
      category,
      items: systems.filter(system => {
        const inCategory = (system.category || '其他') === category;
        const matchesSearch = !systemPickerSearch
          || system.name.toLowerCase().includes(systemPickerSearch)
          || (system.description || '').toLowerCase().includes(systemPickerSearch)
          || (system.source || '').toLowerCase().includes(systemPickerSearch)
          || (system.category || '').toLowerCase().includes(systemPickerSearch);
        return inCategory && matchesSearch;
      }),
    }))
    .filter(section => section.items.length > 0);
  const featurePickerSections = allFeaturePickerCategories
    .map(category => ({
      category,
      items: allCommonFeatures.filter(feature => {
        const inCategory = feature.category === category;
        const matchesSearch = !featurePickerSearch
          || feature.name.toLowerCase().includes(featurePickerSearch)
          || feature.category.toLowerCase().includes(featurePickerSearch)
          || (feature.destination || '').toLowerCase().includes(featurePickerSearch);
        return inCategory && matchesSearch;
      }),
    }))
    .filter(section => section.items.length > 0);
  const enabledTodoSourceNames = todoSources.filter(source => source.enabled).map(source => source.name);
  const displayedTodoItems = [...todoItems, ...customTodos].filter(item => enabledTodoSourceNames.includes(item.source));
  const myTodoActions = deriveMyTodoActions(workItemList);
  const myTrackedWorkItems = deriveMyTrackedWorkItems(workItemList);
  const dashboardTodoItems: TodoItem[] = [
    ...myTodoActions.map(item => ({
      id: item.id,
      title: item.title,
      source: item.source,
      owner: MAIN_USER_NAME,
      due: item.due,
      status: item.status,
      progress: item.progress,
    })),
    ...displayedTodoItems,
  ];
  const dashboardProgressItems: TrackedItem[] = myTrackedWorkItems.map(item => ({
    id: item.id,
    title: item.title,
    source: item.sourceRefs.some(source => source.type === 'OKR') ? 'okr' : 'project',
    owner: item.owner,
    progress: item.progress,
    status: item.status,
    tasks: item.tasks.map(task => ({ name: task.title, owner: task.owner, progress: task.progress })),
  }));
  const selectedWorkItem = workItemList.find(item => item.id === selectedWorkItemId) || myTrackedWorkItems[0] || workItemList[0];

  useEffect(() => {
    const result = (location.state as {
      advisorResult?: {
        source?: string;
        contextId?: string;
        draft?: Partial<{ summary: string; completed: string; risks: string; nextPlan: string }>;
      };
    } | null)?.advisorResult;
    if (!result || result.source !== 'work-item' || handledAdvisorResult.current === location.key) return;
    const item = workItemList.find(candidate => candidate.id === result.contextId);
    if (!item) return;
    handledAdvisorResult.current = location.key;
    setSelectedWorkItemId(item.id);
    setWorkItemFlowReturnView('workItemBoard');
    setWorkItemReportTaskId(undefined);
    setWorkItemReportDraft({
      thisPeriod: result.draft?.completed || result.draft?.summary || '',
      nextPlan: result.draft?.nextPlan || '',
      risk: result.draft?.risks || '',
      progress: Math.min(100, Math.max(item.progress, 70)),
    });
    setPersonalView('reportSubmit');
    showToast('如意参谋师草稿已回填，可继续编辑');
  }, [location.key, location.state, showToast, workItemList]);
  const selectedWorkItemTask = selectedWorkItem?.tasks.find(task => task.id === selectedWorkItemTaskId) || selectedWorkItem?.tasks[0];
  const currentCreateSourceOptions = workItemCreateSourceOptions.filter(source => source.kind === workItemCreateDraft.sourceKind);
  const selectedCreateSource = workItemCreateSourceOptions.find(source => source.id === workItemCreateDraft.sourceId);
  const visibleStats = dashboardStats
    .map(stat => {
      if (stat.key === 'todo') return { ...stat, count: String(displayedTodoItems.length + myTodoActions.length), summary: '我的待办' };
      if (stat.key === 'progress') return { ...stat, count: String(myTrackedWorkItems.length), summary: '事项协同看板' };
      return stat;
    })
    .filter(item => !hiddenStatKeys.includes(item.key));
  const activeStat = visibleStats.find(item => item.key === activeStatKey) || visibleStats[0] || dashboardStats[0];
  const activeTone = statToneMap[activeStat.color];
  const pinnedFeatures = sortByFreq(allCommonFeatures.filter(feature => pinnedFeatureIds.includes(feature.id)), feature => feature.id, clickFreq);
  const activeDuty = dutySchedule[dutyDayOffset];
  const displayedDutyItems = activeDuty.items.filter(item => {
    const keyword = dutyKeyword.trim();
    return !keyword || item.post.includes(keyword) || item.user.includes(keyword);
  });
  const dataLayoutOptions = dashboardStats.map(stat => ({
    id: stat.key,
    name: stat.title,
    description: stat.summary,
    checked: !hiddenStatKeys.includes(stat.key),
    onToggle: () => setHiddenStatKeys(prev => prev.includes(stat.key) ? prev.filter(item => item !== stat.key) : [...prev, stat.key]),
  }));
  // 编辑布局列表（排序后）：数据卡按 statOrder，应用卡按 card.order
  const orderedDataLayout = (() => {
    const base = dashboardStats.map(stat => ({
      id: stat.key as string,
      name: stat.title,
      description: stat.summary,
      checked: !hiddenStatKeys.includes(stat.key),
      onToggle: () => setHiddenStatKeys(prev => prev.includes(stat.key) ? prev.filter(item => item !== stat.key) : [...prev, stat.key]),
    }));
    if (statOrder.length === 0) return base;
    return [...base].sort((a, b) => {
      const ai = statOrder.indexOf(a.id as StatKey), bi = statOrder.indexOf(b.id as StatKey);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  })();

  // 应用卡片区：内置组件卡 + 所有应用入口卡（link 卡按目录 id 区分）
  const isAppLayoutCard = (card: CardConfig) => card.id === 'link' || BASE_APP_CARD_IDS.includes(card.id);

  const orderedAppLayout = [...cards]
    .filter(isAppLayoutCard)
    .sort((a, b) => a.order - b.order)
    .map(card => ({
      id: cardKey(card),
      name: card.name,
      description: card.linkCard?.description
        || (card.id === 'officeApps' ? '工作汇报、航班动态等入口' : card.id === 'duty' ? '公司值班岗位与人员' : '门户应用卡片'),
      checked: card.visible,
      onToggle: () => toggleCard(cardKey(card)),
    }));

  // 拖拽落点重排
  const handleLayoutDrop = (list: 'data' | 'app', targetId: string) => {
    if (!draggingLayout || draggingLayout.list !== list || draggingLayout.id === targetId) return;
    const sourceList = list === 'data' ? orderedDataLayout : orderedAppLayout;
    const ids = sourceList.map(item => item.id);
    const from = ids.indexOf(draggingLayout.id);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    if (list === 'data') {
      setStatOrder(ids as StatKey[]);
    } else {
      setCards(prev => prev.map(card => {
        const index = ids.indexOf(cardKey(card));
        return index >= 0 ? { ...card, order: index } : card;
      }));
    }
    setDraggingLayout(null);
  };

  const appLayoutOptions = [...cards]
    .filter(isAppLayoutCard)
    .map(card => ({
      id: cardKey(card),
      name: card.name,
      description: card.linkCard?.description
        || (card.id === 'officeApps' ? '工作汇报、航班动态等入口' : card.id === 'duty' ? '公司值班岗位与人员' : '门户应用卡片'),
      checked: card.visible,
      onToggle: () => toggleCard(cardKey(card)),
    }));

  const scrollToLayoutSection = useCallback((category: 'data' | 'app') => {
    setLayoutCategory(category);
    const container = layoutContentRef.current;
    const section = document.getElementById(`layout-section-${category}`);
    if (!container || !section) return;
    container.scrollTo({
      top: section.offsetTop - 16,
      behavior: 'smooth',
    });
  }, []);

  const scrollToPickerSection = useCallback((
    containerRef: { current: HTMLDivElement | null },
    activeLabel: string,
    sectionId: string,
    setActive: (value: string) => void,
  ) => {
    setActive(activeLabel);
    const container = containerRef.current;
    if (!container) return;
    if (activeLabel === '全部') {
      container.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const section = document.getElementById(sectionId);
    if (!section) return;
    container.scrollTo({
      top: section.offsetTop - container.offsetTop - 8,
      behavior: 'smooth',
    });
  }, []);

  const handleLayoutContentScroll = useCallback(() => {
    const container = layoutContentRef.current;
    if (!container) return;
    const sections = [
      { key: 'data' as const, element: document.getElementById('layout-section-data') },
      { key: 'app' as const, element: document.getElementById('layout-section-app') },
    ];
    const activeSection = [...sections].reverse().find(section => section.element && section.element.offsetTop <= container.scrollTop + 80);
    if (activeSection && activeSection.key !== layoutCategory) {
      setLayoutCategory(activeSection.key);
    }
  }, [layoutCategory]);

  const handleStatEdit = useCallback((key: StatKey) => {
    setConfiguringStatKey(key);
    setActiveDialog('dataCardConfig');
  }, []);

  const handleStatSelect = useCallback((key: StatKey) => {
    setMenuId(null);
    setActiveStatKey(key);
    setPersonalView('dashboard');
  }, []);

  const handleStatMore = useCallback((key: StatKey) => {
    setActiveStatKey(key);
    if (key === 'todo') {
      setPersonalView('todo');
      return;
    }
    if (key === 'progress') {
      setPersonalView('workItemBoard');
      return;
    }
    setPersonalView('dataCardDetail');
  }, []);

  const backToDashboard = useCallback(() => {
    setPersonalView('dashboard');
  }, []);

  const openConfiguredEntry = useCallback((label: string, target?: string, mode: PortalOpenMode = 'auto') => {
    openPortalLink({
      url: target,
      label,
      mode,
      navigate,
      onFeedback: showJumpTip,
    });
  }, [navigate, showJumpTip]);

  const handleSystemClick = useCallback((system: System) => {
    const target = `/pc_client/business?system=${system.id}`;
    openConfiguredEntry(system.name, target, system.openMode || 'auto');
  }, [openConfiguredEntry]);

  const handleFeatureClick = useCallback((feature: CommonFeature) => {
    openConfiguredEntry(feature.name, feature.path, feature.openMode || (feature.path ? 'auto' : 'native'));
  }, [openConfiguredEntry]);

  const toggleFeature = useCallback((id: string) => {
    setPinnedFeatureIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  }, []);

  const addManualTodo = useCallback(() => {
    setCustomTodos(prev => [
      ...prev,
      {
        id: `custom-todo-${Date.now()}`,
        title: newTodoDraft.title.trim() || '手动新增任务',
        source: '任务',
        owner: newTodoDraft.owner.trim() || MAIN_USER_NAME,
        due: '今天',
        status: '进行中',
        progress: Number(newTodoDraft.progress) || 0,
        subtasks: newTodoDraft.subtasks.map(task => ({
          name: task.name.trim() || '未命名子任务',
          owner: task.owner.trim() || '待指派',
          progress: Number(task.progress) || 0,
        })),
      },
    ]);
    setActiveDialog(null);
  }, [newTodoDraft]);

  const openWorkItemDetail = useCallback((itemId: string, context: DetailContext = { returnView: 'workItemBoard' }) => {
    setSelectedWorkItemId(itemId);
    setDetailContext(context);
    setPersonalView('itemDetail');
  }, []);

  const openWorkItemTaskDetail = useCallback((itemId: string, taskId: string, returnView: WorkItemReturnView = 'workItemBoard') => {
    setSelectedWorkItemId(itemId);
    setSelectedWorkItemTaskId(taskId);
    setWorkItemFlowReturnView(returnView);
    setPersonalView('taskDetail');
  }, []);

  const openWorkItemReport = useCallback((itemId: string, returnView: WorkItemReturnView = 'workItemBoard', taskId?: string) => {
    const item = workItemList.find(candidate => candidate.id === itemId);
    if (!item) return;
    setSelectedWorkItemId(itemId);
    setWorkItemFlowReturnView(returnView);
    setWorkItemReportTaskId(taskId);
    setWorkItemReportDraft({
      thisPeriod: '',
      nextPlan: '',
      risk: '',
      progress: Math.min(100, Math.max(item.progress, 70)),
    });
    setPersonalView('reportSubmit');
  }, [workItemList]);

  const openWorkItemTask = useCallback((itemId: string, parentTaskId?: string, returnView: WorkItemReturnView = 'workItemBoard') => {
    const item = workItemList.find(candidate => candidate.id === itemId);
    const parentTask = parentTaskId ? item?.tasks.find(task => task.id === parentTaskId) : undefined;
    const rootParentTaskId = parentTask?.parentId || parentTaskId;
    setSelectedWorkItemId(itemId);
    setWorkItemFlowReturnView(returnView);
    setWorkItemTaskParentId(rootParentTaskId);
    setWorkItemTaskDraft({ title: '', owner: MAIN_USER_NAME, due: '' });
    setPersonalView('taskCreate');
  }, [workItemList]);

  const openWorkItemComment = useCallback((itemId: string, returnView: WorkItemReturnView = 'workItemBoard') => {
    setSelectedWorkItemId(itemId);
    setWorkItemFlowReturnView(returnView);
    setWorkItemCommentDraft('');
    setPersonalView('evaluationSubmit');
  }, []);

  const openWorkItemCreate = useCallback((returnView: WorkItemCreateReturnView = 'workItemBoard') => {
    setWorkItemCreateReturnView(returnView);
    setPersonalView('itemCreate');
  }, []);

  const applyWorkItemCreateSource = useCallback((source?: WorkItemCreateSourceOption) => {
    setWorkItemCreateDraft(prev => ({
      ...prev,
      sourceId: source?.id || '',
      matchTasks: source ? prev.matchTasks : false,
      title: source?.title || prev.title,
      description: source?.description || prev.description,
      type: source?.workItemType || prev.type,
      deadline: source?.deadline || prev.deadline,
      teamType: source?.teamType || prev.teamType,
      teamName: source?.teamName || prev.teamName,
    }));
  }, []);

  const handleWorkItemCreateSourceKindChange = useCallback((sourceKind: WorkItemCreateSourceKind) => {
    const nextSource = workItemCreateSourceOptions.find(source => source.kind === sourceKind);
    setWorkItemCreateDraft(prev => ({
      ...prev,
      sourceKind,
      sourceId: nextSource?.id || '',
      matchTasks: sourceKind === 'manual' ? false : prev.matchTasks,
      title: nextSource?.title || (sourceKind === 'manual' ? '' : prev.title),
      description: nextSource?.description || (sourceKind === 'manual' ? '' : prev.description),
      type: nextSource?.workItemType || '专项推进',
      deadline: nextSource?.deadline || '2026-08-15',
      teamType: nextSource?.teamType || '项目组',
      teamName: nextSource?.teamName || '我关注的项目组',
    }));
  }, []);

  const handleCreateWorkItem = useCallback(() => {
    const title = workItemCreateDraft.title.trim();
    if (!title) {
      showToast('请填写事项名称');
      return;
    }

    const selectedSource = workItemCreateSourceOptions.find(source => source.id === workItemCreateDraft.sourceId);
    const sourceKind = workItemCreateDraft.sourceKind;
    const sourceLabel = workItemCreateSourceKinds.find(source => source.id === sourceKind)?.label || '手动任务创建';
    const owner = workItemCreateDraft.owner.trim() || MAIN_USER_NAME;
    const assistant = workItemCreateDraft.assistant.trim() || MAIN_USER_NAME;
    const draftMembers = workItemCreateDraft.membersText
      .split(/[、,，\s]+/)
      .map(member => member.trim())
      .filter(Boolean);
    const sourceRef = selectedSource
      ? { id: selectedSource.id, type: selectedSource.sourceType, title: selectedSource.label, status: '已接入' as const }
      : { id: `src-${Date.now()}`, type: '任务执行记录' as const, title: sourceLabel, status: '已接入' as const };
    const matchedTasks: WorkItemTask[] = selectedSource && workItemCreateDraft.matchTasks
      ? selectedSource.taskTemplates.map((task, index) => ({
        id: `task-personal-${Date.now()}-${index}`,
        title: task.title,
        assigner: owner,
        assignee: task.owner,
        owner: task.owner,
        due: task.due,
        status: task.status,
        progress: task.progress,
        executionReports: [],
      }))
      : [];

    const nextItem: WorkItem = {
      id: `wi-personal-${Date.now()}`,
      title,
      type: workItemCreateDraft.type,
      status: '推进中',
      owner,
      assistant,
      members: Array.from(new Set([owner, assistant, ...draftMembers, ...matchedTasks.map(task => task.owner)])),
      teamType: workItemCreateDraft.teamType,
      teamName: workItemCreateDraft.teamName.trim() || selectedSource?.teamName || '我关注的项目组',
      reportCycle: workItemCreateDraft.reportCycle.trim() || '本周',
      deadline: workItemCreateDraft.deadline || '待确认',
      progress: matchedTasks.length > 0 ? Math.round(matchedTasks.reduce((sum, task) => sum + task.progress, 0) / matchedTasks.length) : 10,
      riskLevel: '正常',
      description: workItemCreateDraft.description.trim() || '由个人门户创建的跟进事项。',
      okrLinks: [],
      sourceRefs: [sourceRef],
      latestReport: matchedTasks.length > 0 ? '事项已创建，并已根据来源匹配任务。' : '事项已创建，等待补充首阶段进展。',
      tasks: matchedTasks,
      reports: [],
      comments: [],
      timeline: [
        { id: `time-${Date.now()}`, actor: owner, action: selectedSource ? `从${sourceLabel}创建事项` : '创建事项', time: '刚刚' },
      ],
    };
    setWorkItemList(prev => [nextItem, ...prev]);
    setSelectedWorkItemId(nextItem.id);
    setDetailContext({ returnView: workItemCreateReturnView });
    setPersonalView('itemDetail');
    setWorkItemCreateDraft({
      sourceKind: 'manual',
      sourceId: '',
      matchTasks: false,
      title: '',
      description: '',
      type: '专项推进',
      deadline: '2026-08-15',
      owner: MAIN_USER_NAME,
      assistant: MAIN_USER_NAME,
      teamType: '项目组',
      teamName: '我关注的项目组',
      reportCycle: '本周',
      membersText: MAIN_USER_NAME,
    });
    showToast('事项已创建');
  }, [showToast, workItemCreateDraft, workItemCreateReturnView]);

  const handleSubmitWorkItemReport = useCallback(() => {
    if (!selectedWorkItem) return;
    const thisPeriod = workItemReportDraft.thisPeriod.trim();
    if (!thisPeriod) {
      showToast('请填写本阶段完成事项');
      return;
    }
    const riskText = workItemReportDraft.risk.trim();
    const hasRisk = Boolean(riskText && riskText !== '暂无');
    const now = '刚刚';
    const relatedTaskIds = workItemReportTaskId
      ? [workItemReportTaskId]
      : selectedWorkItem.tasks.filter(task => task.assignee === MAIN_USER_NAME && task.status !== '已完成').map(task => task.id).slice(0, 2);
    setWorkItemList(prev => prev.map(item => item.id === selectedWorkItem.id ? {
      ...item,
      progress: workItemReportDraft.progress,
      status: hasRisk ? '风险中' : workItemReportDraft.progress >= 100 ? '已完成' : '推进中',
      riskLevel: hasRisk ? '关注' : item.riskLevel === '风险' ? '关注' : '正常',
      latestReport: thisPeriod,
      tasks: item.tasks.map(task => relatedTaskIds.includes(task.id) ? {
        ...task,
        progress: workItemReportDraft.progress,
        status: workItemReportDraft.progress >= 100 ? '已完成' : hasRisk ? '延期' : '进行中',
        executionReports: [
          {
            id: `exec-${Date.now()}-${task.id}`,
            reporter: MAIN_USER_NAME,
            submittedAt: now,
            progress: workItemReportDraft.progress,
            summary: thisPeriod,
            risk: riskText || '暂无',
          },
          ...task.executionReports,
        ],
      } : task),
      reports: [
        {
          id: `report-${Date.now()}`,
          source: '事项填报',
          teamName: item.teamName,
          cycle: item.reportCycle,
          relatedTaskIds,
          member: MAIN_USER_NAME,
          submittedAt: now,
          thisPeriod,
          nextPlan: workItemReportDraft.nextPlan.trim() || '继续推进事项闭环。',
          risk: riskText || '暂无',
        },
        ...item.reports,
      ],
      timeline: [
        { id: `time-report-${Date.now()}`, actor: MAIN_USER_NAME, action: `提交事项汇报，进度至 ${workItemReportDraft.progress}%`, time: now },
        ...item.timeline,
      ],
    } : item));
    setWorkItemReportTaskId(undefined);
    setPersonalView(workItemFlowReturnView);
    showToast('事项汇报已提交');
  }, [selectedWorkItem, showToast, workItemFlowReturnView, workItemReportDraft, workItemReportTaskId]);

  const handleCreateWorkItemTask = useCallback(() => {
    if (!selectedWorkItem) return;
    const title = workItemTaskDraft.title.trim();
    if (!title) {
      showToast('请填写任务名称');
      return;
    }
    const parentTask = workItemTaskParentId ? selectedWorkItem.tasks.find(task => task.id === workItemTaskParentId) : undefined;
    const rootParentTaskId = parentTask?.parentId || workItemTaskParentId;
    const nextTask: WorkItemTask = {
      id: `task-${Date.now()}`,
      parentId: rootParentTaskId,
      title,
      assigner: MAIN_USER_NAME,
      assignee: workItemTaskDraft.owner.trim() || MAIN_USER_NAME,
      owner: workItemTaskDraft.owner.trim() || MAIN_USER_NAME,
      due: workItemTaskDraft.due.trim() || '待确认',
      status: '未开始',
      progress: 0,
      executionReports: [],
    };
    setWorkItemList(prev => prev.map(item => item.id === selectedWorkItem.id ? {
      ...item,
      tasks: [nextTask, ...item.tasks],
      timeline: [
        { id: `time-task-${Date.now()}`, actor: MAIN_USER_NAME, action: `${rootParentTaskId ? '创建子任务' : '指派任务'}：${nextTask.title}`, time: '刚刚' },
        ...item.timeline,
      ],
    } : item));
    setWorkItemTaskParentId(undefined);
    setPersonalView(workItemFlowReturnView);
    showToast(rootParentTaskId ? '子任务已创建' : '任务已指派');
  }, [selectedWorkItem, showToast, workItemFlowReturnView, workItemTaskDraft, workItemTaskParentId]);

  const handleCreateWorkItemComment = useCallback(() => {
    if (!selectedWorkItem) return;
    const content = workItemCommentDraft.trim();
    if (!content) {
      showToast('请填写评价内容');
      return;
    }
    const now = '刚刚';
    setWorkItemList(prev => prev.map(item => item.id === selectedWorkItem.id ? {
      ...item,
      comments: [
        { id: `comment-${Date.now()}`, author: MAIN_USER_NAME, targetType: '事项', targetId: item.id, attitude: '建议', content, createdAt: now },
        ...item.comments,
      ],
      timeline: [
        { id: `time-comment-${Date.now()}`, actor: MAIN_USER_NAME, action: '提交团队评价', time: now },
        ...item.timeline,
      ],
    } : item));
    setWorkItemCommentDraft('');
    setPersonalView(workItemFlowReturnView);
    showToast('评价已提交');
  }, [selectedWorkItem, showToast, workItemCommentDraft, workItemFlowReturnView]);

  const handleCompleteWorkItemTask = useCallback((itemId: string, taskId: string) => {
    setWorkItemList(prev => prev.map(item => item.id === itemId ? {
      ...item,
      tasks: item.tasks.map(task => task.id === taskId ? { ...task, status: '已完成', progress: 100 } : task),
      timeline: [
        { id: `time-done-${Date.now()}`, actor: MAIN_USER_NAME, action: '标记任务完成', time: '刚刚' },
        ...item.timeline,
      ],
    } : item));
    showToast('已标记完成');
  }, [showToast]);

  const hideStat = useCallback((key: StatKey) => {
    setHiddenStatKeys(prev => prev.includes(key) ? prev : [...prev, key]);
    if (activeStatKey === key) {
      const next = dashboardStats.find(item => item.key !== key && !hiddenStatKeys.includes(item.key));
      if (next) setActiveStatKey(next.key);
    }
    setMenuId(null);
  }, [activeStatKey, hiddenStatKeys]);

  const emptyRequestDraft = (): RequestDraft => ({
    title: '',
    description: '',
    iconUrl: '',
    entryUrl: '',
    detailUrl: '',
    module: '首页-快捷入口模块',
    address: '',
    sort: '',
  });

  const openRequestDialog = useCallback((type: 'cardRequest' | 'featureRequest') => {
    setRequestDraft(emptyRequestDraft());
    setResubmitFeatureTargetId(null);
    setActiveDialog(type);
  }, []);

  /** 申请表单是否有内容（脏数据保护判定，§3.2）；功能入口申请含模块偏离默认值或排序已填 */
  const isRequestDirty = (activeDialog === 'cardRequest' || activeDialog === 'featureRequest') && Boolean(
    requestDraft.title.trim()
    || requestDraft.description.trim()
    || requestDraft.iconUrl.trim()
    || requestDraft.entryUrl.trim()
    || requestDraft.detailUrl.trim()
    || (activeDialog === 'featureRequest' && (
      requestDraft.address.trim()
      || requestDraft.sort.trim()
      || requestDraft.module !== '首页-快捷入口模块'
    )),
  );

  /** 关闭申请表单：有内容先二次确认，避免误点丢失已填信息 */
  const requestCloseDialog = useCallback(() => {
    if (isRequestDirty) {
      setDiscardRequestConfirm(true);
      return;
    }
    setActiveDialog(null);
  }, [isRequestDirty]);

  // Esc 关闭申请表单同样走脏数据保护（§3.2）；「我的申请」浮层叠在上层时 Esc 不触发下层
  useEffect(() => {
    if (activeDialog !== 'cardRequest' && activeDialog !== 'featureRequest') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !featureRequestsOpen) requestCloseDialog();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDialog, requestCloseDialog, featureRequestsOpen]);

  const submitRequest = useCallback(() => {
    if (activeDialog === 'cardRequest') {
      const draft = requestDraft;
      if (!draft.title.trim()) { showToast('请填写卡片标题'); return; }
      if (!draft.description.trim()) { showToast('请填写卡片描述'); return; }
      if (!draft.iconUrl.trim()) { showToast('请上传卡片图标'); return; }
      if (!draft.entryUrl.trim()) { showToast('请填写卡片主地址'); return; }
      if (!draft.detailUrl.trim()) { showToast('请填写卡片详情地址'); return; }
      if (!isValidCardAddress(draft.entryUrl)) { showToast('主地址仅支持站内 /... 路径或合法 http/https 地址'); return; }
      if (!isValidCardAddress(draft.detailUrl)) { showToast('详情地址仅支持站内 /... 路径或合法 http/https 地址'); return; }
      const result = submitCardRequest({
        title: draft.title,
        description: draft.description,
        iconUrl: draft.iconUrl,
        entryUrl: draft.entryUrl,
        detailUrl: draft.detailUrl,
      }, MAIN_USER_NAME);
      if (!result.ok) { showToast(result.error || '提交失败，请稍后重试'); return; }
      setMyCardRequests(getMyCardRequests(MAIN_USER_NAME));
      setRequestDraft(emptyRequestDraft());
      setActiveDialog(null);
      showToast('已提交，等待管理员审批');
      return;
    }
    if (activeDialog === 'featureRequest') {
      // 功能入口申请：与卡片/业务系统申请同一审批链路（提交 → 后台审批 → 通知 → 可选列表）
      // 字段口径与生产「添加特定模块」一致：名称/所属模块/地址/图标(可选)/描述/排序
      const name = requestDraft.title.trim();
      if (!name) { showToast('请填写功能入口名称'); return; }
      if (!requestDraft.address.trim()) { showToast('请填写入口地址'); return; }
      if (!isValidCardAddress(requestDraft.address)) { showToast('地址仅支持站内 /... 路径或合法 http/https 地址'); return; }
      if (!requestDraft.description.trim()) { showToast('请填写功能描述'); return; }
      const sort = Number(requestDraft.sort);
      if (!requestDraft.sort.trim() || !Number.isInteger(sort) || sort < 0) { showToast('请填写不小于 0 的整数排序'); return; }
      const input = {
        name,
        module: requestDraft.module as FeatureEntryModule,
        address: requestDraft.address,
        iconUrl: requestDraft.iconUrl || undefined,
        description: requestDraft.description,
        sort,
      };
      const isResubmit = resubmitFeatureTargetId != null;
      const result = isResubmit
        ? resubmitFeatureEntryRequest(resubmitFeatureTargetId!, input)
        : submitFeatureEntryRequest(input, MAIN_USER_NAME);
      if (!result.ok) { showToast(result.error || '提交失败，请稍后重试'); return; }
      setMyFeatureRequests(getMyFeatureEntryRequests(MAIN_USER_NAME));
      setApprovedFeatureEntries(getApprovedFeatureEntries());
      setRequestDraft(emptyRequestDraft());
      setResubmitFeatureTargetId(null);
      setActiveDialog(null);
      showToast(isResubmit ? '已重新提交，等待管理员审批' : '已提交，等待管理员审批');
      return;
    }
    setActiveDialog(null);
    showToast('已提交申请流程');
  }, [activeDialog, requestDraft, resubmitFeatureTargetId, showToast]);

  /** 撤回待审批的功能入口申请（删除记录，二次确认，§3.3） */
  const confirmWithdrawFeatureRequest = useCallback(() => {
    if (!withdrawFeatureRequestId) return;
    withdrawFeatureEntryRequest(withdrawFeatureRequestId);
    setWithdrawFeatureRequestId(null);
    setMyFeatureRequests(getMyFeatureEntryRequests(MAIN_USER_NAME));
    showToast('已撤回申请');
  }, [withdrawFeatureRequestId, showToast]);

  /** 重新提交被驳回的功能入口申请：进入申请弹框并预填原申请内容，可修改后再次提交（弹框本身即确认步骤） */
  const openResubmitFeatureRequest = useCallback((record: FeatureEntryRequestRecord) => {
    setRequestDraft({
      title: record.name,
      description: record.description,
      iconUrl: record.iconUrl ?? '',
      entryUrl: '',
      detailUrl: '',
      module: record.module,
      address: record.address,
      sort: String(record.sort),
    });
    setResubmitFeatureTargetId(record.id);
    setFeatureRequestsOpen(false);
    setActiveDialog('featureRequest');
  }, []);

  /** 撤回待审批申请（删除记录，二次确认，§3.3） */
  const confirmWithdrawRequest = useCallback(() => {
    if (!withdrawRequestId) return;
    deletePcCard(withdrawRequestId);
    setWithdrawRequestId(null);
    setMyCardRequests(getMyCardRequests(MAIN_USER_NAME));
    showToast('已撤回申请');
  }, [withdrawRequestId, showToast]);

  /** 重新提交被驳回的申请：清空驳回原因与审批留痕，回到待审批 */
  const confirmResubmitRequest = useCallback(() => {
    if (!resubmitRequestId) return;
    resubmitPcCard(resubmitRequestId);
    setResubmitRequestId(null);
    setMyCardRequests(getMyCardRequests(MAIN_USER_NAME));
    showToast('已重新提交，等待管理员审批');
  }, [resubmitRequestId, showToast]);

  // 标题栏右侧功能操作组（统一规范）：更多=跳转详情页（三点icon）；编辑=配置卡片（设置icon，按卡片能力）
  const portalCardActions = (cardId: CardType): React.ReactNode => {
    // 编辑入口按卡片类型分发
    let editAction: React.ReactNode = null;
    switch (cardId) {
      case 'stats':
        // stats 是组合卡：编辑=当前激活数据卡的展示数量（dataCardConfig）
        editAction = (
          <button
            onClick={() => { setConfiguringStatKey(activeStatKey); setActiveDialog('dataCardConfig'); }}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            title="编辑展示数量"
          >
            <Settings size={16} />
          </button>
        );
        break;
      case 'systems':
        editAction = (
          <button onClick={() => setActiveDialog('commonSystems')} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" title="编辑常用系统">
            <Settings size={16} />
          </button>
        );
        break;
      case 'officeApps':
        editAction = (
          <button onClick={() => setActiveDialog('commonFeatures')} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" title="编辑常用功能">
            <Settings size={16} />
          </button>
        );
        break;
      case 'documents':
        editAction = (
          <button onClick={() => setCountEditTarget('documents')} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" title="编辑展示数量">
            <Settings size={16} />
          </button>
        );
        break;
      case 'courses':
        editAction = (
          <button onClick={() => setCountEditTarget('courses')} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700" title="编辑展示数量">
            <Settings size={16} />
          </button>
        );
        break;
      default:
        editAction = null;
    }

    // 更多=跳转对应详情页（后台 detailUrl 优先，未配置回退模板默认/提示）
    const backendDetail = pcCardCatalog.filter((entry): entry is Extract<PcWorkbenchCardConfig, { kind: 'component' }> => entry.kind === 'component').find(entry => entry.componentKey === cardId)?.detailUrl;
    const fallbackTargets: Partial<Record<CardType, string>> = {
      stats: '门户-数据卡片详情',
      documents: '门户-文档中心',
      calendar: '门户-日历',
      systems: '业务系统列表',
      officeApps: '门户-常用功能',
      duty: '公司值班页面',
      courses: '临期课程列表',
    };
    const moreTarget = backendDetail || fallbackTargets[cardId];

    return (
      <>
        {editAction}
        {cardId === 'calendar' && (
          <button
            onClick={() => navigate('/pc_client/calendar?create=1')}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            title="新增日程"
          >
            <Plus size={16} />
          </button>
        )}
        {cardId !== 'calendar' && (
          <button
            onClick={() => {
              if (backendDetail) {
                openPortalLink({ url: backendDetail, label: String(fallbackTargets[cardId] || '详情'), mode: 'auto', navigate });
              } else {
                showJumpTip(moreTarget || '详情页');
              }
            }}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            title="更多"
          >
            <MoreHorizontal size={16} />
          </button>
        )}
      </>
    );
  };

  // 应用入口卡片：图标+标题+描述，点击主体开主地址，更多图标开详情地址
  const renderLinkCard = (card: CardConfig): React.ReactNode => {
    const link = card.linkCard!;
    return (
      <button
        type="button"
        onClick={() => openPortalLink({ url: link.entryUrl, label: card.name, mode: 'auto', navigate })}
        className="group/link relative flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-gray-100 bg-white p-6 text-left shadow-sm transition-shadow duration-300 hover:shadow-lg"
      >
        {link.iconUrl ? (
          <img src={link.iconUrl} alt={card.name} className="h-12 w-12 rounded-xl object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-theme-600 text-white"><ChevronRight size={22} /></span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-lg font-bold text-gray-800 group-hover/link:text-theme-700">{card.name}</span>
          <span className="mt-1 block truncate text-sm text-gray-500">{link.description || '应用入口'}</span>
        </span>
        {link.detailUrl && (
          <span
            role="button"
            tabIndex={0}
            onClick={event => { event.stopPropagation(); openPortalLink({ url: link.detailUrl!, label: `${card.name} · 更多`, mode: 'auto', navigate }); }}
            onKeyDown={event => { if (event.key === 'Enter') { event.stopPropagation(); openPortalLink({ url: link.detailUrl!, label: `${card.name} · 更多`, mode: 'auto', navigate }); } }}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
            title="更多"
          >
            <MoreHorizontal size={16} />
          </span>
        )}
      </button>
    );
  };

  const renderPortalCard = (card: CardConfig) => {
    if (card.id === 'link' && card.linkCard) {
      return (
        <div className="group/card relative">
          {renderLinkCard(card)}
        </div>
      );
    }
    if (card.id === 'stats') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 min-[520px]:grid-cols-2 xl:grid-cols-4 gap-3 lg:gap-4">
            {visibleStats.map(stat => (
              <StatsCard
                key={stat.key}
                stat={stat}
                active={activeStatKey === stat.key}
                menuId={menuId}
                onSelect={handleStatSelect}
                onEdit={handleStatEdit}
                onHide={hideStat}
                onToggleMenu={toggleMenu}
              />
            ))}
          </div>
          <StatsDetailPanel
            activeStat={activeStat}
            tone={activeTone}
            approvals={approvalProcesses.slice(0, dataCardDisplayCounts.approval)}
            approvalTotal={approvalProcesses.length}
            todos={dashboardTodoItems.slice(0, dataCardDisplayCounts.todo)}
            todoTotal={dashboardTodoItems.length}
            trackedItems={dashboardProgressItems.slice(0, dataCardDisplayCounts.progress)}
            progressTotal={dashboardProgressItems.length}
            revenueDetails={revenueDetails.slice(0, dataCardDisplayCounts.revenue)}
            revenueTotal={revenueDetails.length}
            onEdit={handleStatEdit}
            onMore={handleStatMore}
          />
        </div>
      );
    }

    if (card.id === 'documents') {
      return (
        <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="space-y-2">
            {[
              { title: '关于明确公司领导分工工作和工作接替顺序的通知', time: '2026-05-20 09:25:07' },
              { title: '关于发布浦东-伊宁、浦东-喀什新开航线评估结果的通知', time: '2026-05-20 09:20:05' },
              { title: '关于做好2026年上半年工作总结和下半年工作计划的通知', time: '2026-05-19 13:10:09' },
              { title: '关于发布《上海吉祥航空股份有限公司安全警示教育长效机制（试行）》的通知', time: '2026-05-19 10:12:34' },
            ].slice(0, documentsDisplayCount).map(doc => <DocumentItem key={doc.title} title={doc.title} time={doc.time} />)}
          </div>
        </div>
      );
    }

    if (card.id === 'calendar') {
      return (
        <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="grid grid-cols-7 gap-1 text-center mb-6">
            {['日', '一', '二', '三', '四', '五', '六'].map(day => (
              <div key={day} className="text-xs font-semibold text-gray-400 py-2">{day}</div>
            ))}
            {[17, 18, 19, 20, 21, 22, 23].map(date => (
              <div key={date} className="flex justify-center py-1.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm transition-all duration-200 ${
                    date === 20
                      ? 'bg-gradient-to-br from-pink-700 to-pink-900 text-white font-bold shadow-lg shadow-pink-700/20'
                      : date === 21
                        ? 'text-gray-800 font-medium'
                        : 'text-gray-400'
                  }`}
                >
                  {date}
                </span>
              </div>
            ))}
          </div>

          <div>
            <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="text-pink-700">5月20日</span>
              <span className="text-gray-400">行程</span>
            </h4>
            <div className="space-y-2">
              <CalendarEvent time="全天" title="全天值班" color="bg-gray-100" textColor="text-gray-700" />
              <CalendarEvent time="10:00-11:00" title="项目周会" color="bg-pink-100" textColor="text-pink-900" />
              <CalendarEvent time="13:00-13:30" title="日程" color="bg-blue-100" textColor="text-blue-900" />
              <CalendarEvent time="14:00-15:30" title="工会活动" color="bg-green-100" textColor="text-green-900" />
            </div>
          </div>
        </div>
      );
    }

    if (card.id === 'duty') {
      return (
        <div className="group relative rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg">
          <div className="mb-3 flex items-center gap-2">
            <button
              onClick={() => setDutyDayOffset(prev => (prev === -1 ? -1 : ((prev as number) - 1) as keyof typeof dutySchedule))}
              className="rounded-lg border border-gray-100 p-2 text-gray-500 hover:bg-gray-50"
              title="昨天"
            >
              <ChevronRight size={15} className="rotate-180" />
            </button>
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={dutyKeyword}
                onChange={(event) => setDutyKeyword(event.target.value)}
                placeholder="搜索岗位或值班人"
                className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-pink-200 focus:bg-white"
              />
            </div>
            <button
              onClick={() => setDutyDayOffset(prev => (prev === 1 ? 1 : ((prev as number) + 1) as keyof typeof dutySchedule))}
              className="rounded-lg border border-gray-100 p-2 text-gray-500 hover:bg-gray-50"
              title="明天"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {displayedDutyItems.map(item => (
              <div key={item.post} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-2.5">
                <span className="min-w-0 truncate text-sm font-medium text-gray-700">{item.post}</span>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-pink-700 shadow-sm">{item.user}</span>
              </div>
            ))}
            {displayedDutyItems.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-sm text-gray-400">暂无匹配岗位</div>
            )}
          </div>
        </div>
      );
    }

    if (card.id === 'systems') {
      return (
        <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-shadow duration-300" data-requirement-id="custom-20261229-002">
          <div className="grid grid-cols-4 gap-2">
            {displayedSystems.map(sys => (
              <button
                key={sys.id}
                onClick={() => { handleClickTracked(sys.id); handleSystemClick(sys); }}
                className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-transparent px-2 py-2.5 transition-all duration-300 hover:border-gray-100 hover:bg-gray-50"
              >
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${sys.bgColor || 'bg-blue-500'} text-white shadow-sm transition-shadow group-hover:shadow-md`}>
                  {sys.icon}
                </div>
                <span className="w-full truncate text-center text-[12px] font-medium leading-4 text-gray-700">{sys.name}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (card.id === 'officeApps') {
      return (
        <div className="group relative rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg" data-requirement-id="custom-20261229-001">
          <div className="grid grid-cols-3 gap-2">
            {pinnedFeatures.map(feature => (
              <button
                key={feature.id}
                onClick={() => { handleClickTracked(feature.id); handleFeatureClick(feature); }}
                className="group/app flex min-w-0 flex-col items-center gap-2 rounded-xl border border-transparent px-2 py-2.5 transition-all duration-300 hover:border-gray-100 hover:bg-gray-50"
              >
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${feature.tone}`}>
                  {feature.icon}
                </div>
                <span className="w-full truncate text-center text-[12px] font-medium leading-4 text-gray-700">{feature.name}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (card.id === 'courses') {
      return (
        <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="space-y-3">
            {[
              { title: '上海吉祥航空股份有限公司IT质量指标评估标准V6.0', time: '5节课 · 10积分', color: 'blue' },
              { title: '民航华东地区2026年行业管理工作报告的通知', time: '1节课 · 10积分', color: 'purple' },
              { title: '王金董事长在公司2026年工作会议上的重要讲话', time: '1节课 · 10积分', color: 'pink' },
            ].slice(0, coursesDisplayCount).map(course => <CourseItem key={course.title} title={course.title} time={course.time} color={course.color} />)}
          </div>
        </div>
      );
    }

    return null;
  };
  return (
    <div className="bg-gradient-to-br from-gray-50 via-pink-50/50 to-white min-h-screen">
      {jumpTip && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900/90 px-5 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur">
          将跳转至：{jumpTip}
        </div>
      )}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-pink-700 px-5 py-2.5 text-sm font-medium text-white shadow-xl">
          {toastMessage}
        </div>
      )}
      {/* 页面头部 */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-pink-700 to-pink-900 rounded-2xl flex items-center justify-center shadow-lg shadow-pink-700/20">
                <Layout size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">我的工作台</h1>
                <p className="text-sm text-gray-500">2026年5月21日 · 周四</p>
              </div>
            </div>
            <button 
              onClick={() => setShowSettings(true)}
              className="group relative flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 rounded-xl hover:border-pink-200 hover:bg-pink-50/50 transition-all duration-300 shadow-sm hover:shadow-md"
            >
              <Edit3 size={18} className="text-gray-500 group-hover:text-pink-700 transition-colors" />
              <span className="text-sm font-medium text-gray-600 group-hover:text-pink-800">编辑布局</span>
            </button>
          </div>
        </div>
      </div>

      {/* 主内容区域 */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {personalView === 'dashboard' && (
          <div className="grid grid-flow-row-dense grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
            {visibleCards.map(card => (
              <PortalCardShell key={cardKey(card)} card={card} actions={portalCardActions(card.id)}>
                {renderPortalCard(card)}
              </PortalCardShell>
            ))}
          </div>
        )}
        {personalView === 'dataCardDetail' && (
          <DataCardDetailView
            stat={activeStat}
            tone={activeTone}
            approvals={approvalProcesses}
            revenueDetails={revenueDetails}
            onBack={backToDashboard}
          />
        )}
        {personalView === 'todo' && (
          <MyTodoView
            actions={myTodoActions}
            otherTodos={displayedTodoItems}
            onBack={backToDashboard}
            onCreateItem={() => openWorkItemCreate('todo')}
            onOpenItem={(itemId, context) => openWorkItemDetail(itemId, context)}
            onSubmitReport={(itemId, taskId) => openWorkItemReport(itemId, 'todo', taskId)}
            onAssignTask={(itemId) => openWorkItemTask(itemId, undefined, 'todo')}
            onEvaluate={(itemId) => openWorkItemComment(itemId, 'todo')}
            onCompleteTask={handleCompleteWorkItemTask}
            onOpenExternal={showJumpTip}
          />
        )}
        {personalView === 'workItemBoard' && (
          <WorkItemBoardView
            items={myTrackedWorkItems}
            onBack={backToDashboard}
            onCreateItem={() => openWorkItemCreate('workItemBoard')}
            onOpenItem={(itemId) => openWorkItemDetail(itemId, { returnView: 'workItemBoard' })}
            onOpenTaskDetail={(itemId, taskId) => openWorkItemTaskDetail(itemId, taskId, 'workItemBoard')}
            onSubmitReport={(itemId, taskId) => openWorkItemReport(itemId, 'workItemBoard', taskId)}
            onAssignTask={(itemId) => openWorkItemTask(itemId, undefined, 'workItemBoard')}
            onCreateSubtask={(itemId, taskId) => openWorkItemTask(itemId, taskId, 'workItemBoard')}
            onComment={(itemId) => openWorkItemComment(itemId, 'workItemBoard')}
            onCompleteTask={handleCompleteWorkItemTask}
            onWeeklyReport={(contextId) => navigate(buildAdvisorUrl({
              mode: 'report',
              source: 'work-item',
              contextId,
              reportType: '事项汇报',
              initialPrompt: '结合当前事项、任务和历史汇报生成本期工作汇报',
              returnTo: '/pc_client/enterprise',
            }))}
          />
        )}
        {personalView === 'itemCreate' && (
          <WorkItemCreateView
            draft={workItemCreateDraft}
            currentSourceOptions={currentCreateSourceOptions}
            selectedSource={selectedCreateSource}
            onBack={() => setPersonalView(workItemCreateReturnView)}
            onDraftChange={setWorkItemCreateDraft}
            onSourceKindChange={handleWorkItemCreateSourceKindChange}
            onApplySource={applyWorkItemCreateSource}
            onSubmit={handleCreateWorkItem}
          />
        )}
        {personalView === 'itemDetail' && selectedWorkItem && (
          <MyItemDetailView
            item={selectedWorkItem}
            onBack={() => setPersonalView(detailContext.returnView)}
            focusTaskId={detailContext.focusTaskId}
            focusActionId={detailContext.focusActionId}
            onSubmitReport={() => openWorkItemReport(selectedWorkItem.id, 'itemDetail')}
            onAssignTask={() => openWorkItemTask(selectedWorkItem.id, undefined, 'itemDetail')}
            onComment={() => openWorkItemComment(selectedWorkItem.id, 'itemDetail')}
            onCreateSubtask={(taskId) => openWorkItemTask(selectedWorkItem.id, taskId, 'itemDetail')}
            onCompleteTask={(taskId) => handleCompleteWorkItemTask(selectedWorkItem.id, taskId)}
          />
        )}
        {personalView === 'taskDetail' && selectedWorkItem && selectedWorkItemTask && (
          <WorkItemTaskDetailView
            item={selectedWorkItem}
            task={selectedWorkItemTask}
            onBack={() => setPersonalView(workItemFlowReturnView)}
            onPersonClick={showJumpTip}
            onOpenTask={(taskId) => openWorkItemTaskDetail(selectedWorkItem.id, taskId, workItemFlowReturnView)}
            onSubmitReport={(taskId) => openWorkItemReport(selectedWorkItem.id, 'taskDetail', taskId)}
            onCreateSubtask={(taskId) => openWorkItemTask(selectedWorkItem.id, taskId, 'taskDetail')}
            onCompleteTask={(taskId) => handleCompleteWorkItemTask(selectedWorkItem.id, taskId)}
          />
        )}
        {personalView === 'taskCreate' && selectedWorkItem && (
          <WorkItemTaskCreateView
            item={selectedWorkItem}
            parentTaskId={workItemTaskParentId}
            draft={workItemTaskDraft}
            onBack={() => setPersonalView(workItemFlowReturnView)}
            onDraftChange={setWorkItemTaskDraft}
            onSubmit={handleCreateWorkItemTask}
          />
        )}
        {personalView === 'reportSubmit' && selectedWorkItem && (
          <WorkItemReportSubmitView
            item={selectedWorkItem}
            taskId={workItemReportTaskId}
            draft={workItemReportDraft}
            onBack={() => setPersonalView(workItemFlowReturnView)}
            onDraftChange={setWorkItemReportDraft}
            onWeeklyReport={() => navigate(buildAdvisorUrl({
              mode: 'report',
              source: workItemReportTaskId ? 'task' : 'work-item',
              contextId: workItemReportTaskId || selectedWorkItem.id,
              reportType: '事项汇报',
              initialPrompt: '根据当前事项和任务执行记录生成汇报草稿',
              returnTo: '/pc_client/enterprise',
            }))}
            onSubmit={handleSubmitWorkItemReport}
          />
        )}
        {personalView === 'evaluationSubmit' && selectedWorkItem && (
          <WorkItemEvaluationSubmitView
            item={selectedWorkItem}
            value={workItemCommentDraft}
            onBack={() => setPersonalView(workItemFlowReturnView)}
            onChange={setWorkItemCommentDraft}
            onSubmit={handleCreateWorkItemComment}
          />
        )}
      </div>
      {/* 常用系统配置 */}
      {activeDialog === 'commonSystems' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">常用系统</h2>
                <p className="mt-1 text-sm text-gray-500">选择固定在工作门户里的业务系统入口</p>
              </div>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="border-b border-gray-100 px-6 py-4">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={systemPickerKeyword}
                  onChange={(event) => setSystemPickerKeyword(event.target.value)}
                  placeholder="搜索系统名称、描述"
                  className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
                />
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {['全部', ...systemPickerCategories].map(category => {
                  const count = category === '全部' ? systems.length : systems.filter(system => system.category === category).length;
                  const active = activeSystemPickerCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => scrollToPickerSection(systemPickerContentRef, category, category === '全部' ? '' : `system-picker-${category}`, setActiveSystemPickerCategory)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'bg-pink-700 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {category}
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white text-gray-500'}`}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div ref={systemPickerContentRef} className="min-h-0 flex-1 overflow-y-auto bg-gray-50/70 px-6 py-5" data-requirement-id="custom-20261106-001">
              {systemPickerSections.length > 0 ? (
                <div className="space-y-6">
                  {systemPickerSections.map(section => (
                    <section key={section.category} id={`system-picker-${section.category}`} className="scroll-mt-4">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="h-4 w-1 rounded-full bg-pink-600" />
                        <h3 className="text-sm font-bold text-gray-900">{section.category}</h3>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-500">{section.items.length} 个</span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {section.items.map(system => {
                          const selected = selectedSystems.includes(system.id);
                          return (
                            <button
                              key={system.id}
                              onClick={() => toggleSystem(system.id)}
                              className={`flex min-h-[86px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all ${
                                selected ? 'border-pink-200 bg-pink-50/70 shadow-sm' : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-white'
                              }`}
                            >
                              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${system.bgColor ?? 'bg-blue-500'}`}>
                                {system.icon}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-gray-900">{system.name}</span>
                                <span className="mt-1 block truncate text-xs text-gray-500">{system.description || '业务系统入口'}</span>
                              </span>
                              <CheckCircle2 size={18} className={selected ? 'text-pink-700' : 'text-gray-200'} />
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white text-center">
                  <Search size={28} className="text-gray-300" />
                  <p className="mt-3 text-sm font-semibold text-gray-700">暂无匹配系统</p>
                  <p className="mt-1 text-xs text-gray-400">换个关键词试试</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <span className="text-xs text-gray-500">已固定 {selectedSystems.length} 个</span>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">
                完成
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 常用功能配置 */}
      {activeDialog === 'commonFeatures' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">常用功能</h2>
                <p className="mt-1 text-sm text-gray-500">选择固定在工作门户里的功能入口</p>
              </div>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="border-b border-gray-100 px-6 py-4">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={featurePickerKeyword}
                  onChange={(event) => setFeaturePickerKeyword(event.target.value)}
                  placeholder="搜索功能名称"
                  className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-gray-400 focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
                />
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {['全部', ...allFeaturePickerCategories].map(category => {
                  const count = category === '全部' ? allCommonFeatures.length : allCommonFeatures.filter(feature => feature.category === category).length;
                  const active = activeFeaturePickerCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => scrollToPickerSection(featurePickerContentRef, category, category === '全部' ? '' : `feature-picker-${category}`, setActiveFeaturePickerCategory)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'bg-pink-700 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {category}
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white text-gray-500'}`}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div ref={featurePickerContentRef} className="min-h-0 flex-1 overflow-y-auto bg-gray-50/70 px-6 py-5">
              {featurePickerSections.length > 0 ? (
                <div className="space-y-6">
                  {featurePickerSections.map(section => (
                    <section key={section.category} id={`feature-picker-${section.category}`} className="scroll-mt-4">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="h-4 w-1 rounded-full bg-pink-600" />
                        <h3 className="text-sm font-bold text-gray-900">{section.category}</h3>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-500">{section.items.length} 个</span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {section.items.map(feature => {
                          const selected = pinnedFeatureIds.includes(feature.id);
                          return (
                            <button
                              key={feature.id}
                              onClick={() => toggleFeature(feature.id)}
                              className={`flex min-h-[78px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all ${
                                selected ? 'border-pink-200 bg-pink-50/70 shadow-sm' : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-white'
                              }`}
                            >
                              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${feature.tone}`}>
                                {feature.icon}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-gray-900">{feature.name}</span>
                                <span className="mt-1 block truncate text-xs text-gray-500">{feature.category}</span>
                              </span>
                              <CheckCircle2 size={18} className={selected ? 'text-pink-700' : 'text-gray-200'} />
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white text-center">
                  <Search size={28} className="text-gray-300" />
                  <p className="mt-3 text-sm font-semibold text-gray-700">暂无匹配功能</p>
                  <p className="mt-1 text-xs text-gray-400">换个关键词试试</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <span className="text-xs text-gray-500">已固定 {pinnedFeatureIds.length} 个</span>
              <div className="flex items-center gap-3">
                <button onClick={() => openRequestDialog('featureRequest')} className="text-sm font-medium text-pink-700 hover:text-pink-900">
                  没有我想要的功能入口
                </button>
                <button onClick={() => setActiveDialog(null)} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">
                  完成
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 数据卡片展示配置 */}
      {activeDialog === 'dataCardConfig' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">编辑{dashboardStats.find(item => item.key === configuringStatKey)?.title}</h2>
                <p className="mt-1 text-sm text-gray-500">设置下方对应列表最多展示的数据数量</p>
              </div>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <label className="text-sm font-medium text-gray-700">最多展示</label>
              <select
                value={dataCardDisplayCounts[configuringStatKey]}
                onChange={(event) => setDataCardDisplayCounts(current => ({ ...current, [configuringStatKey]: Number(event.target.value) }))}
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition-colors focus:border-pink-400"
              >
                {[1, 2, 3, 4, 5].map(count => (
                  <option key={count} value={count}>{count} 条</option>
                ))}
              </select>
              <p className="mt-3 text-xs text-gray-500">配置只影响个人门户中的预览列表，点击“更多”仍可查看全部数据。</p>
            </div>
            <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => setActiveDialog(null)} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 未读文档/临期课程 展示数量 */}
      {countEditTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">编辑{countEditTarget === 'documents' ? '未读文档' : '临期课程'}</h2>
                <p className="mt-1 text-sm text-gray-500">设置卡片最多展示的数据数量</p>
              </div>
              <button onClick={() => setCountEditTarget(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800"><X size={20} /></button>
            </div>
            <div className="p-6">
              <label className="text-sm font-medium text-gray-700">最多展示</label>
              <select
                value={countEditTarget === 'documents' ? documentsDisplayCount : coursesDisplayCount}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (countEditTarget === 'documents') setDocumentsDisplayCount(value);
                  else setCoursesDisplayCount(value);
                }}
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
              >
                {[1, 2, 3, 4, 5, 6].map(count => <option key={count} value={count}>{count} 条</option>)}
              </select>
              <p className="mt-3 text-xs text-gray-500">配置只影响卡片预览数量，点击"更多"可查看全部。</p>
            </div>
            <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => setCountEditTarget(null)} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 待办来源配置 */}
      {activeDialog === 'todoSources' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">编辑待办来源</h2>
                <p className="mt-1 text-sm text-gray-500">选择进入“待办事项”列表的数据来源</p>
              </div>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3 p-6">
              {todoSources.map(source => (
                <button
                  key={source.id}
                  onClick={() => setTodoSources(prev => prev.map(item => item.id === source.id ? { ...item, enabled: !item.enabled } : item))}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                    source.enabled ? 'border-amber-200 bg-amber-50/60' : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-amber-700 shadow-sm">
                      <ListTodo size={17} />
                    </span>
                    <span className="font-semibold text-gray-800">{source.name}</span>
                  </span>
                  <CheckCircle2 size={17} className={source.enabled ? 'text-amber-700' : 'text-gray-200'} />
                </button>
              ))}
            </div>
            <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => setActiveDialog(null)} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 新增待办任务 */}
      {activeDialog === 'newTodo' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">新增任务</h2>
                <p className="mt-1 text-sm text-gray-500">手动新增事项可录入子任务及进度，并模拟指派给协作人</p>
              </div>
              <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="text-sm font-medium text-gray-700">工作标题</span>
                <input
                  value={newTodoDraft.title}
                  onChange={(event) => setNewTodoDraft(prev => ({ ...prev, title: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">负责人</span>
                <input
                  value={newTodoDraft.owner}
                  onChange={(event) => setNewTodoDraft(prev => ({ ...prev, owner: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">当前进度</span>
                <input
                  value={newTodoDraft.progress}
                  onChange={(event) => setNewTodoDraft(prev => ({ ...prev, progress: event.target.value.replace(/[^\d]/g, '').slice(0, 3) }))}
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                />
              </label>
              <div className="sm:col-span-2 rounded-xl border border-gray-100 bg-gray-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-800">子任务</span>
                  <span className="text-xs text-gray-500">通过任务功能指派，协作人完成后更新进展</span>
                </div>
                {newTodoDraft.subtasks.map((task, index) => (
                  <div key={index} className="mb-2 grid gap-2 sm:grid-cols-[1fr_120px_88px]">
                    <input
                      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-pink-400"
                      value={task.name}
                      onChange={(event) => setNewTodoDraft(prev => ({
                        ...prev,
                        subtasks: prev.subtasks.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item),
                      }))}
                    />
                    <input
                      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-pink-400"
                      value={task.owner}
                      onChange={(event) => setNewTodoDraft(prev => ({
                        ...prev,
                        subtasks: prev.subtasks.map((item, itemIndex) => itemIndex === index ? { ...item, owner: event.target.value } : item),
                      }))}
                    />
                    <input
                      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-pink-400"
                      value={task.progress}
                      onChange={(event) => setNewTodoDraft(prev => ({
                        ...prev,
                        subtasks: prev.subtasks.map((item, itemIndex) => itemIndex === index ? { ...item, progress: event.target.value.replace(/[^\d]/g, '').slice(0, 3) } : item),
                      }))}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => setActiveDialog(null)} className="rounded-lg border border-gray-200 bg-white px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                取消
              </button>
              <button onClick={addManualTodo} className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800">
                添加
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 设置面板 */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 py-6 backdrop-blur-[1px]">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">编辑布局</h2>
                <p className="mt-1 text-sm text-gray-500">按分类选择个人门户展示的卡片，内容区支持锚点滚动</p>
              </div>
              <button onClick={() => setShowSettings(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>

            <div className="border-b border-gray-100 px-6 pb-3 pt-4">
              <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                {[
                  { key: 'data' as const, label: '数据卡片', count: dataLayoutOptions.length, color: 'from-pink-700 to-pink-500' },
                  { key: 'app' as const, label: '应用卡片', count: appLayoutOptions.length, color: 'from-amber-500 to-orange-400' },
                ].map(item => (
                  <button
                    key={item.key}
                    onClick={() => scrollToLayoutSection(item.key)}
                    className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                      layoutCategory === item.key
                        ? `bg-gradient-to-r ${item.color} text-white shadow-lg shadow-pink-900/10`
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${layoutCategory === item.key ? 'bg-white/80' : 'bg-gray-400'}`} />
                    <span>{item.label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-xs ${layoutCategory === item.key ? 'bg-white/20' : 'bg-white text-gray-500'}`}>{item.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div ref={layoutContentRef} onScroll={handleLayoutContentScroll} className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              <section id="layout-section-data" className="mb-8 scroll-mt-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-700 to-pink-500 text-white shadow-lg shadow-pink-900/10">
                    <TrendingUp size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-gray-900">数据卡片</h3>
                    <p className="text-sm text-gray-500">已勾选的卡片可拖动排序，点击卡片切换勾选</p>
                  </div>
                  <button
                    onClick={() => { setAddingCategory('data'); setPendingAdds([]); }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-pink-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-pink-800"
                  >
                    <Plus size={15} />添加
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {orderedDataLayout.filter(item => item.checked).map(item => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDraggingLayout({ list: 'data', id: item.id })}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => handleLayoutDrop('data', item.id)}
                      className={`group flex cursor-grab items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:cursor-grabbing ${
                        draggingLayout?.id === item.id ? 'opacity-40' : ''
                      } ${item.checked ? 'border-pink-200 bg-pink-50/70 shadow-sm' : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'}`}
                    >
                      <GripVertical size={16} className="shrink-0 text-gray-300 group-hover:text-gray-400" />
                      <button onClick={item.onToggle} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          item.checked ? 'bg-pink-700 text-white' : 'bg-gray-100 text-gray-400 group-hover:text-gray-500'
                        }`}>
                          {item.checked ? <CheckCircle2 size={18} /> : <Layout size={18} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-gray-900">{item.name}</span>
                          <span className="mt-1 block truncate text-xs text-gray-500">{item.description}</span>
                        </span>
                      </button>
                      <span className={`h-5 w-5 shrink-0 rounded-full border ${item.checked ? 'border-pink-700 bg-pink-700' : 'border-gray-200 bg-white'}`} />
                    </div>
                  ))}
                </div>
              </section>

              <section id="layout-section-app" className="scroll-mt-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-400 text-white shadow-lg shadow-amber-900/10">
                    <ClipboardList size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-gray-900">应用卡片</h3>
                    <p className="text-sm text-gray-500">已勾选的卡片可拖动排序，点击卡片切换勾选</p>
                  </div>
                  <button
                    onClick={() => { setAddingCategory('app'); setPendingAdds([]); }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-600"
                  >
                    <Plus size={15} />添加
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {orderedAppLayout.filter(item => item.checked).map(item => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDraggingLayout({ list: 'app', id: item.id })}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => handleLayoutDrop('app', item.id)}
                      className={`group flex cursor-grab items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:cursor-grabbing ${
                        draggingLayout?.id === item.id ? 'opacity-40' : ''
                      } ${item.checked ? 'border-amber-200 bg-amber-50/70 shadow-sm' : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'}`}
                    >
                      <GripVertical size={16} className="shrink-0 text-gray-300 group-hover:text-gray-400" />
                      <button onClick={item.onToggle} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          item.checked ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-400 group-hover:text-gray-500'
                        }`}>
                          {item.checked ? <CheckCircle2 size={18} /> : <Layout size={18} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-gray-900">{item.name}</span>
                          <span className="mt-1 block truncate text-xs text-gray-500">{item.description}</span>
                        </span>
                      </button>
                      <span className={`h-5 w-5 shrink-0 rounded-full border ${item.checked ? 'border-amber-500 bg-amber-500' : 'border-gray-200 bg-white'}`} />
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => setActiveDialog('cardRequests')} className="text-sm font-medium text-theme-600 hover:text-theme-700">
                没有我的想要的卡片
              </button>
              <button onClick={() => setShowSettings(false)} className="rounded-lg bg-theme-600 px-6 py-2 text-sm font-semibold text-white hover:bg-theme-700">
                完成
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 添加官方卡片面板 */}
      {addingCategory && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">添加{addingCategory === 'data' ? '数据卡片' : '应用卡片'}</h3>
                <p className="mt-1 text-sm text-gray-500">以下为未被选择的官方卡片，勾选后确认加入</p>
              </div>
              <button onClick={() => setAddingCategory(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(addingCategory === 'data' ? orderedDataLayout : orderedAppLayout).filter(item => !item.checked).map(item => {
                  const pending = pendingAdds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => setPendingAdds(prev => pending ? prev.filter(id => id !== item.id) : [...prev, item.id])}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${
                        pending ? 'border-pink-300 bg-pink-50' : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${pending ? 'bg-pink-700 text-white' : 'bg-gray-100 text-gray-400'}`}>
                        {pending ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900">{item.name}</span>
                        <span className="mt-0.5 block truncate text-xs text-gray-500">{item.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 text-center text-xs text-gray-400">仅展示当前分类下未被选择的官方卡片</p>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={() => { setAddingCategory(null); setPendingAdds([]); }} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">取消</button>
              <button
                onClick={() => {
                  if (pendingAdds.length > 0) {
                    pendingAdds.forEach(id => {
                      const item = (addingCategory === 'data' ? orderedDataLayout : orderedAppLayout).find(entry => entry.id === id);
                      item?.onToggle();
                    });
                  }
                  setAddingCategory(null);
                  setPendingAdds([]);
                }}
                disabled={pendingAdds.length === 0}
                className="rounded-lg bg-pink-700 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-800 disabled:cursor-not-allowed disabled:opacity-50"
              >确认添加（{pendingAdds.length}）</button>
            </div>
          </div>
        </div>
      )}

      {(activeDialog === 'cardRequest' || activeDialog === 'featureRequest') && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 px-4 py-6"
          onClick={event => { if (event.target === event.currentTarget) requestCloseDialog(); }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{activeDialog === 'cardRequest' ? '申请卡片' : '申请功能入口'}</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {activeDialog === 'cardRequest'
                    ? '提交后由管理员审批，通过后直接展示在个人门户'
                    : '提交后由管理员审批，通过后加入「常用功能」可选功能列表'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {activeDialog === 'featureRequest' && (
                  <button
                    onClick={() => setFeatureRequestsOpen(true)}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
                  >
                    <ClipboardList size={15} />
                    我的申请
                  </button>
                )}
                <button onClick={requestCloseDialog} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {activeDialog === 'cardRequest' ? (
                <>
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium text-gray-700">卡片标题<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.title}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, title: event.target.value }))}
                      placeholder="请输入卡片标题"
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium text-gray-700">卡片描述<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.description}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, description: event.target.value }))}
                      placeholder="用于后台列表与卡片辅助说明"
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <div className="text-sm font-medium text-gray-700">卡片图标<span className="text-red-500"> *</span><span className="ml-1 text-xs font-normal text-gray-400">（PNG / JPEG / WebP，≤512KB）</span></div>
                    {requestDraft.iconUrl ? (
                      <div className="relative mt-2 inline-block">
                        <img src={requestDraft.iconUrl} alt="卡片图标" className="h-16 w-16 rounded-xl border border-gray-200 object-cover" />
                        <button
                          type="button"
                          onClick={() => setRequestDraft(prev => ({ ...prev, iconUrl: '' }))}
                          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500"
                        ><X size={12} /></button>
                      </div>
                    ) : (
                      <label className="mt-2 flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50 hover:border-pink-300 hover:bg-pink-50/40">
                        <Plus size={16} className="text-gray-400" />
                        <span className="mt-0.5 text-[10px] text-gray-500">上传图片</span>
                        <input
                          type="file"
                          accept={CARD_ICON_ACCEPT_ATTR}
                          className="hidden"
                          onChange={async event => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            const result = await readCardIconAsDataUrl(file);
                            if (result.error) showToast(result.error);
                            else setRequestDraft(prev => ({ ...prev, iconUrl: result.dataUrl ?? '' }));
                            event.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <label>
                    <span className="text-sm font-medium text-gray-700">主地址<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.entryUrl}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, entryUrl: event.target.value }))}
                      placeholder="站内 /... 或 http(s)://..."
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-gray-700">详情地址（"更多"）<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.detailUrl}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, detailUrl: event.target.value }))}
                      placeholder="站内 /... 或 http(s)://..."
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium text-gray-700">名称<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.title}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, title: event.target.value }))}
                      placeholder="请输入名称"
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-medium text-gray-700">所属模块<span className="text-red-500"> *</span></span>
                    <select
                      value={requestDraft.module}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, module: event.target.value }))}
                      className="mt-2 w-full cursor-pointer appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-pink-400"
                    >
                      {FEATURE_ENTRY_MODULES.map(module => (
                        <option key={module} value={module}>{module}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="text-sm font-medium text-gray-700">地址<span className="text-red-500"> *</span></span>
                    <input
                      value={requestDraft.address}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, address: event.target.value }))}
                      placeholder="站内 /... 或 http(s)://..."
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <div className="text-sm font-medium text-gray-700">
                      图标
                      <span className="ml-1 text-xs font-normal text-gray-400">（PNG / JPEG / WebP，≤512KB，建议尺寸 40px*40px）</span>
                    </div>
                    {requestDraft.iconUrl ? (
                      <div className="relative mt-2 inline-block">
                        <img src={requestDraft.iconUrl} alt="入口图标" className="h-16 w-16 rounded-xl border border-gray-200 object-cover" />
                        <button
                          type="button"
                          onClick={() => setRequestDraft(prev => ({ ...prev, iconUrl: '' }))}
                          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 hover:border-red-400 hover:text-red-500"
                        ><X size={12} /></button>
                      </div>
                    ) : (
                      <label className="mt-2 flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50 hover:border-pink-300 hover:bg-pink-50/40">
                        <Plus size={16} className="text-gray-400" />
                        <span className="mt-0.5 text-[10px] text-gray-500">点击上传</span>
                        <input
                          type="file"
                          accept={CARD_ICON_ACCEPT_ATTR}
                          className="hidden"
                          onChange={async event => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            const result = await readCardIconAsDataUrl(file);
                            if (result.error) showToast(result.error);
                            else setRequestDraft(prev => ({ ...prev, iconUrl: result.dataUrl ?? '' }));
                            event.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium text-gray-700">描述<span className="text-red-500"> *</span></span>
                    <textarea
                      value={requestDraft.description}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, description: event.target.value }))}
                      placeholder="请输入描述"
                      className="mt-2 min-h-24 w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium text-gray-700">排序<span className="text-red-500"> *</span></span>
                    <input
                      type="number"
                      min={0}
                      value={requestDraft.sort}
                      onChange={(event) => setRequestDraft(prev => ({ ...prev, sort: event.target.value }))}
                      placeholder="请输入排序"
                      className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                    />
                  </label>
                </>
              )}
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button onClick={requestCloseDialog} className="rounded-lg border border-gray-200 bg-white px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                取消
              </button>
              <button onClick={submitRequest} className="rounded-lg bg-theme-600 px-5 py-2 text-sm font-semibold text-white hover:bg-theme-700">
                提交申请
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 功能入口-我的申请（叠在申请功能入口弹框上层，承载申请记录/撤回/重新提交） */}
      {activeDialog === 'featureRequest' && featureRequestsOpen && (
        <div
          data-requirement-id="client-feature-entry-request"
          className="fixed inset-0 z-[75] flex items-center justify-center p-0 sm:p-4"
        >
          <div className="absolute inset-0 bg-black/35" onClick={() => setFeatureRequestsOpen(false)} />
          <div className="relative flex max-h-[85vh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:mx-4 sm:h-auto sm:max-w-lg sm:rounded-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 sm:h-10 sm:w-10">
                  <ClipboardList size={20} className="text-gray-600" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 sm:text-lg">我的申请</h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {myFeatureRequests.length === 0
                      ? '还没有提交过功能入口申请'
                      : `共 ${myFeatureRequests.length} 条记录 · 待审批 ${myFeatureRequests.filter(item => item.approvalStatus === 'pending').length} 条`}
                  </p>
                </div>
              </div>
              <button onClick={() => setFeatureRequestsOpen(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6">
              {myFeatureRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-gray-700">暂无申请记录</p>
                  <p className="mt-1 text-xs text-gray-500">通过「没有我想要的功能入口」提交申请后，可在这里查看审批进度。</p>
                </div>
              ) : myFeatureRequests.map(record => (
                <div key={record.id} className="rounded-xl border border-gray-100 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">{record.name}</p>
                      <p className="mt-1 text-xs text-gray-400">
                        {record.module} · 提交时间：{record.submittedAt}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-gray-400" title={record.address}>地址：{record.address}</p>
                    </div>
                    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${featureRequestStatusBadge[record.approvalStatus]}`}>
                      {FEATURE_ENTRY_STATUS_LABEL[record.approvalStatus]}
                    </span>
                  </div>
                  {record.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-gray-500">{record.description}</p>
                  )}
                  {record.approvalStatus === 'rejected' && record.rejectReason && (
                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs leading-5 text-red-600">驳回原因：{record.rejectReason}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="truncate text-xs text-gray-400">
                      {record.approver
                        ? `审批人：${record.approver}${record.approvedAt ? ` · ${record.approvedAt}` : ''}`
                        : '等待管理员审批'}
                    </span>
                    {record.approvalStatus === 'pending' && (
                      <button onClick={() => setWithdrawFeatureRequestId(record.id)} className="shrink-0 text-xs font-medium text-red-600 hover:underline">撤回</button>
                    )}
                    {record.approvalStatus === 'rejected' && (
                      <button onClick={() => openResubmitFeatureRequest(record)} className="shrink-0 text-xs font-medium text-theme-600 hover:text-theme-700">重新提交</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
              <span className="text-xs text-gray-500">审批通过的功能入口会进入「常用功能」可选功能列表</span>
              <button onClick={() => setFeatureRequestsOpen(false)} className="rounded-lg bg-theme-600 px-5 py-2 text-sm font-semibold text-white hover:bg-theme-700">
                返回
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 撤回功能入口申请确认（高风险二次确认，§3.3） */}
      {withdrawFeatureRequestId && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">撤回该功能入口申请？</h3>
            <p className="mt-2 text-sm leading-6 text-gray-500">撤回后该条申请记录将被删除，如仍需要请重新提交申请。</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setWithdrawFeatureRequestId(null)} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
              <button onClick={confirmWithdrawFeatureRequest} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">确认撤回</button>
            </div>
          </div>
        </div>
      )}

      {/* 我的卡片申请（Modal：记录通常少于 10 条，需同时承载「申请卡片」入口与状态/原因） */}
      {activeDialog === 'cardRequests' && (
        <div
          data-requirement-id="client-card-request"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 px-4 py-6"
          onClick={event => { if (event.target === event.currentTarget) setActiveDialog(null); }}
        >
          <div className="flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-gray-900">卡片申请</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {myCardRequests.length === 0
                    ? '还没有提交过卡片申请'
                    : `共 ${myCardRequests.length} 条记录 · 待审批 ${myCardRequests.filter(item => item.approvalStatus === 'pending').length} 条`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => openRequestDialog('cardRequest')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-theme-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-theme-700"
                >
                  <Plus size={15} />申请卡片
                </button>
                <button onClick={() => setActiveDialog(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800" title="关闭">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4">
              {myCardRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-gray-700">暂无申请记录</p>
                  <p className="mt-1 text-xs text-gray-500">点击右上角「申请卡片」提交你需要的卡片，审批通过后直接展示在个人门户，可在「编辑布局」中隐藏或调整位置。</p>
                </div>
              ) : myCardRequests.map(request => {
                const state = getMyRequestState(request);
                const meta = MY_REQUEST_STATE_META[state];
                return (
                  <div key={request.id} className="rounded-xl border border-gray-100 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 truncate text-sm font-semibold text-gray-900">{request.title}</p>
                      <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${meta.className}`}>{meta.label}</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-400">提交时间：{request.submittedAt || '—'}</p>
                    <p className="mt-2 text-xs text-gray-500">{request.description || '—'}</p>
                    {state === 'disabled' && (
                      <p className="mt-1 text-xs text-gray-400">
                        管理员已停用{request.statusChangedAt ? ` · ${request.statusChangedAt}` : ''}
                      </p>
                    )}
                    {state === 'rejected' && request.rejectReason && (
                      <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs leading-5 text-red-600">驳回原因：{request.rejectReason}</p>
                    )}
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="truncate text-xs text-gray-400">
                        {request.approver
                          ? `审批人：${request.approver}${request.approvedAt ? ` · ${request.approvedAt}` : ''}`
                          : '等待管理员审批'}
                      </span>
                      {state === 'pending' && (
                        <button onClick={() => setWithdrawRequestId(request.id)} className="shrink-0 text-xs font-medium text-red-600 hover:underline">撤回</button>
                      )}
                      {state === 'rejected' && (
                        <button onClick={() => setResubmitRequestId(request.id)} className="shrink-0 text-xs font-medium text-theme-600 hover:text-theme-700">重新提交</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 放弃填写确认（脏数据保护，§3.2） */}
      {discardRequestConfirm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">放弃已填写的内容？</h3>
            <p className="mt-2 text-sm leading-6 text-gray-500">关闭后当前填写的申请信息将不会保存。</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setDiscardRequestConfirm(false)} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">继续编辑</button>
              <button
                onClick={() => { setDiscardRequestConfirm(false); setRequestDraft(emptyRequestDraft()); setResubmitFeatureTargetId(null); setActiveDialog(null); }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >放弃填写</button>
            </div>
          </div>
        </div>
      )}

      {/* 撤回申请确认（高风险二次确认，§3.3） */}
      {withdrawRequestId && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">撤回该卡片申请？</h3>
            <p className="mt-2 text-sm leading-6 text-gray-500">撤回后该条申请记录将被删除，如仍需该卡片请重新提交申请。</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setWithdrawRequestId(null)} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
              <button onClick={confirmWithdrawRequest} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">确认撤回</button>
            </div>
          </div>
        </div>
      )}

      {/* 重新提交确认 */}
      {resubmitRequestId && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">重新提交该申请？</h3>
            <p className="mt-2 text-sm leading-6 text-gray-500">将清除原驳回原因并重新进入「待审批」，管理员需要重新审核。</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setResubmitRequestId(null)} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">取消</button>
              <button onClick={confirmResubmitRequest} className="rounded-lg bg-theme-600 px-4 py-2 text-sm font-semibold text-white hover:bg-theme-700">确认重新提交</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
      `}</style>
    </div>
  );
}

function PersonalViewHeader({ title, subtitle, onBack, action }: {
  title: string;
  subtitle: string;
  onBack: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-sm hover:border-pink-200 hover:text-pink-700" title="返回">
          <ChevronRight size={18} className="rotate-180" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-gray-950">{title}</h2>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function MyTodoView({ actions, otherTodos, onBack, onCreateItem, onOpenItem, onSubmitReport, onAssignTask, onEvaluate, onCompleteTask, onOpenExternal }: {
  actions: MyTodoAction[];
  otherTodos: TodoItem[];
  onBack: () => void;
  onCreateItem: () => void;
  onOpenItem: (itemId: string, context?: DetailContext) => void;
  onSubmitReport: (itemId: string, taskId?: string) => void;
  onAssignTask: (itemId: string) => void;
  onEvaluate: (itemId: string) => void;
  onCompleteTask: (itemId: string, taskId: string) => void;
  onOpenExternal: (destination: string) => void;
}) {
  const queue: TodoQueueEntry[] = [
    ...actions.map(action => ({
      id: action.id,
      title: action.title,
      source: action.source,
      due: action.due,
      status: action.status,
      actionLabel: action.actionLabel,
      group: action.status.includes('延期') ? '延期优先' : action.due.includes('今天') ? '今日到期' : action.kind === 'report' ? '待填报' : action.kind === 'evaluation' ? '待评价' : '待处理',
      relation: action.itemTitle,
      kind: action.kind,
      progress: action.progress,
      itemId: action.itemId,
      taskId: action.taskId,
    } as TodoQueueEntry)),
    ...otherTodos.map(item => ({
      id: item.id,
      title: item.title,
      source: item.source,
      due: item.due,
      status: item.status,
      actionLabel: item.status.includes('待确认') ? '去确认' : '去处理',
      group: item.status.includes('待确认') ? '待确认' : '其它来源',
      relation: item.source,
      kind: 'external' as const,
      progress: item.progress,
    })),
  ].sort((a, b) => {
    const order = ['延期优先', '今日到期', '待填报', '待评价', '待确认', '待处理', '其它来源'];
    return order.indexOf(a.group) - order.indexOf(b.group);
  });
  const [selectedTodoId, setSelectedTodoId] = useState(queue[0]?.id ?? '');
  const selected = queue.find(item => item.id === selectedTodoId) || queue[0];
  const stats = [
    { label: '今日到期', value: queue.filter(item => item.due.includes('今天')).length, tone: 'text-amber-700 bg-amber-50' },
    { label: '延期', value: queue.filter(item => item.status.includes('延期')).length, tone: 'text-red-700 bg-red-50' },
    { label: '待填报', value: queue.filter(item => item.kind === 'report').length, tone: 'text-pink-700 bg-pink-50' },
    { label: '其它来源', value: queue.filter(item => item.kind === 'external').length, tone: 'text-gray-700 bg-gray-100' },
  ];

  return (
    <section>
      <PersonalViewHeader
        title="我的待办"
        subtitle="收件箱式处理台，先判断轻重缓急，再在右侧完成处理。"
        onBack={onBack}
        action={
          <button onClick={onCreateItem} className="inline-flex items-center gap-2 rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">
            <Plus size={16} />
            新建事项
          </button>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <div key={stat.label} className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-xs text-gray-500">{stat.label}</p>
            <p className={`mt-2 inline-flex rounded-lg px-2.5 py-1 text-lg font-bold ${stat.tone}`}>{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="grid grid-cols-[96px_minmax(0,1fr)_92px_90px_86px] gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3 text-xs font-semibold text-gray-500">
            <span>动作</span>
            <span>待办事项</span>
            <span>来源</span>
            <span>截止</span>
            <span>状态</span>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {queue.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">当前没有需要处理的待办。</div>
            ) : queue.map(item => {
              const selectedRow = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedTodoId(item.id)}
                  className={`grid w-full grid-cols-[96px_minmax(0,1fr)_92px_90px_86px] items-center gap-3 border-b border-gray-50 px-4 py-3 text-left transition last:border-b-0 ${
                    selectedRow ? 'bg-pink-50/70 ring-1 ring-inset ring-pink-100' : 'hover:bg-gray-50'
                  }`}
                >
                  <span className={`rounded-lg px-2 py-1 text-center text-xs font-semibold ${item.group === '延期优先' ? 'bg-red-50 text-red-700' : item.kind === 'report' ? 'bg-pink-50 text-pink-700' : 'bg-amber-50 text-amber-700'}`}>{item.actionLabel}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-gray-900">{item.title}</span>
                    <span className="mt-1 block truncate text-xs text-gray-400">{item.relation}</span>
                  </span>
                  <span className="truncate text-sm text-gray-600">{item.source}</span>
                  <span className="truncate text-sm text-gray-600">{item.due}</span>
                  <span className="truncate text-xs font-medium text-gray-500">{item.status}</span>
                </button>
              );
            })}
          </div>
        </div>
        <aside className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          {selected ? (
            <div>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-pink-700">{selected.group}</p>
                  <h3 className="mt-1 text-lg font-bold text-gray-950">{selected.title}</h3>
                  <p className="mt-1 text-sm text-gray-500">{selected.source} · {selected.due}</p>
                </div>
                <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">{selected.status}</span>
              </div>
              <div className="space-y-3 rounded-xl bg-gray-50 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500">关联</span>
                  <span className="text-right font-medium text-gray-800">{selected.relation}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500">处理动作</span>
                  <span className="font-medium text-gray-800">{selected.actionLabel}</span>
                </div>
                {typeof selected.progress === 'number' && (
                  <div>
                    <div className="mb-2 flex justify-between text-xs">
                      <span className="text-gray-500">当前进度</span>
                      <span className="font-semibold text-gray-800">{selected.progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-pink-600" style={{ width: `${selected.progress}%` }} />
                    </div>
                  </div>
                )}
              </div>
              {selected.kind === 'report' && selected.itemId && (
                <div className="mt-5 space-y-3">
                  <textarea readOnly value="请补充本阶段完成事项、下阶段计划和风险说明。" className="min-h-24 w-full resize-none rounded-xl border border-pink-100 bg-pink-50/50 px-3 py-3 text-sm text-pink-900 outline-none" />
                  <button onClick={() => onSubmitReport(selected.itemId!, selected.taskId)} className="w-full rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-800">提交事项汇报</button>
                </div>
              )}
              {selected.kind === 'task' && selected.itemId && selected.taskId && (
                <div className="mt-5 grid gap-2">
                  <button onClick={() => onSubmitReport(selected.itemId!, selected.taskId)} className="w-full rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-800">提交执行进度</button>
                  <button onClick={() => onCompleteTask(selected.itemId!, selected.taskId!)} className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">标记完成</button>
                  <button onClick={() => onOpenItem(selected.itemId!, { returnView: 'todo', focusTaskId: selected.taskId, focusActionId: selected.id })} className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-pink-200 hover:text-pink-700">查看详情</button>
                  <button onClick={() => onAssignTask(selected.itemId!)} className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-pink-200 hover:text-pink-700">指派任务</button>
                </div>
              )}
              {selected.kind === 'evaluation' && selected.itemId && (
                <div className="mt-5 grid gap-2">
                  <button onClick={() => onEvaluate(selected.itemId!)} className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">写评价</button>
                  <button onClick={() => onOpenItem(selected.itemId!, { returnView: 'todo', focusActionId: selected.id })} className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-pink-200 hover:text-pink-700">查看详情</button>
                </div>
              )}
              {selected.kind === 'external' && (
                <div className="mt-5">
                  <button onClick={() => onOpenExternal(selected.source)} className="w-full rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800">去处理</button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-gray-500">选择一条待办查看处理方式。</div>
          )}
        </aside>
      </div>
    </section>
  );
}

function parseWorkItemDeadline(deadline: string) {
  const match = deadline.match(/\d{4}-\d{2}-\d{2}/);
  if (!match) return null;
  const [year, month, day] = match[0].split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getWorkItemDeadlineTone(deadline: string) {
  const deadlineDate = parseWorkItemDeadline(deadline);
  if (!deadlineDate) return 'text-gray-950';
  const today = new Date();
  const currentDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dueDay = new Date(deadlineDate.getFullYear(), deadlineDate.getMonth(), deadlineDate.getDate());
  const daysLeft = Math.ceil((dueDay.getTime() - currentDay.getTime()) / 86400000);
  if (daysLeft <= 0) return 'text-pink-700';
  if (daysLeft <= 3) return 'text-amber-600';
  return 'text-gray-950';
}

function PersonNameButton({ name, onClick, muted = false }: { name: string; onClick: (name: string) => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onClick(name)}
      className={`rounded-md px-1.5 py-0.5 text-sm font-semibold transition hover:bg-pink-50 hover:text-pink-700 ${
        muted ? 'text-gray-700' : 'text-gray-950'
      }`}
    >
      {name}
    </button>
  );
}

function PersonProfileCard({ name, onClose }: { name: string; onClose: () => void }) {
  const departments = ['信息管理部', 'IT服务处', '项目管理办公室', '客服中心'];
  const roles = ['负责人', '项目助理', '执行成员', '协作成员'];
  const seed = Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <div className="ml-9 rounded-xl border border-pink-100 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <img src={getPersonAvatar(name)} alt={name} className="h-10 w-10 rounded-full border border-pink-100" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-gray-950">{name}</div>
            <div className="mt-1 text-xs text-gray-500">{departments[seed % departments.length]} · {roles[seed % roles.length]}</div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" title="关闭名片">
          <X size={14} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-gray-50 px-2 py-1.5">
          <div className="font-bold text-gray-950">{(seed % 5) + 2}</div>
          <div className="mt-0.5 text-gray-500">参与事项</div>
        </div>
        <div className="rounded-lg bg-gray-50 px-2 py-1.5">
          <div className="font-bold text-gray-950">{(seed % 7) + 4}</div>
          <div className="mt-0.5 text-gray-500">任务</div>
        </div>
        <div className="rounded-lg bg-gray-50 px-2 py-1.5">
          <div className="font-bold text-pink-700">{(seed % 4) + 1}</div>
          <div className="mt-0.5 text-gray-500">评价</div>
        </div>
      </div>
    </div>
  );
}

function formatReportDisplayDate(value: string) {
  const match = value.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return value;
  const [, year, month, day] = match;
  const currentYear = String(new Date().getFullYear());
  const monthDay = `${Number(month)}月${Number(day)}日`;
  return year === currentYear ? monthDay : `${year}年${monthDay}`;
}

function getWorkItemPlanDateText(item: WorkItem) {
  return formatReportDisplayDate(item.deadline);
}

function getWorkItemTaskCountText(item: WorkItem) {
  const mainTaskCount = item.tasks.filter(task => !task.parentId).length;
  const subtaskCount = item.tasks.filter(task => Boolean(task.parentId)).length;
  return `主任务 ${mainTaskCount} · 子任务 ${subtaskCount}`;
}

function getWorkItemPrimarySourceText(item: WorkItem) {
  if (item.okrLink || item.okrLinks.length > 0 || item.sourceRefs.some(source => String(source.type).includes('OKR'))) {
    return 'OKR';
  }
  if (item.sourceRefs.some(source => String(source.type).includes('任务'))) {
    return '任务';
  }
  if (item.type === '项目事项' || item.teamType.includes('项目') || item.sourceRefs.some(source => String(source.type).includes('项目'))) {
    return '项目';
  }
  return item.tasks.length > 0 ? '任务' : '项目';
}

function getActivityDateMeta(value: string) {
  const dateMatch = value.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}:\d{2}))?/);
  const weekdayLabels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  if (dateMatch) {
    const [, year, month, day, time] = dateMatch;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return {
      key: `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`,
      weekday: weekdayLabels[date.getDay()],
      day: day.padStart(2, '0'),
      time: time || '',
    };
  }

  const relativeMatch = value.match(/(今天|明天|昨天)\s*(\d{1,2}:\d{2})?/);
  if (relativeMatch) {
    const date = new Date();
    if (relativeMatch[1] === '明天') date.setDate(date.getDate() + 1);
    if (relativeMatch[1] === '昨天') date.setDate(date.getDate() - 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
      weekday: relativeMatch[1],
      day: String(date.getDate()).padStart(2, '0'),
      time: relativeMatch[2] || '',
    };
  }

  const weekMatch = value.match(/周[一二三四五六日天]/);
  return {
    key: value || '未定',
    weekday: weekMatch?.[0] || '未定',
    day: weekMatch ? '' : '--',
    time: value.replace(weekMatch?.[0] || '', '').trim(),
  };
}

function getActivitySentence(activity: WorkItemActivity) {
  return {
    action: activity.actionLabel || '更新了任务',
    subject: activity.taskLinkLabel || '',
  };
}

function WorkItemActivityTimeline({ activities, onPersonClick, onTaskClick }: {
  activities: WorkItemActivity[];
  onPersonClick: (name: string) => void;
  onTaskClick: (taskId: string) => void;
}) {
  const groups = activities.reduce<Array<{ key: string; weekday: string; day: string; items: Array<{ activity: WorkItemActivity; time: string }> }>>((result, activity) => {
    const meta = getActivityDateMeta(activity.time);
    const existing = result.find(group => group.key === meta.key);
    const entry = { activity, time: meta.time };
    if (existing) {
      existing.items.push(entry);
    } else {
      result.push({ key: meta.key, weekday: meta.weekday, day: meta.day, items: [entry] });
    }
    return result;
  }, []);

  if (groups.length === 0) {
    return <div className="rounded-2xl bg-gray-50 px-4 py-10 text-center text-sm text-gray-500">暂无协作记录</div>;
  }

  return (
    <div className="space-y-8">
      {groups.map(group => (
        <div key={group.key} className="grid grid-cols-[72px_minmax(0,1fr)] gap-4">
          <div className="pt-1">
            <p className="text-sm font-medium text-gray-500">{group.weekday}</p>
            <p className="mt-1 text-4xl font-bold leading-none text-gray-950">{group.day}</p>
          </div>
          <div className="border-t border-gray-200 pt-6">
            <div className="space-y-7">
              {group.items.map(({ activity, time }) => {
                const sentence = getActivitySentence(activity);
                return (
                  <div key={activity.id} className="grid grid-cols-[52px_40px_minmax(0,1fr)] items-start gap-4">
                    <span className="pt-1 text-sm font-medium text-gray-400">{time}</span>
                    <button type="button" onClick={() => onPersonClick(activity.actor)} className="h-9 w-9 overflow-hidden rounded-full border border-blue-100 bg-white shadow-sm" title={activity.actor}>
                      <img src={getPersonAvatar(activity.actor)} alt={activity.actor} className="h-full w-full" />
                    </button>
                    <p className="min-w-0 pt-1 text-base leading-7 text-gray-950">
                      <button type="button" onClick={() => onPersonClick(activity.actor)} className="font-semibold text-gray-950 hover:text-blue-700">
                        {activity.actor}
                      </button>
                      <span className="ml-1">{sentence.action}</span>
                      {sentence.subject && activity.targetTaskId ? (
                        <button
                          type="button"
                          onClick={() => onTaskClick(activity.targetTaskId as string)}
                          className="ml-1 font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {sentence.subject}
                        </button>
                      ) : sentence.subject ? (
                        <span className="ml-1 text-blue-600">{sentence.subject}</span>
                      ) : null}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function WorkItemTaskDetailView({ item, task, onBack, onPersonClick, onOpenTask, onSubmitReport, onCreateSubtask, onCompleteTask }: {
  item: WorkItem;
  task: WorkItemTask;
  onBack: () => void;
  onPersonClick: (name: string) => void;
  onOpenTask: (taskId: string) => void;
  onSubmitReport: (taskId: string) => void;
  onCreateSubtask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => void;
}) {
  const isSubtask = Boolean(task.parentId);
  const parentTask = task.parentId ? item.tasks.find(candidate => candidate.id === task.parentId) : undefined;
  const reports = [...task.executionReports].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const subtasks = item.tasks.filter(candidate => candidate.parentId === task.id);
  const finishedSubtasks = subtasks.filter(candidate => candidate.status === '已完成').length;

  return (
    <section>
      <PersonalViewHeader
        title="任务详情"
        subtitle="同一事项下的主任务和子任务共用这一页，查看执行人、时间、进度和汇报记录。"
        onBack={onBack}
        action={
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onSubmitReport(task.id)} className="rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">提交事项汇报</button>
            {!isSubtask && (
              <button onClick={() => onCreateSubtask(task.id)} className="rounded-xl border border-violet-100 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 shadow-sm hover:bg-violet-100">分派子任务</button>
            )}
          </div>
        }
      />
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isSubtask ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{isSubtask ? '子任务' : '主任务'}</span>
          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">{task.status}</span>
        </div>
        <h2 className="text-2xl font-bold leading-snug text-gray-950">{task.title}</h2>
      </div>

      <div className="space-y-5 text-sm">
        <div className="flex items-center gap-3">
          <Users size={20} className="text-gray-400" />
          <div className="flex flex-wrap items-center gap-2">
            <PersonNameButton name={task.assigner} onClick={onPersonClick} />
            <span className="text-gray-400">指派给</span>
            <PersonNameButton name={task.assignee} onClick={onPersonClick} muted />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <CalendarIcon size={20} className="text-gray-400" />
          <span className="font-medium text-gray-800">{task.due}</span>
        </div>
        <div className="flex items-center gap-3">
          <GitBranch size={20} className="text-gray-400" />
          {parentTask ? (
            <button type="button" onClick={() => onOpenTask(parentTask.id)} className="truncate font-semibold text-blue-700 hover:text-blue-800 hover:underline">
              {parentTask.title}
            </button>
          ) : (
            <span className="truncate font-medium text-gray-800">{item.title}</span>
          )}
        </div>
        <div className="flex gap-3">
          <MessageSquare size={20} className="mt-0.5 shrink-0 text-gray-400" />
          <p className="leading-6 text-gray-600">{item.description}</p>
        </div>
        <div className="flex gap-3">
          <ListTodo size={20} className="mt-1 shrink-0 text-gray-400" />
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="font-semibold text-gray-950">{task.progress}%</span>
              {!isSubtask && subtasks.length > 0 && <span className="text-xs text-blue-700">{finishedSubtasks}/{subtasks.length}</span>}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
              <span className="block h-full rounded-full bg-blue-600" style={{ width: `${task.progress}%` }} />
            </div>
            {!isSubtask && subtasks.length > 0 && (
              <div className="mt-3 space-y-2 border-l-2 border-blue-100 pl-3">
                {subtasks.map(subtask => (
                  <button
                    key={subtask.id}
                    type="button"
                    onClick={() => onOpenTask(subtask.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-left hover:bg-blue-50"
                  >
                    <span className="min-w-0 truncate text-sm font-medium text-gray-800">{subtask.title}</span>
                    <span className="shrink-0 text-xs text-gray-500">{subtask.progress}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => onSubmitReport(task.id)} className="rounded-xl bg-pink-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-pink-800">提交事项汇报</button>
          {task.status !== '已完成' ? (
            <button onClick={() => onCompleteTask(task.id)} className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">标记完成</button>
          ) : (
            <button className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm font-semibold text-gray-400" disabled>已完成</button>
          )}
          {!isSubtask && (
            <button onClick={() => onCreateSubtask(task.id)} className="col-span-2 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-100">分派子任务</button>
          )}
        </div>

        <div className="border-t border-gray-100 pt-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-base font-bold text-gray-950">执行汇报</h4>
          <span className="text-xs text-gray-400">{reports.length} 条</span>
        </div>
        {reports.length > 0 ? (
          <div className="space-y-3">
            {reports.map(report => (
              <div key={report.id} className="rounded-xl bg-gray-50 px-4 py-3">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <PersonNameButton name={report.reporter} onClick={onPersonClick} muted />
                  <span>{formatReportDisplayDate(report.submittedAt)}</span>
                </div>
                <p className="text-sm leading-6 text-gray-700">{report.summary}</p>
                {report.risk !== '暂无' && <p className="mt-2 text-xs font-medium text-pink-700">{report.risk}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-500">暂无汇报</div>
        )}
        </div>
      </div>
      </div>
    </section>
  );
}

function TaskLatestReportPanel({ task }: { task: WorkItemTask }) {
  const [reportIndex, setReportIndex] = useState(0);
  const reports = [...task.executionReports].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const report = reports[reportIndex];

  return (
    <div className="mt-2 rounded-lg border border-gray-100 bg-white/80 px-3 py-2">
      {report ? (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-gray-900">{report.reporter}</span>
            <span className="ml-2 text-xs text-gray-400">{formatReportDisplayDate(report.submittedAt)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setReportIndex((current) => Math.min(reports.length - 1, current + 1))}
              disabled={reports.length <= 1 || reportIndex >= reports.length - 1}
              className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              title="查看上一条汇报"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setReportIndex((current) => Math.max(0, current - 1))}
              disabled={reports.length <= 1 || reportIndex === 0}
              className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              title="查看下一条汇报"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      ) : null}
      <p className="text-xs leading-5 text-gray-600">{report?.summary || '暂无汇报'}</p>
    </div>
  );
}

function WorkItemLatestReportPanel({ item }: { item: WorkItem }) {
  const [reportIndex, setReportIndex] = useState(0);
  const reports = [...item.reports].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const report = reports[reportIndex];

  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5">
      {report ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-gray-900">{report.member}</span>
            <span className="ml-2 text-xs text-gray-500">{formatReportDisplayDate(report.submittedAt)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setReportIndex((current) => Math.min(reports.length - 1, current + 1))}
              disabled={reports.length <= 1 || reportIndex >= reports.length - 1}
              className="rounded-md p-1 text-gray-400 hover:bg-white hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
              title="查看上一条事项汇报"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setReportIndex((current) => Math.max(0, current - 1))}
              disabled={reports.length <= 1 || reportIndex === 0}
              className="rounded-md p-1 text-gray-400 hover:bg-white hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
              title="查看下一条事项汇报"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      ) : null}
      <p className="text-xs leading-5 text-gray-600">{report?.thisPeriod || '暂无汇报'}</p>
    </div>
  );
}

function TaskHoverActions({ itemId, taskId, canCreateSubtask, onSubmitReport, onCreateSubtask, onOpenTask }: {
  itemId: string;
  taskId: string;
  canCreateSubtask?: boolean;
  onSubmitReport: (itemId: string, taskId: string) => void;
  onCreateSubtask: (itemId: string, taskId: string) => void;
  onOpenTask: (taskId: string) => void;
}) {
  return (
    <div className="pointer-events-none absolute right-2 top-2 z-20 hidden items-center gap-0.5 rounded-lg bg-white/90 p-0.5 shadow-sm ring-1 ring-gray-100 backdrop-blur group-hover:flex group-focus-within:flex">
      <button
        type="button"
        onClick={() => onSubmitReport(itemId, taskId)}
        className="pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-500 hover:bg-pink-50 hover:text-pink-700"
        title="提交汇报"
        aria-label="提交汇报"
      >
        <FileText size={13} />
      </button>
      {canCreateSubtask && (
        <button
          type="button"
          onClick={() => onCreateSubtask(itemId, taskId)}
          className="pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-500 hover:bg-violet-50 hover:text-violet-700"
          title="分派子任务"
          aria-label="分派子任务"
        >
          <UserPlus size={13} />
        </button>
      )}
      <button
        type="button"
        onClick={() => onOpenTask(taskId)}
        className="group/task-action pointer-events-auto relative inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-500 hover:bg-gray-900 hover:text-white"
        title="查看详情"
        aria-label="查看详情"
      >
        <ChevronRight size={14} />
        <span className="pointer-events-none absolute -top-10 right-0 whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover/task-action:opacity-100">
          查看详情
        </span>
      </button>
    </div>
  );
}

function WorkItemBoardView({ items, onBack, onCreateItem, onOpenTaskDetail, onSubmitReport, onAssignTask, onCreateSubtask, onComment, onWeeklyReport }: {
  items: WorkItem[];
  onBack: () => void;
  onCreateItem: () => void;
  onOpenItem: (itemId: string) => void;
  onOpenTaskDetail: (itemId: string, taskId: string) => void;
  onSubmitReport: (itemId: string, taskId?: string) => void;
  onAssignTask: (itemId: string) => void;
  onCreateSubtask: (itemId: string, taskId: string) => void;
  onComment: (itemId: string) => void;
  onCompleteTask: (itemId: string, taskId: string) => void;
  onWeeklyReport: (contextId?: string) => void;
}) {
  const [filter, setFilter] = useState<ProgressFilter>('全部');
  const [sort, setSort] = useState<ProgressSort>('风险优先');
  const [teamTypeFilter, setTeamTypeFilter] = useState('全部维度');
  const [teamFilter, setTeamFilter] = useState('全部团队');
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? '');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailPanel, setDetailPanel] = useState<'detail' | 'activities'>('detail');
  const [focusedDrawerTaskId, setFocusedDrawerTaskId] = useState<string | null>(null);
  const [selectedPersonName, setSelectedPersonName] = useState<string | null>(null);
  const teamTypeOptions = ['全部维度', ...Array.from(new Set(items.map(item => item.teamType)))];
  const teamOptions = ['全部团队', ...Array.from(new Set(items
    .filter(item => teamTypeFilter === '全部维度' || item.teamType === teamTypeFilter)
    .map(item => item.teamName)))];
  const riskCount = items.filter(item => item.riskLevel !== '正常').length;
  const reportCount = items.filter(item => item.status === '待填报').length;
  const averageProgress = items.length ? Math.round(items.reduce((sum, item) => sum + item.progress, 0) / items.length) : 0;
  const filteredItems = items
    .filter(item => {
      if (teamTypeFilter !== '全部维度' && item.teamType !== teamTypeFilter) return false;
      if (teamFilter !== '全部团队' && item.teamName !== teamFilter) return false;
      if (filter === '我负责') return item.owner === MAIN_USER_NAME;
      if (filter === '我参与') return item.members.includes(MAIN_USER_NAME) && item.owner !== MAIN_USER_NAME;
      if (filter === '风险') return item.riskLevel !== '正常';
      if (filter === '待填报') return item.status === '待填报';
      if (filter === '已完成') return item.status === '已完成';
      return true;
    })
    .sort((a, b) => {
      if (sort === '截止时间') return a.deadline.localeCompare(b.deadline);
      if (sort === '进度最低') return a.progress - b.progress;
      if (sort === '最近更新') return (getWorkItemActivities(b)[0]?.order ?? 0) - (getWorkItemActivities(a)[0]?.order ?? 0);
      const riskScore = { 风险: 0, 关注: 1, 正常: 2 } as Record<WorkItem['riskLevel'], number>;
      return riskScore[a.riskLevel] - riskScore[b.riskLevel] || a.progress - b.progress;
    });
  const selected = filteredItems.find(item => item.id === selectedId) || filteredItems[0] || items[0];
  const selectedActivities = selected ? getWorkItemActivities(selected) : [];
  const hasSelectedChildTasks = (taskId: string) => selected ? selected.tasks.some(task => task.parentId === taskId) : false;
  const getSelectedParentTask = (task: WorkItemTask) => selected ? selected.tasks.find(candidate => candidate.id === task.parentId) : undefined;
  const shouldPromoteSelectedTask = (task: WorkItemTask) => {
    const parentTask = getSelectedParentTask(task);
    return Boolean(task.parentId && (parentTask?.parentId || hasSelectedChildTasks(task.id)));
  };
  const selectedParentTasks = selected ? selected.tasks.filter(task => !task.parentId || shouldPromoteSelectedTask(task)) : [];
  const selectedFinishedTaskCount = selected ? selected.tasks.filter(task => task.status === '已完成').length : 0;
  const getSelectedSubtasks = (taskId: string) => selected ? selected.tasks.filter(task => task.parentId === taskId && !shouldPromoteSelectedTask(task)) : [];
  const selectedDeadlineTone = selected ? getWorkItemDeadlineTone(selected.deadline) : 'text-gray-950';
  const selectedPlanDateText = selected ? getWorkItemPlanDateText(selected) : '';
  const selectedTaskCountText = selected ? getWorkItemTaskCountText(selected) : '';
  const selectedSourceText = selected ? getWorkItemPrimarySourceText(selected) : '';

  useEffect(() => {
    if (!detailOpen || detailPanel !== 'detail' || !focusedDrawerTaskId) return;
    window.setTimeout(() => {
      document.getElementById(`drawer-task-${focusedDrawerTaskId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  }, [detailOpen, detailPanel, focusedDrawerTaskId]);

  useEffect(() => {
    if (!detailOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [detailOpen]);

  return (
    <section>
      <PersonalViewHeader
        title="事项协同看板"
        subtitle="按团队和周期汇聚任务分派、执行进度、事项汇报、团队评价与外部数据来源。"
        onBack={onBack}
        action={
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onWeeklyReport(selected?.id)} className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-100">
              <Sparkles size={16} />
              如意参谋师
            </button>
            <button onClick={onCreateItem} className="inline-flex items-center gap-2 rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">
              <Plus size={16} />
              新建事项
            </button>
          </div>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-gray-500">看板事项</p>
          <p className="mt-2 text-2xl font-bold text-gray-950">{items.length} 项</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-gray-500">平均进度</p>
          <p className="mt-2 text-2xl font-bold text-gray-950">{averageProgress}%</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-gray-500">风险事项</p>
          <p className="mt-2 text-2xl font-bold text-red-600">{riskCount} 项</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-gray-500">待事项汇报</p>
          <p className="mt-2 text-2xl font-bold text-pink-700">{reportCount} 项</p>
        </div>
      </div>
      <div className="mb-4 grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-950">团队筛选</h3>
              <p className="mt-1 text-xs text-gray-500">先选汇报维度，再选具体团队。</p>
            </div>
            <span className="rounded-full bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700">{teamFilter}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="flex flex-wrap gap-2">
              {teamTypeOptions.map(item => (
                <button
                  key={item}
                  onClick={() => {
                    setTeamTypeFilter(item);
                    setTeamFilter('全部团队');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${teamTypeFilter === item ? 'bg-pink-700 text-white' : 'bg-gray-100 text-gray-600 hover:bg-pink-50 hover:text-pink-700'}`}
                >
                  {item}
                </button>
              ))}
            </div>
            <select
              value={teamFilter}
              onChange={(event) => setTeamFilter(event.target.value)}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-pink-300"
            >
              {teamOptions.map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-950">事项筛选</h3>
              <p className="mt-1 text-xs text-gray-500">当前筛选结果 {filteredItems.length} 项。</p>
            </div>
            <select value={sort} onChange={(event) => setSort(event.target.value as ProgressSort)} className="h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-pink-300">
              {(['风险优先', '截止时间', '进度最低', '最近更新'] as ProgressSort[]).map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['全部', '我负责', '我参与', '风险', '待填报', '已完成'] as ProgressFilter[]).map(item => (
              <button key={item} onClick={() => setFilter(item)} className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${filter === item ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-pink-50 hover:text-pink-700'}`}>
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-gray-950">事项列表</h3>
            <p className="mt-1 text-xs text-gray-500">点击事项打开右侧详情，列表与详情使用同一组事项字段。</p>
          </div>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-gray-600">{filteredItems.length} 项</span>
        </div>
        <div className="max-h-[620px] overflow-y-auto">
          <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1.2fr)_minmax(0,.9fr)_minmax(0,.9fr)_minmax(0,1.4fr)_minmax(0,.8fr)_minmax(0,1.1fr)_minmax(0,.6fr)] gap-3 border-b border-gray-100 bg-white/95 px-4 py-2 text-xs font-semibold text-gray-500 backdrop-blur lg:grid">
            <span>事项名称</span>
            <span>承接团队</span>
            <span>计划完成时间</span>
            <span>事项描述</span>
            <span>进度</span>
            <span>任务数量</span>
            <span>来源</span>
          </div>
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">当前筛选下暂无事项。</div>
          ) : filteredItems.map(item => {
            const selectedRow = selected?.id === item.id;
            const planDateText = getWorkItemPlanDateText(item);
            const taskCountText = getWorkItemTaskCountText(item);
            const sourceText = getWorkItemPrimarySourceText(item);
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedId(item.id);
                  setDetailPanel('detail');
                  setFocusedDrawerTaskId(null);
                  setDetailOpen(true);
                }}
                className={`w-full border-b border-gray-50 px-4 py-3 text-left transition last:border-b-0 ${
                  selectedRow ? 'bg-blue-50/70 ring-1 ring-inset ring-blue-100' : 'hover:bg-gray-50'
                }`}
              >
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.9fr)_minmax(0,.9fr)_minmax(0,1.4fr)_minmax(0,.8fr)_minmax(0,1.1fr)_minmax(0,.6fr)] lg:items-center">
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold text-gray-950">{item.title}</h4>
                    <p className="mt-1 text-xs text-gray-500 lg:hidden">{item.teamName} · {planDateText}</p>
                  </div>
                  <span className="hidden truncate text-sm text-gray-600 lg:block">{item.teamName}</span>
                  <span className="hidden text-sm text-gray-600 lg:block">{planDateText}</span>
                  <p className="line-clamp-2 text-sm leading-5 text-gray-600">{item.description}</p>
                  <div className="min-w-0">
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-gray-400 lg:hidden">进度</span>
                      <span className="font-bold text-blue-700">{item.progress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <span className="block h-full rounded-full bg-blue-600" style={{ width: `${item.progress}%` }} />
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-gray-700">{taskCountText}</span>
                  <span className="truncate text-sm text-gray-600">{sourceText}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {detailOpen && selected && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-black/20">
          <button className="absolute inset-0 cursor-default" onClick={() => setDetailOpen(false)} aria-label="关闭事项详情" />
          <aside className="relative flex h-full w-full max-w-[560px] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {detailPanel !== 'detail' && (
                  <button onClick={() => setDetailPanel('detail')} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800" title="返回详情" aria-label="返回详情">
                    <ChevronRight size={18} className="rotate-180" />
                  </button>
                )}
                <h3 className="truncate text-lg font-bold text-gray-950">{detailPanel === 'activities' ? '协作记录' : '事项详情'}</h3>
              </div>
              <div className="flex items-center gap-2">
                {detailPanel === 'detail' && (
                  <>
                    <button className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100" title="关注" aria-label="关注">
                      <Star size={16} />
                    </button>
                    <button onClick={() => setDetailPanel('activities')} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" title="协作记录" aria-label="协作记录">
                      <Activity size={17} />
                    </button>
                  </>
                )}
                <button onClick={() => setDetailOpen(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800" title="关闭">
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {detailPanel === 'activities' ? (
                <div className="px-6 py-6">
                  <div className="mb-6">
                    <h2 className="text-xl font-bold text-gray-950">{selected.title}</h2>
                    <p className="mt-2 text-sm text-gray-500">记录添加任务、设置子任务、设置任务时间、完成任务等操作。</p>
                  </div>
                  <WorkItemActivityTimeline
                    activities={selectedActivities}
                    onPersonClick={setSelectedPersonName}
                    onTaskClick={(taskId) => onOpenTaskDetail(selected.id, taskId)}
                  />
                  {selectedPersonName && (
                    <div className="mt-6">
                      <PersonProfileCard name={selectedPersonName} onClose={() => setSelectedPersonName(null)} />
                    </div>
                  )}
                </div>
              ) : (
              <div className="px-6 py-5">
                <div className="mb-5">
                  <h2 className="text-2xl font-bold text-gray-950">{selected.title}</h2>
                </div>
                <div className="mb-5 grid gap-2 rounded-2xl bg-gray-50 p-3 text-sm text-gray-700 sm:grid-cols-2">
                  <div className="rounded-xl bg-white px-3 py-2 font-semibold text-gray-950">{selected.teamName}</div>
                  <div className="rounded-xl bg-white px-3 py-2">{selectedPlanDateText}</div>
                  <div className="rounded-xl bg-white px-3 py-2">
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <span className="font-semibold text-blue-700">{selected.progress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <span className="block h-full rounded-full bg-blue-600" style={{ width: `${selected.progress}%` }} />
                    </div>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-2">{selectedTaskCountText}</div>
                  <div className="rounded-xl bg-white px-3 py-2 sm:col-span-2">{selectedSourceText}</div>
                </div>

                <div className="space-y-5 text-sm">
                  <div className="flex items-center gap-4">
                    <Users size={20} className="text-gray-400" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-500">负责人</span>
                      <PersonNameButton name={selected.owner} onClick={setSelectedPersonName} />
                      <span className="text-xs text-gray-500">助理</span>
                      <PersonNameButton name={selected.assistant} onClick={setSelectedPersonName} />
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <UserPlus size={20} className="text-gray-400" />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-500">项目团队成员</span>
                      {selected.members.map(member => (
                        <PersonNameButton key={member} name={member} onClick={setSelectedPersonName} muted />
                      ))}
                    </div>
                  </div>
                  {selectedPersonName && (
                    <PersonProfileCard name={selectedPersonName} onClose={() => setSelectedPersonName(null)} />
                  )}
                  <div className="flex items-center gap-4">
                    <CalendarIcon size={20} className="text-gray-400" />
                    <div className={`font-semibold ${selectedDeadlineTone}`}>计划完成时间 {selectedPlanDateText}</div>
                  </div>
                  <div className="flex gap-4">
                    <MessageSquare size={20} className="mt-0.5 shrink-0 text-gray-400" />
                    <p className="leading-6 text-gray-600">{selected.description}</p>
                  </div>
                  <div className="flex gap-4">
                    <ListTodo size={20} className="mt-1 shrink-0 text-blue-600" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2 shadow-sm">
                        <div>
                          <p className="font-semibold text-gray-950">主任务与子任务</p>
                          <p className="mt-1 text-xs text-gray-500">主任务按事项推进阶段组织，子任务缩进展示归属。</p>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <span className="font-semibold text-gray-900">{selectedFinishedTaskCount}/{selected.tasks.length}</span>
                          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-100">
                            <span className="block h-full rounded-full bg-blue-600" style={{ width: `${selected.tasks.length ? (selectedFinishedTaskCount / selected.tasks.length) * 100 : 0}%` }} />
                          </span>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {selectedParentTasks.map(task => {
                          const subtasks = getSelectedSubtasks(task.id);
                          const finishedSubtasks = subtasks.filter(subtask => subtask.status === '已完成').length;
                          const taskIsSubtask = Boolean(task.parentId);
                          return (
                            <div id={`drawer-task-${task.id}`} key={task.id} className={`group relative rounded-xl border px-3 py-3 transition ${focusedDrawerTaskId === task.id ? 'border-blue-300 bg-blue-50 shadow-sm ring-2 ring-blue-100' : 'border-gray-100 bg-gray-50 hover:bg-gray-100/70'}`}>
                              <TaskHoverActions
                                itemId={selected.id}
                                taskId={task.id}
                                canCreateSubtask={!taskIsSubtask}
                                onSubmitReport={onSubmitReport}
                                onCreateSubtask={onCreateSubtask}
                                onOpenTask={(taskId) => onOpenTaskDetail(selected.id, taskId)}
                              />
                              <div className="flex items-start gap-2">
                                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${task.status === '已完成' ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 bg-white'}`}>
                                  {task.status === '已完成' && <CheckCircle2 size={13} />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="truncate font-semibold text-gray-950">{task.title}</p>
                                    {subtasks.length > 0 && <span className="text-xs text-blue-700">{finishedSubtasks}/{subtasks.length}</span>}
                                  </div>
                                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                                    <span>{task.assignee}</span>
                                    <span>{task.due}</span>
                                    <span>{task.status}</span>
                                  </div>
                                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                                    <span className="block h-full rounded-full bg-blue-600" style={{ width: `${task.progress}%` }} />
                                  </div>
                                  {task.status !== '已完成' && <TaskLatestReportPanel task={task} />}
                                  {subtasks.length > 0 && (
                                    <div className="mt-3 space-y-2 border-l-2 border-gray-200 pl-3">
                                      {subtasks.map(subtask => (
                                        <div id={`drawer-task-${subtask.id}`} key={subtask.id} className={`group relative rounded-xl border px-3 py-3 transition ${focusedDrawerTaskId === subtask.id ? 'border-blue-300 bg-blue-50 shadow-sm ring-2 ring-blue-100' : 'border-gray-100 bg-gray-50 hover:bg-gray-100/70'}`}>
                                          <TaskHoverActions
                                            itemId={selected.id}
                                            taskId={subtask.id}
                                            onSubmitReport={onSubmitReport}
                                            onCreateSubtask={onCreateSubtask}
                                            onOpenTask={(taskId) => onOpenTaskDetail(selected.id, taskId)}
                                          />
                                          <div className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-start gap-2">
                                              <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border ${subtask.status === '已完成' ? 'border-blue-600 bg-blue-600' : 'border-gray-300 bg-white'}`} />
                                              <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-gray-800">{subtask.title}</p>
                                                <p className="mt-1 text-xs text-gray-500">{subtask.assignee} · {subtask.due}</p>
                                              </div>
                                            </div>
                                            <span className="shrink-0 text-xs font-semibold text-violet-700">{subtask.progress}%</span>
                                          </div>
                                          {subtask.status !== '已完成' && <TaskLatestReportPanel task={subtask} />}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button onClick={() => onAssignTask(selected.id)} className="mt-3 text-sm font-medium text-gray-500 hover:text-pink-700">+ 分派任务</button>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <FileText size={20} className="mt-0.5 shrink-0 text-gray-300" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-semibold text-gray-700">最新汇报</p>
                        <button onClick={() => onSubmitReport(selected.id)} className="text-xs font-semibold text-pink-700 hover:text-pink-800">提交汇报</button>
                      </div>
                      <WorkItemLatestReportPanel item={selected} />
                    </div>
                  </div>
                </div>

              </div>
              )}
            </div>
            {detailPanel === 'detail' && (
            <div className="border-t border-gray-100 bg-white px-6 py-4">
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2">
                <input className="min-w-0 flex-1 text-sm outline-none" placeholder="输入评价" />
                <button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" title="文字样式"><span className="text-sm font-semibold">Aa</span></button>
                <button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" title="表情"><Smile size={18} /></button>
                <button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" title="提及"><AtSign size={18} /></button>
                <button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" title="图片"><ImageIcon size={18} /></button>
                <button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" title="附件"><Paperclip size={18} /></button>
                <button onClick={() => onComment(selected.id)} className="rounded-md p-1.5 text-pink-700 hover:bg-pink-50" title="发送"><Send size={18} /></button>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm text-gray-600">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">助</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-900 text-xs font-bold text-white">{selected.members.length}</span>
                <span>{selected.members.length} 名成员</span>
                <button className="ml-1 rounded-lg p-1 text-gray-500 hover:bg-gray-100" title="添加成员"><Plus size={18} /></button>
              </div>
            </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

function WorkItemCreateView({ draft, currentSourceOptions, selectedSource, onBack, onDraftChange, onSourceKindChange, onApplySource, onSubmit }: {
  draft: WorkItemCreateDraft;
  currentSourceOptions: WorkItemCreateSourceOption[];
  selectedSource?: WorkItemCreateSourceOption;
  onBack: () => void;
  onDraftChange: React.Dispatch<React.SetStateAction<WorkItemCreateDraft>>;
  onSourceKindChange: (sourceKind: WorkItemCreateSourceKind) => void;
  onApplySource: (source?: WorkItemCreateSourceOption) => void;
  onSubmit: () => void;
}) {
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const sourceKind = workItemCreateSourceKinds.find(source => source.id === draft.sourceKind);
  const sourceText = draft.sourceKind === 'manual'
    ? '手动任务创建'
    : selectedSource?.label || '选择来源';
  const matchedTasks = selectedSource && draft.matchTasks ? selectedSource.taskTemplates : [];
  const members = draft.membersText.split(/[、,，\s]+/).map(member => member.trim()).filter(Boolean);

  return (
    <section>
      <PersonalViewHeader
        title="新建事项"
        subtitle="在事项协同看板内创建事项，字段与事项详情保持一致。"
        onBack={onBack}
        action={
          <button onClick={onSubmit} className="inline-flex items-center gap-2 rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">
            <Save size={16} />
            创建事项
          </button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <p className="text-sm font-semibold text-gray-900">事项来源</p>
              <p className="mt-1 text-sm text-gray-500">来源只决定是否带入事项名称和任务，创建字段保持一致。</p>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {workItemCreateSourceKinds.map(source => {
                const active = draft.sourceKind === source.id;
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => onSourceKindChange(source.id)}
                    className={`rounded-xl border px-4 py-3 text-left transition ${
                      active ? 'border-pink-200 bg-pink-50 shadow-sm' : 'border-gray-100 bg-gray-50 hover:border-pink-100 hover:bg-pink-50/70'
                    }`}
                  >
                    <span className={`mb-3 inline-flex h-5 w-5 items-center justify-center rounded-full border ${active ? 'border-pink-700 bg-pink-700' : 'border-gray-300 bg-white'}`}>
                      {active && <CheckCircle2 size={13} className="text-white" />}
                    </span>
                    <span className="block text-sm font-semibold text-gray-950">{source.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-gray-500">{source.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-gray-100 bg-gray-50 p-4 md:grid-cols-[minmax(0,1fr)_160px]">
              {draft.sourceKind === 'manual' ? (
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500">来源</p>
                  <p className="mt-1 text-sm font-semibold text-gray-950">{sourceText}</p>
                  <p className="mt-1 text-xs text-gray-500">手动创建事项后，可继续在详情中分派主任务与子任务。</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSourcePickerOpen(true)}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white bg-white px-4 py-3 text-left shadow-sm hover:border-pink-100 hover:text-pink-700"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-gray-500">选择来源</span>
                    <span className="mt-1 block truncate text-sm font-semibold text-gray-950">{sourceText}</span>
                    {selectedSource && <span className="mt-1 block line-clamp-2 text-xs leading-5 text-gray-500">{selectedSource.description}</span>}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-gray-400" />
                </button>
              )}
              <label className={`flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold ${selectedSource ? 'text-gray-800' : 'text-gray-400'}`}>
                <input
                  type="checkbox"
                  checked={draft.matchTasks}
                  disabled={!selectedSource}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, matchTasks: event.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 text-pink-700 focus:ring-pink-500 disabled:opacity-40"
                />
                匹配任务
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <p className="text-sm font-semibold text-gray-900">事项字段</p>
              <p className="mt-1 text-sm text-gray-500">这些字段会在事项详情和事项列表中以同一套口径展示。</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="md:col-span-2">
                <span className="text-sm font-medium text-gray-700">事项名称</span>
                <input
                  value={draft.title}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, title: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="请输入事项名称"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">承接维度</span>
                <select
                  value={draft.teamType}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, teamType: event.target.value as WorkItem['teamType'] }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm outline-none focus:border-pink-400"
                >
                  {(['部门', '处室', '项目组', '项目团队'] as WorkItem['teamType'][]).map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">承接团队名称</span>
                <input
                  value={draft.teamName}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, teamName: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="如 IT服务处"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">负责人</span>
                <input
                  value={draft.owner}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, owner: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">助理</span>
                <input
                  value={draft.assistant}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, assistant: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">计划完成时间</span>
                <input
                  value={draft.deadline}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, deadline: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="2026-08-15"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">汇报周期</span>
                <input
                  value={draft.reportCycle}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, reportCycle: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="如 本周 / 2026年第32周"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">事项类型</span>
                <select
                  value={draft.type}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, type: event.target.value as WorkItemType }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm outline-none focus:border-pink-400"
                >
                  {(['领导交办', '专项推进', '跨部门协同', '项目事项'] as WorkItemType[]).map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">项目团队成员</span>
                <input
                  value={draft.membersText}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, membersText: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="多个成员用顿号或逗号分隔"
                />
              </label>
              <label className="md:col-span-2">
                <span className="text-sm font-medium text-gray-700">事项说明</span>
                <textarea
                  value={draft.description}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, description: event.target.value }))}
                  className="mt-2 min-h-28 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                  placeholder="补充背景、目标、协作要求和验收口径"
                />
              </label>
            </div>
          </div>

          {matchedTasks.length > 0 && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-blue-900">匹配任务</p>
                  <p className="mt-1 text-sm text-blue-700">创建后将作为主任务进入事项详情。</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-blue-700">{matchedTasks.length} 项</span>
              </div>
              <div className="space-y-2">
                {matchedTasks.map(task => (
                  <div key={task.title} className="grid gap-2 rounded-xl bg-white px-4 py-3 text-sm md:grid-cols-[minmax(0,1fr)_120px_120px]">
                    <span className="truncate font-semibold text-gray-950">{task.title}</span>
                    <span className="text-gray-500">{task.owner}</span>
                    <span className="text-gray-500">{task.due}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-pink-700">创建预览</p>
            <h3 className="mt-2 text-lg font-bold text-gray-950">{draft.title || '未命名事项'}</h3>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Users size={18} className="text-gray-400" />
                <span className="font-medium text-gray-800">{draft.owner || MAIN_USER_NAME} · {draft.assistant || MAIN_USER_NAME}</span>
              </div>
              <div className="flex items-center gap-3">
                <CalendarIcon size={18} className="text-gray-400" />
                <span className="font-medium text-gray-800">{draft.deadline || '待确认'}</span>
              </div>
              <div className="flex items-center gap-3">
                <FolderKanban size={18} className="text-gray-400" />
                <span className="font-medium text-gray-800">{draft.teamType} · {draft.teamName || '待填写'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Link2 size={18} className="text-gray-400" />
                <span className="font-medium text-gray-800">{sourceKind?.label || '手动任务创建'}</span>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-gray-50 px-4 py-3 text-sm leading-6 text-gray-600">
              {draft.description || '事项说明会同步展示在事项详情中。'}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-950">团队成员</h3>
              <span className="text-xs text-gray-400">{Array.from(new Set([draft.owner, draft.assistant, ...members].filter(Boolean))).length} 人</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([draft.owner, draft.assistant, ...members].filter(Boolean))).map(member => (
                <span key={member} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">{member}</span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-950">来源规则</h3>
            <div className="mt-3 space-y-2 text-sm text-gray-600">
              <p>手动创建：不带入外部数据。</p>
              <p>OKR / 项目同步：先选来源，再决定是否匹配任务。</p>
              <p>匹配任务只生成主任务，后续子任务在详情中继续分派。</p>
            </div>
          </div>
        </aside>
      </div>

      {sourcePickerOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 px-4 py-6">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-gray-950">选择来源</h3>
                <p className="mt-1 text-sm text-gray-500">当前来源类型：{sourceKind?.label}</p>
              </div>
              <button type="button" onClick={() => setSourcePickerOpen(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                <X size={20} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              {currentSourceOptions.length === 0 ? (
                <div className="rounded-2xl bg-gray-50 px-4 py-10 text-center text-sm text-gray-500">当前来源类型暂无可选择数据。</div>
              ) : (
                <div className="space-y-3">
                  {currentSourceOptions.map(source => {
                    const active = draft.sourceId === source.id;
                    return (
                      <button
                        key={source.id}
                        type="button"
                        onClick={() => {
                          onApplySource(source);
                          setSourcePickerOpen(false);
                        }}
                        className={`w-full rounded-xl border px-4 py-4 text-left transition ${
                          active ? 'border-pink-200 bg-pink-50 shadow-sm' : 'border-gray-100 bg-white hover:border-pink-100 hover:bg-pink-50/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-gray-950">{source.label}</p>
                            <p className="mt-1 text-xs font-medium text-gray-500">{source.teamType} · {source.teamName} · {source.deadline}</p>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-pink-700 text-white' : 'bg-gray-100 text-gray-500'}`}>{source.sourceType}</span>
                        </div>
                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-gray-600">{source.description}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {source.taskTemplates.map(task => (
                            <span key={task.title} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">{task.title}</span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function WorkItemTaskCreateView({ item, parentTaskId, draft, onBack, onDraftChange, onSubmit }: {
  item: WorkItem;
  parentTaskId?: string;
  draft: { title: string; owner: string; due: string };
  onBack: () => void;
  onDraftChange: React.Dispatch<React.SetStateAction<{ title: string; owner: string; due: string }>>;
  onSubmit: () => void;
}) {
  const parentTask = parentTaskId ? item.tasks.find(task => task.id === parentTaskId) : undefined;
  return (
    <section>
      <PersonalViewHeader
        title={parentTask ? '创建子任务' : '创建任务'}
        subtitle="由负责人或助理发起任务分派，执行人后续通过事项汇报提交进度。"
        onBack={onBack}
        action={
          <button onClick={onSubmit} className="inline-flex items-center gap-2 rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">
            <Save size={16} />
            {parentTask ? '创建子任务' : '创建任务'}
          </button>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-sm font-semibold text-gray-900">任务信息</p>
            <p className="mt-1 text-sm text-gray-500">任务会进入执行人的待办，并汇入当前事项的协作看板。</p>
          </div>
          <div className="grid gap-4">
            {parentTask && (
              <div className="rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-800">
                父任务：{parentTask.title}
              </div>
            )}
            <label>
              <span className="text-sm font-medium text-gray-700">任务名称</span>
              <input
                value={draft.title}
                onChange={(event) => onDraftChange(prev => ({ ...prev, title: event.target.value }))}
                className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                placeholder="请输入需要执行人完成的具体任务"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="text-sm font-medium text-gray-700">执行人</span>
                <input
                  value={draft.owner}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, owner: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="请输入执行人"
                />
              </label>
              <label>
                <span className="text-sm font-medium text-gray-700">截止时间</span>
                <input
                  value={draft.due}
                  onChange={(event) => onDraftChange(prev => ({ ...prev, due: event.target.value }))}
                  className="mt-2 h-11 w-full rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-pink-400"
                  placeholder="如 2026-08-12"
                />
              </label>
            </div>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-pink-700">关联事项</p>
            <h3 className="mt-1 text-lg font-bold text-gray-950">{item.title}</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">团队</p>
                <p className="mt-1 font-semibold text-gray-900">{item.teamName}</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">周期</p>
                <p className="mt-1 font-semibold text-gray-900">{item.reportCycle}</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">指派人</p>
                <p className="mt-1 font-semibold text-gray-900">{MAIN_USER_NAME}</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">现有任务</p>
                <p className="mt-1 font-semibold text-gray-900">{item.tasks.length} 项</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-950">最近任务</h3>
            <div className="mt-3 space-y-2">
              {item.tasks.slice(0, 4).map(task => (
                <div key={task.id} className="rounded-xl bg-gray-50 px-3 py-2">
                  <p className="truncate text-sm font-medium text-gray-800">{task.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{task.assigner} 指派给 {task.assignee} · {task.due}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function WorkItemReportSubmitView({ item, taskId, draft, onBack, onDraftChange, onWeeklyReport, onSubmit }: {
  item: WorkItem;
  taskId?: string;
  draft: { thisPeriod: string; nextPlan: string; risk: string; progress: number };
  onBack: () => void;
  onDraftChange: React.Dispatch<React.SetStateAction<{ thisPeriod: string; nextPlan: string; risk: string; progress: number }>>;
  onWeeklyReport: () => void;
  onSubmit: () => void;
}) {
  const relatedTask = taskId ? item.tasks.find(task => task.id === taskId) : undefined;
  return (
    <section>
      <PersonalViewHeader
        title="提交事项汇报"
        subtitle="事项填报、工作汇报、任务执行记录统一沉淀到事项汇报，支撑看板、详情和周报总结。"
        onBack={onBack}
        action={
          <div className="flex flex-wrap gap-2">
            <button onClick={onWeeklyReport} className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-100">
              <Sparkles size={16} />
              如意参谋师
            </button>
            <button onClick={onSubmit} className="inline-flex items-center gap-2 rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-pink-800">
              <Save size={16} />
              提交事项汇报
            </button>
          </div>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-sm font-semibold text-gray-900">汇报内容</p>
            <p className="mt-1 text-sm text-gray-500">执行人提交后会同步更新事项进度、关联任务执行记录和协作动态。</p>
          </div>
          <div className="grid gap-4">
            {relatedTask && (
              <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                关联任务：{relatedTask.title}，当前进度 {relatedTask.progress}%
              </div>
            )}
            <label>
              <span className="text-sm font-medium text-gray-700">本阶段完成</span>
              <textarea
                value={draft.thisPeriod}
                onChange={(event) => onDraftChange(prev => ({ ...prev, thisPeriod: event.target.value }))}
                className="mt-2 min-h-32 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                placeholder="说明本周期围绕事项完成了什么、对应哪些任务"
              />
            </label>
            <label>
              <span className="text-sm font-medium text-gray-700">下阶段计划</span>
              <textarea
                value={draft.nextPlan}
                onChange={(event) => onDraftChange(prev => ({ ...prev, nextPlan: event.target.value }))}
                className="mt-2 min-h-24 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                placeholder="说明下一步计划和需要谁配合"
              />
            </label>
            <label>
              <span className="text-sm font-medium text-gray-700">风险和需协调事项</span>
              <textarea
                value={draft.risk}
                onChange={(event) => onDraftChange(prev => ({ ...prev, risk: event.target.value }))}
                className="mt-2 min-h-20 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-pink-400"
                placeholder="没有风险可填写“暂无”"
              />
            </label>
            <label className="grid gap-2 text-sm text-gray-600">
              <span className="font-medium text-gray-700">当前进度：{draft.progress}%</span>
              <input type="range" min={0} max={100} value={draft.progress} onChange={(event) => onDraftChange(prev => ({ ...prev, progress: Number(event.target.value) }))} />
            </label>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-pink-700">汇报口径</p>
            <h3 className="mt-1 text-lg font-bold text-gray-950">{item.title}</h3>
            <div className="mt-4 space-y-2 text-sm text-gray-600">
              <p>团队：{item.teamType} · {item.teamName}</p>
              <p>周期：{item.reportCycle}</p>
              <p>负责人：{item.owner}，助理：{item.assistant}</p>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-950">已有事项汇报</h3>
            <div className="mt-3 space-y-2">
              {item.reports.slice(0, 3).map(report => (
                <div key={report.id} className="rounded-xl bg-gray-50 px-3 py-3">
                  <div className="flex justify-between gap-3 text-xs text-gray-500">
                    <span>{report.source}</span>
                    <span>{report.submittedAt}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-gray-700">{report.thisPeriod}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-950">可汇聚来源</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {['事项填报', '工作汇报', '任务执行记录', '团队评价', '未来OKR', '会议纪要'].map(source => (
                <span key={source} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">{source}</span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function WorkItemEvaluationSubmitView({ item, value, onBack, onChange, onSubmit }: {
  item: WorkItem;
  value: string;
  onBack: () => void;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <section>
      <PersonalViewHeader
        title="写评价"
        subtitle="团队成员围绕事项推进质量、协作效果和风险感知写评价，统一进入事项汇报口径。"
        onBack={onBack}
        action={
          <button onClick={onSubmit} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">
            <Save size={16} />
            提交评价
          </button>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-sm font-semibold text-gray-900">评价内容</p>
            <p className="mt-1 text-sm text-gray-500">评价会进入事项详情和协作动态，用于团队复盘和周报素材汇聚。</p>
          </div>
          <textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="min-h-56 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-400"
            placeholder="请评价当前事项推进效果、协作情况、风险提醒或改进建议"
          />
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-blue-700">评价对象</p>
            <h3 className="mt-1 text-lg font-bold text-gray-950">{item.title}</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">团队</p>
                <p className="mt-1 font-semibold text-gray-900">{item.teamName}</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">周期</p>
                <p className="mt-1 font-semibold text-gray-900">{item.reportCycle}</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">进度</p>
                <p className="mt-1 font-semibold text-gray-900">{item.progress}%</p>
              </div>
              <div className="rounded-xl bg-gray-50 px-3 py-3">
                <p className="text-xs text-gray-400">风险</p>
                <p className="mt-1 font-semibold text-gray-900">{item.riskLevel}</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-950">已有团队评价</h3>
            <div className="mt-3 space-y-2">
              {item.comments.length === 0 ? (
                <div className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">暂无评价</div>
              ) : item.comments.slice(0, 4).map(comment => (
                <div key={comment.id} className="rounded-xl bg-gray-50 px-3 py-3">
                  <div className="flex justify-between gap-3 text-xs text-gray-500">
                    <span>{comment.author} · {comment.attitude}</span>
                    <span>{comment.createdAt}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-gray-700">{comment.content}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function MyItemDetailView({ item, onBack, focusTaskId, focusActionId, onSubmitReport, onAssignTask, onComment, onCreateSubtask, onCompleteTask }: {
  item: WorkItem;
  onBack: () => void;
  focusTaskId?: string;
  focusActionId?: string;
  onSubmitReport: () => void;
  onAssignTask: () => void;
  onComment: () => void;
  onCreateSubtask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => void;
}) {
  const focusedTask = item.tasks.find(task => task.id === focusTaskId);
  const crumbSource = focusActionId ? '我的待办' : '事项协同看板';
  const focusHint = focusActionId
    ? focusedTask ? `当前聚焦：${focusedTask.title}` : '当前聚焦：待处理动作'
    : '当前查看：进度与风险状态';
  const parentTasks = item.tasks.filter(task => !task.parentId);
  const getSubtasks = (taskId: string) => item.tasks.filter(task => task.parentId === taskId);
  const collaborationStats = getWorkItemCollaborationStats(item);
  const activities = getWorkItemActivities(item);
  const itemPlanDateText = getWorkItemPlanDateText(item);
  const itemTaskCountText = getWorkItemTaskCountText(item);
  const itemSourceText = getWorkItemPrimarySourceText(item);
  return (
    <section>
      <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-sm hover:border-pink-200 hover:text-pink-700" title="返回">
              <ChevronRight size={18} className="rotate-180" />
            </button>
            <div>
              <div className="text-xs font-medium text-gray-400">我的工作台 / {crumbSource} / 事项详情</div>
              <h2 className="mt-1 text-2xl font-bold text-gray-950">{item.title}</h2>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onSubmitReport} className="rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-800">提交事项汇报</button>
            <button onClick={onComment} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-blue-200 hover:text-blue-700">写评价</button>
            <button onClick={onAssignTask} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-pink-200 hover:text-pink-700">指派任务</button>
          </div>
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <span className="rounded-lg bg-blue-50 px-2.5 py-2 font-semibold text-blue-700">{item.teamName}</span>
          <span className="rounded-lg bg-gray-100 px-2.5 py-2 font-medium text-gray-700">{itemPlanDateText}</span>
          <span className="rounded-lg bg-blue-50 px-2.5 py-2 font-bold text-blue-700">{item.progress}%</span>
          <span className="rounded-lg bg-gray-100 px-2.5 py-2 font-medium text-gray-700">{itemTaskCountText}</span>
          <span className="truncate rounded-lg bg-gray-100 px-2.5 py-2 font-medium text-gray-700">{itemSourceText}</span>
        </div>
        <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${focusActionId ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800'}`}>
          {focusHint}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${getRiskTone(item.riskLevel)}`}>{item.riskLevel}</span>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">{item.status}</span>
                {item.okrLink && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{item.okrLink}</span>}
                {focusActionId && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">来自待办</span>}
              </div>
              <span className="text-xl font-bold text-pink-700">{item.progress}%</span>
            </div>
            {focusedTask && (
              <div className="mb-4 rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
                当前聚焦任务：{focusedTask.title}
              </div>
            )}
            <p className="text-sm leading-6 text-gray-600">{item.description}</p>
            <div className="mt-4">
              <WorkItemLatestReportPanel item={item} />
            </div>
            <div className="mt-5">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-gray-500">当前进度</span>
                <span className="font-semibold text-gray-900">{item.progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-pink-500" style={{ width: `${item.progress}%` }} />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-bold text-gray-950">任务清单</h3>
            <div className="space-y-3">
              {parentTasks.map(task => {
                const subtasks = getSubtasks(task.id);
                return (
                  <div key={task.id} className={`rounded-xl px-4 py-3 ${task.id === focusTaskId ? 'border border-amber-200 bg-amber-50/70' : 'bg-gray-50'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-semibold text-gray-900">{task.title}</h4>
                        <p className="mt-1 text-xs text-gray-500">{task.assigner} 指派给 {task.assignee} · {task.due}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-gray-600">{task.status}</span>
                        <button onClick={() => onCreateSubtask(task.id)} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-violet-200 hover:text-violet-700">新建子任务</button>
                        {task.status !== '已完成' && <button onClick={() => onCompleteTask(task.id)} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-emerald-200 hover:text-emerald-700">标记完成</button>}
                      </div>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-amber-500" style={{ width: `${task.progress}%` }} />
                    </div>
                    {task.status !== '已完成' && <TaskLatestReportPanel task={task} />}
                    {subtasks.length > 0 && (
                      <div className="mt-3 space-y-2 border-l-2 border-violet-100 pl-3">
                        {subtasks.map(subtask => (
                          <div key={subtask.id} className={`rounded-lg bg-white px-3 py-2 ${subtask.id === focusTaskId ? 'ring-1 ring-amber-200' : ''}`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-800">{subtask.title}</p>
                                <p className="mt-1 text-xs text-gray-500">{subtask.assigner} 指派给 {subtask.assignee} · {subtask.due}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">子任务</span>
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{subtask.status}</span>
                                {subtask.status !== '已完成' && <button onClick={() => onCompleteTask(subtask.id)} className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700 hover:border-emerald-200 hover:text-emerald-700">标记完成</button>}
                              </div>
                            </div>
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                              <div className="h-full rounded-full bg-violet-500" style={{ width: `${subtask.progress}%` }} />
                            </div>
                            {subtask.status !== '已完成' && <TaskLatestReportPanel task={subtask} />}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <aside className="space-y-5">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-bold text-gray-950">协作构成</h3>
            <div className="grid grid-cols-5 gap-2">
              {[
                { label: '任务', value: collaborationStats.tasks },
                { label: '子任务', value: collaborationStats.subtasks },
                { label: '事项汇报', value: collaborationStats.reports },
                { label: '评价', value: collaborationStats.comments },
                { label: '未完成', value: collaborationStats.unfinished },
              ].map(stat => (
                <div key={stat.label} className="rounded-xl bg-gray-50 px-2 py-2 text-center">
                  <p className="text-base font-bold text-gray-950">{stat.value}</p>
                  <p className="mt-1 text-[11px] text-gray-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-gray-950">事项汇报</h3>
              <button onClick={onSubmitReport} className="rounded-lg bg-pink-50 px-2.5 py-1.5 text-xs font-semibold text-pink-700 hover:bg-pink-100">提交事项汇报</button>
            </div>
            <div className="space-y-3">
              {item.reports.map(report => (
                <div key={report.id} className="rounded-xl bg-gray-50 px-4 py-3">
                  <div className="mb-2 flex justify-between gap-3 text-xs text-gray-500">
                    <span>{report.member}</span>
                    <span>{report.submittedAt}</span>
                  </div>
                  <span className="mb-2 inline-flex rounded-full bg-pink-50 px-2 py-0.5 text-[11px] font-semibold text-pink-700">{report.source}</span>
                  <p className="text-sm text-gray-700">{report.thisPeriod}</p>
                  <p className="mt-2 text-xs text-gray-500">下步：{report.nextPlan}</p>
                  <p className="mt-2 text-xs text-gray-500">风险：{report.risk}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-gray-950">团队评价</h3>
              <button onClick={onComment} className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">写评价</button>
            </div>
            <div className="space-y-3">
              {item.comments.length === 0 ? (
                <div className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">暂无评价</div>
              ) : item.comments.map(comment => (
                <div key={comment.id} className="rounded-xl bg-gray-50 px-4 py-3">
                  <div className="mb-2 flex justify-between gap-3 text-xs text-gray-500">
                    <span>{comment.author} · {comment.attitude}</span>
                    <span>{comment.createdAt}</span>
                  </div>
                  <p className="text-sm leading-6 text-gray-700">{comment.content}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-bold text-gray-950">动态记录</h3>
            <div className="space-y-3">
              {activities.map(activity => (
                <div key={activity.id} className="border-l-2 border-pink-100 pl-3">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${activity.tone}`}>{activity.type}</span>
                  <p className="mt-1 text-sm font-semibold text-gray-800">{activity.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{activity.actor} · {activity.time}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function PortalCardShell({ card, actions, children }: {
  card: CardConfig;
  /** 标题栏右侧功能操作组（随标题外置） */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const spanClass = card.id === 'stats' || card.id === 'documents'
    ? 'md:col-span-2 xl:col-span-8'
    : 'md:col-span-1 xl:col-span-4';
  // stats 是组合区、link 卡片自身已带标题与描述，外层不再重复渲染标题行
  const hideOuterTitle = card.id === 'stats' || card.id === 'link';

  return (
    <div data-portal-card-id={cardKey(card)} className={`${spanClass} group/card relative`}>
      {!hideOuterTitle && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800">
            {card.override?.iconUrl
              ? <img src={card.override.iconUrl} alt={card.name} className="h-8 w-8 rounded-lg object-cover shadow-sm ring-1 ring-gray-100" />
              : <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-gray-500 shadow-sm ring-1 ring-gray-100">{card.icon}</span>}
            {card.name}
          </h3>
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </div>
      )}
      {children}
    </div>
  );
}
// 统一的数据统计卡片组件
function StatsCard({ stat, active, menuId, onSelect, onEdit, onHide, onToggleMenu }: {
  stat: StatConfig;
  active: boolean;
  menuId: string | null;
  onSelect: (key: StatKey) => void;
  onEdit: (key: StatKey) => void;
  onHide: (key: StatKey) => void;
  onToggleMenu: (id: string) => void;
}) {
  const tone = statToneMap[stat.color];
  const menuIdValue = `stats-${stat.key}`;


  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(stat.key)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(stat.key);
        }
      }}
      className={`group relative min-w-0 cursor-pointer overflow-hidden rounded-2xl border-2 bg-white p-4 shadow-sm transition-all duration-300 ${
        active ? `${tone.border} shadow-lg ${tone.ring} ring-4` : 'border-gray-100 hover:border-gray-200 hover:shadow-md'
      }`}
    >
      <div className={`absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${tone.gradient} opacity-5 blur-3xl transition-opacity group-hover:opacity-10`} />
      <div className="relative z-10">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className={`text-sm font-semibold ${active ? tone.text : 'text-gray-600'}`}>{stat.title}</p>
            <p className="mt-1 text-xs text-gray-400">{stat.summary}</p>
          </div>
          <div className="relative shrink-0">
            <button
              onClick={(event) => {
                event.stopPropagation();
                onToggleMenu(menuIdValue);
              }}
              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
              title="设置"
            >
              <Settings size={15} />
            </button>
            {menuId === menuIdValue && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => onToggleMenu('')} />
                <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-xl border border-gray-100 bg-white py-2 shadow-xl">
                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      onEdit(stat.key);
                      onToggleMenu('');
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <Edit3 size={15} className="text-gray-400" />
                    <span>编辑</span>
                  </button>
                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      onHide(stat.key);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <EyeOff size={15} className="text-gray-400" />
                    <span>不再展示</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="min-w-0">
          {stat.count && <p className="truncate text-3xl font-bold text-gray-900">{stat.count}</p>}
          {stat.amount && <p className="truncate text-[clamp(1.05rem,2vw,1.65rem)] font-bold leading-tight text-gray-900">{stat.amount}</p>}
          {stat.change && (
            <p className="mt-2 flex items-center text-sm font-medium text-green-600">
              <TrendingUp size={14} className="mr-1 shrink-0" />
              <span className="truncate">{stat.change} 较上月</span>
            </p>
          )}
        </div>
      </div>
      {active && <div className={`absolute inset-x-4 bottom-0 h-1 rounded-t-full bg-gradient-to-r ${tone.gradient}`} />}
    </div>
  );
}

function StatsDetailPanel({ activeStat, tone, approvals, approvalTotal, todos, todoTotal, trackedItems, progressTotal, revenueDetails, revenueTotal, onEdit, onMore }: {
  activeStat: StatConfig;
  tone: typeof statToneMap[keyof typeof statToneMap];
  approvals: ApprovalProcess[];
  approvalTotal: number;
  todos: TodoItem[];
  todoTotal: number;
  trackedItems: TrackedItem[];
  progressTotal: number;
  revenueDetails: { name: string; value: string; change: string; owner: string }[];
  revenueTotal: number;
  onEdit: (key: StatKey) => void;
  onMore: (key: StatKey) => void;
}) {
  const renderHeaderAction = () => {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => onEdit(activeStat.key)}
          className="rounded-lg border border-white/70 bg-white p-1.5 text-gray-400 shadow-sm transition-colors hover:bg-gray-100 hover:text-gray-700"
          title="编辑展示数量"
        >
          <Settings size={16} />
        </button>
        <button
          onClick={() => onMore(activeStat.key)}
          className="rounded-lg border border-white/70 bg-white p-1.5 text-gray-400 shadow-sm transition-colors hover:bg-gray-100 hover:text-gray-700"
          title="更多"
        >
          <MoreHorizontal size={16} />
        </button>
      </div>
    );
  };


  return (
    <div className={`rounded-2xl border bg-white shadow-sm ${tone.border}`}>
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-gray-100 px-5 py-4 ${tone.bg}`}>
        <div className="flex items-center gap-3">
          <span className={`h-9 w-1.5 rounded-full bg-gradient-to-b ${tone.gradient}`} />
          <div>
            <h3 className="text-base font-bold text-gray-900">{activeStat.summary}</h3>
            <p className="text-xs text-gray-500">由上方“{activeStat.title}”卡片展开</p>
          </div>
        </div>
        {renderHeaderAction()}
      </div>

      <div className="p-5">
        {activeStat.key === 'approval' && (
          <div>
            <div className="mb-3 flex items-center justify-between text-xs text-gray-500">
              <span>当前展示 {approvals.length} 条，共 {approvalTotal} 条</span>
              <span>来源系统包含 OA、IT需求、EHR、SMS、费控等</span>
            </div>
            <div className="space-y-2.5">
              {approvals.map(item => (
                <ProcessItemFlow key={item.id} {...item} />
              ))}
            </div>
          </div>
        )}

        {activeStat.key === 'revenue' && (
          <div>
            <div className="mb-3 text-xs text-gray-500">当前展示 {revenueDetails.length} 条，共 {revenueTotal} 条</div>
            <div className="grid gap-3 sm:grid-cols-3">
              {revenueDetails.map(item => (
                <div key={item.name} className="rounded-xl border border-gray-100 bg-white p-4 text-left">
                  <p className="text-sm font-semibold text-gray-700">{item.name}</p>
                  <p className="mt-2 text-xl font-bold text-gray-900">{item.value}</p>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-gray-400">{item.owner}</span>
                    <span className="font-semibold text-green-600">{item.change}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeStat.key === 'todo' && (
          <div>
            <div className="mb-3 text-xs text-gray-500">当前展示 {todos.length} 条，共 {todoTotal} 条</div>
            <div className="space-y-3">{todos.map(item => (
              <div key={item.id} className="rounded-xl border border-gray-100 px-4 py-3 hover:bg-amber-50/30">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                    <CheckSquare size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-semibold text-gray-900">{item.title}</h4>
                    <p className="mt-1 text-xs text-gray-500">{item.source} · {item.owner} · {item.due}</p>
                  </div>
                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">{item.status}</span>
                  {typeof item.progress === 'number' && <span className="text-xs font-semibold text-amber-700">{item.progress}%</span>}
                </div>
                {item.subtasks && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {item.subtasks.map(task => (
                      <div key={task.name} className="rounded-lg bg-gray-50 px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-gray-700">{task.name}</span>
                          <span className="font-semibold text-gray-600">{task.progress}%</span>
                        </div>
                        <p className="mt-1 text-gray-400">指派：{task.owner}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}</div>
          </div>
        )}

        {activeStat.key === 'progress' && (
          <div>
            <div className="mb-3 text-xs text-gray-500">当前展示 {trackedItems.length} 条，共 {progressTotal} 条</div>
            <div className="space-y-3">{trackedItems.map(item => (
              <TrackedItemCard key={item.id} item={item} />
            ))}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function DataCardDetailView({ stat, tone, approvals, revenueDetails, onBack }: {
  stat: StatConfig;
  tone: typeof statToneMap[keyof typeof statToneMap];
  approvals: ApprovalProcess[];
  revenueDetails: { name: string; value: string; change: string; owner: string }[];
  onBack: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <header className={`flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-5 ${tone.bg}`}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white bg-white text-gray-500 shadow-sm hover:text-pink-700" title="返回个人门户"><ChevronLeft size={19} /></button>
          <div><h2 className="text-lg font-bold text-gray-900">{stat.title}</h2><p className="mt-1 text-sm text-gray-500">{stat.summary}</p></div>
        </div>
        <span className={`rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-sm ${tone.text}`}>共 {stat.key === 'approval' ? approvals.length : revenueDetails.length} 条</span>
      </header>
      <div className="p-6">
        {stat.key === 'approval' ? (
          <div className="space-y-3">{approvals.map(item => <ProcessItemFlow key={item.id} {...item} />)}</div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-100">
            <div className="grid grid-cols-[1fr_160px_140px_140px] gap-4 bg-gray-50 px-5 py-3 text-sm font-semibold text-gray-600 max-md:grid-cols-[1fr_120px]"><span>收入类型</span><span className="max-md:hidden">负责部门</span><span>金额</span><span className="max-md:hidden">环比变化</span></div>
            {revenueDetails.map(item => (
              <div key={item.name} className="grid grid-cols-[1fr_160px_140px_140px] items-center gap-4 border-t border-gray-100 px-5 py-4 text-sm max-md:grid-cols-[1fr_120px]">
                <span className="font-semibold text-gray-800">{item.name}</span><span className="text-gray-500 max-md:hidden">{item.owner}</span><span className="font-bold text-gray-900">{item.value}</span><span className="font-semibold text-green-600 max-md:hidden">{item.change}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// 其他组件保持不变

function ProcessItemFlow({ title, code, creator, time, location, sourceSystem }: ApprovalProcess) {

  return (
    <div className="group rounded-xl border border-gray-100 px-3.5 py-3 transition-all duration-300 hover:border-pink-100 hover:bg-pink-50/40">
      <div className="mb-2 flex items-start gap-2.5">
        <FileText size={15} className="mt-0.5 shrink-0 text-pink-700" />
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-sm font-semibold text-gray-800 transition-colors group-hover:text-pink-900">{title}</h4>
          <p className="mt-1 text-[11px] text-gray-400">{time}</p>
        </div>
      </div>
      <div className="ml-6 flex flex-wrap gap-1.5 text-[11px] text-gray-500">
        <span className="rounded bg-pink-50 px-2 py-0.5 text-pink-700">来源：{sourceSystem}</span>
        <span className="rounded bg-gray-100 px-2 py-0.5">编号：{code}</span>
        <span className="rounded bg-gray-100 px-2 py-0.5">创建者：{creator}</span>
        <span className="rounded bg-gray-100 px-2 py-0.5">{location}</span>
      </div>
    </div>
  );
}

function DocumentItem({ title, time }: { title: string; time: string }) {
  return (
    <div className="group flex items-center justify-between p-3 rounded-xl hover:bg-gradient-to-r hover:from-purple-50/50 hover:to-pink-50/50 transition-all duration-300 cursor-pointer">
      <div className="flex-1 min-w-0">
        <h4 className="font-medium text-gray-800 truncate group-hover:text-purple-900 transition-colors">{title}</h4>
        <p className="text-xs text-gray-500 mt-1">{time}</p>
      </div>
      <ChevronRight size={16} className="text-gray-400 group-hover:text-pink-600 transition-colors" />
    </div>
  );
}

function TrackedItemCard({ item, editable = false }: { item: TrackedItem; editable?: boolean }) {
  const isOkr = item.source === 'okr';


  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 transition-all hover:border-blue-100 hover:bg-blue-50/20">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${isOkr ? 'bg-pink-50 text-pink-700' : 'bg-blue-50 text-blue-700'}`}>
              {isOkr ? <Target size={16} /> : <CircleDot size={16} />}
            </span>
            <h4 className="min-w-0 truncate text-sm font-bold text-gray-900">{item.title}</h4>
          </div>
          <p className="mt-2 text-xs text-gray-500">{item.owner} · {item.status}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-gray-900">{item.progress}%</p>
          <p className="text-xs text-gray-400">当前进度</p>
        </div>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${isOkr ? 'bg-pink-600' : 'bg-blue-600'}`} style={{ width: `${item.progress}%` }} />
      </div>
      <div className="space-y-2">
        {item.tasks.map(task => (
          <div key={task.name} className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2">
            <CircleCheckBig size={15} className={task.progress === 100 ? 'text-green-600' : 'text-gray-300'} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-gray-700">{task.name}</p>
              <p className="mt-0.5 text-[11px] text-gray-400">{task.owner}</p>
            </div>
            <span className="text-xs font-semibold text-gray-600">{task.progress}%</span>
          </div>
        ))}
      </div>
      {editable && !isOkr && (
        <div className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
          项目进展事项来自项目任务同步，当前仅支持选择已有项目数据。
        </div>
      )}
      {editable && isOkr && (
        <div className="mt-3 rounded-lg bg-pink-50 px-3 py-2 text-xs text-pink-700">
          OKR关联事项进度与所选 OKR 保持一致。
        </div>
      )}
    </div>
  );
}

function CalendarEvent({ time, title, color, textColor }: { time: string; title: string; color: string; textColor: string }) {
  return (
    <div className={`group flex items-center gap-3 p-3 ${color} rounded-xl hover:shadow-md transition-all duration-300 cursor-pointer`}>
      <div className={`w-20 text-sm font-semibold ${textColor}`}>{time}</div>
      <div className={`flex-1 text-sm ${textColor} group-hover:opacity-80`}>{title}</div>
    </div>
  );
}

function CourseItem({ title, time, color }: { title: string; time: string; color: string }) {
  const colorMap = {
    blue: { bg: 'bg-blue-500', border: 'border-blue-100' },
    purple: { bg: 'bg-purple-500', border: 'border-purple-100' },
    pink: { bg: 'bg-pink-700', border: 'border-pink-100' },
    green: { bg: 'bg-green-500', border: 'border-green-100' },
  };
  const c = colorMap[color as keyof typeof colorMap];

  return (
    <div className={`group flex gap-3 p-4 border border-gray-100 rounded-xl hover:${c.border} hover:bg-gray-50 transition-all duration-300 cursor-pointer`}>
      <div className={`w-14 h-14 ${c.bg} rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm group-hover:shadow-md transition-shadow`}>
        <BookOpen size={20} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-gray-800 truncate leading-tight">{title}</h4>
        <p className="text-xs text-gray-500 mt-2">{time}</p>
      </div>
      <ChevronRight size={16} className="text-gray-400 group-hover:text-pink-600 flex-shrink-0 transition-colors" />
    </div>
  );
}

















