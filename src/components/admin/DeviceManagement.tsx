import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Globe2,
  Laptop,
  LogOut,
  Monitor,
  Search,
  Smartphone,
  UserRound,
  X,
} from 'lucide-react';
import ContactPicker, { type ContactSelection } from '../ContactPicker';
import AdminPagination from './AdminPagination';
import {
  DEFAULT_FILTERS,
  DEVICE_DECISION_LABEL,
  LOGIN_HIT_RULES,
  decisionCount,
  deviceTypeCount,
  latestActiveAt,
  onlineDeviceCount,
  riskDeviceCount,
  type DeviceDecision,
  type DeviceFilters,
  type DeviceType,
} from '../../data/deviceManagement';
import { usePrototypeSessionStore } from '../../store/prototypeSessionStore';

function DeviceTypeIcon({ type, size = 16 }: { type: DeviceType; size?: number }) {
  if (type === 'PC客户端') return <Monitor size={size} className="text-[#337AB7]" />;
  if (type === '移动APP') return <Smartphone size={size} className="text-pink-600" />;
  return <Globe2 size={size} className="text-emerald-600" />;
}

/** 决策值徽标：接口 Accept/Review/Reject 映射为 正常/审核/拒绝 */
function DecisionBadge({ decision }: { decision: DeviceDecision }) {
  const tone = decision === 'Review'
    ? 'bg-amber-50 text-amber-700'
    : decision === 'Reject'
      ? 'bg-red-50 text-red-700'
      : 'bg-blue-50 text-blue-700';
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs ${tone}`}>{DEVICE_DECISION_LABEL[decision] ?? DEVICE_DECISION_LABEL.Accept}</span>;
}

function InfoItem({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0"><span className="text-gray-400">{label}</span><div className="mt-0.5 break-all text-gray-700">{value || '—'}</div></div>;
}

export default function DeviceManagement() {
  // 设备与会话数据统一来自共享原型 Store：与统一登录（/login）的登录/退出联动
  const users = usePrototypeSessionStore(state => state.users);
  const logoutStoreDevices = usePrototypeSessionStore(state => state.logoutDevices);
  const setDeviceBound = usePrototypeSessionStore(state => state.setDeviceBound);
  const setDeviceTrusted = usePrototypeSessionStore(state => state.setDeviceTrusted);
  // 人员详情为整页视图：主列表 →「个人设备列表」页面（设备列表 / 登录记录两个 tab）
  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'devices' | 'sessions'>('devices');
  // 设备详情为页面内右侧侧弹窗
  const [detailDeviceId, setDetailDeviceId] = useState<string | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const [keyword, setKeyword] = useState('');
  const [department, setDepartment] = useState('全部');
  const [departmentSelections, setDepartmentSelections] = useState<ContactSelection[]>([]);
  const [departmentPickerOpen, setDepartmentPickerOpen] = useState(false);
  const [employmentStatus, setEmploymentStatus] = useState('全部');
  const [deviceOwnership, setDeviceOwnership] = useState('全部设备');
  const [deviceCondition, setDeviceCondition] = useState('全部状态');
  const [appliedFilters, setAppliedFilters] = useState<DeviceFilters>(DEFAULT_FILTERS);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; run: () => void } | null>(null);
  const [toast, setToast] = useState('');

  const selectedUser = users.find(user => user.id === detailUserId) || null;
  const detailDevice = selectedUser?.devices.find(device => device.id === detailDeviceId) || null;

  const filteredUsers = useMemo(() => {
    const normalizedKeyword = appliedFilters.keyword.trim().toLowerCase();
    return users.filter(user => {
      const matchesKeyword = !normalizedKeyword || [user.name, user.account, user.company, user.department, ...user.devices.flatMap(device => [device.name, device.model, device.identifier])].some(value => value.toLowerCase().includes(normalizedKeyword));
      const matchesOwnership = appliedFilters.deviceOwnership === '全部设备'
        || (appliedFilters.deviceOwnership === '拥有PC客户端' && deviceTypeCount(user, 'PC客户端') > 0)
        || (appliedFilters.deviceOwnership === '拥有移动APP' && deviceTypeCount(user, '移动APP') > 0)
        || (appliedFilters.deviceOwnership === '拥有网页浏览器' && deviceTypeCount(user, '网页浏览器') > 0)
        || (appliedFilters.deviceOwnership === '同时拥有客户端和APP' && deviceTypeCount(user, 'PC客户端') > 0 && deviceTypeCount(user, '移动APP') > 0);
      const matchesCondition = appliedFilters.deviceCondition === '全部状态'
        || (appliedFilters.deviceCondition === '存在在线设备' && onlineDeviceCount(user) > 0)
        || (appliedFilters.deviceCondition === '存在风险设备' && riskDeviceCount(user) > 0)
        || (appliedFilters.deviceCondition === '存在未绑定设备' && user.devices.some(device => !device.bound));
      return matchesKeyword
        && (appliedFilters.department === '全部' || user.department === appliedFilters.department)
        && (appliedFilters.employmentStatus === '全部' || user.employmentStatus === appliedFilters.employmentStatus)
        && matchesOwnership
        && matchesCondition;
    });
  }, [appliedFilters, users]);

  const pagedUsers = filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  /** 全选仅作用于当前页（分页后语义） */
  const allFilteredSelected = pagedUsers.length > 0 && pagedUsers.every(user => selectedUserIds.includes(user.id));

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2200);
  };

  const openPersonDetail = (userId: string) => { setDetailUserId(userId); setDetailTab('devices'); setDetailDeviceId(null); };
  const closePersonDetail = () => { setDetailUserId(null); setDetailDeviceId(null); };

  const logoutDevices = (userIds: string[], deviceId?: string) => setConfirmAction({
    title: deviceId ? '退出该设备登录' : `退出 ${userIds.length} 名用户的全部设备`,
    message: '确认后相关设备的有效会话将立即失效，用户需要重新登录。',
    run: () => {
      logoutStoreDevices(userIds, deviceId);
      setSelectedUserIds([]);
      showToast('登录会话已退出');
    },
  });

  const unbindDevice = (userId: string, deviceId: string) => setConfirmAction({
    title: '解绑设备',
    message: '解绑后设备将失去绑定和可信关系，但设备记录与历史登录记录仍会保留。',
    run: () => {
      setDeviceBound(userId, deviceId, false);
      showToast('设备已解绑');
    },
  });

  const bindDevice = (userId: string, deviceId: string) => {
    const user = users.find(item => item.id === userId);
    const target = user?.devices.find(item => item.id === deviceId);
    if (!user || !target) return;
    if (user.devices.some(item => item.id !== deviceId && item.type === target.type && item.bound)) {
      showToast(`${target.type}已有绑定设备，请先解绑`);
      return;
    }
    setDeviceBound(userId, deviceId, true);
    showToast('设备已绑定');
  };

  const resetFilters = () => {
    setKeyword('');
    setDepartmentSelections([]);
    setDepartment('全部');
    setEmploymentStatus('全部');
    setDeviceOwnership('全部设备');
    setDeviceCondition('全部状态');
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const applyFilters = () => {
    setAppliedFilters({ keyword: keyword.trim(), department, employmentStatus, deviceOwnership, deviceCondition });
    setPage(1);
  };

  const personSessions = selectedUser
    ? selectedUser.devices.flatMap(device => device.sessions.map(session => ({ ...session, deviceName: device.name, deviceType: device.type }))).sort((a, b) => b.loginAt.localeCompare(a.loginAt))
    : [];

  // 人员详情整页视图：个人设备列表 + 登录记录，设备详情在页面内右侧侧弹窗打开
  if (selectedUser) {
    return (
      <div className="min-h-[calc(100vh-9rem)] bg-[#eef1f5] text-sm text-gray-800">
        {toast && <div className="fixed left-1/2 top-20 z-[120] -translate-x-1/2 rounded bg-gray-900 px-4 py-2 text-white shadow-lg">{toast}</div>}
        <header className="border-b border-gray-200 bg-white px-6 py-5">
          <button type="button" onClick={closePersonDetail} className="mb-4 inline-flex items-center gap-1 text-gray-500 hover:text-[#337AB7]"><ArrowLeft size={16} />返回设备列表</button>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 text-[#337AB7]"><UserRound size={23} /></span>
              <div>
                <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold text-gray-900">{selectedUser.name}</h2><span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700">{selectedUser.accountStatus}</span><span className="text-xs text-gray-400">{selectedUser.employmentStatus}</span></div>
                <p className="mt-1 text-gray-500">{selectedUser.account} · {selectedUser.company} · {selectedUser.department}</p>
              </div>
            </div>
            <button type="button" disabled={onlineDeviceCount(selectedUser) === 0} onClick={() => logoutDevices([selectedUser.id])} className="inline-flex h-9 items-center gap-1.5 rounded border border-gray-300 bg-white px-3 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><LogOut size={15} />退出全部设备</button>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-4 p-5 pb-0 lg:grid-cols-5">
          {[{ label: '设备总数', value: selectedUser.devices.length, icon: <Laptop size={18} />, tone: 'bg-blue-50 text-[#337AB7]' }, { label: 'PC 客户端', value: deviceTypeCount(selectedUser, 'PC客户端'), icon: <Monitor size={18} />, tone: 'bg-indigo-50 text-indigo-700' }, { label: '移动 APP', value: deviceTypeCount(selectedUser, '移动APP'), icon: <Smartphone size={18} />, tone: 'bg-pink-50 text-pink-700' }, { label: '网页浏览器', value: deviceTypeCount(selectedUser, '网页浏览器'), icon: <Globe2 size={18} />, tone: 'bg-emerald-50 text-emerald-700' }, { label: '风险设备', value: riskDeviceCount(selectedUser), icon: <AlertTriangle size={18} />, tone: 'bg-red-50 text-red-700' }].map(item => <div key={item.label} className="flex items-center gap-3 bg-white p-4 shadow-sm"><span className={`flex h-10 w-10 items-center justify-center rounded ${item.tone}`}>{item.icon}</span><div><div className="text-xs text-gray-500">{item.label}</div><div className="mt-1 text-xl font-semibold text-gray-900">{item.value}</div></div></div>)}
        </div>

        <div className="p-5">
          <section className="bg-white shadow-sm">
            <div className="flex border-b border-gray-200 px-6 pt-2">
              <button type="button" onClick={() => setDetailTab('devices')} className={`mr-8 border-b-2 px-1 py-3 ${detailTab === 'devices' ? 'border-[#337AB7] font-medium text-[#337AB7]' : 'border-transparent text-gray-500'}`}>个人设备列表 ({selectedUser.devices.length})</button>
              <button type="button" onClick={() => setDetailTab('sessions')} className={`border-b-2 px-1 py-3 ${detailTab === 'sessions' ? 'border-[#337AB7] font-medium text-[#337AB7]' : 'border-transparent text-gray-500'}`}>登录记录 ({personSessions.length})</button>
            </div>

            {detailTab === 'devices' && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] text-left">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">终端类型</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">设备名称</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">品牌 / 型号</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">客户端版本</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">绑定 / 可信</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">决策值</th>
                      <th className="w-[130px] px-3 py-3 font-medium whitespace-nowrap">命中规则</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">最后活跃</th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">状态</th>
                      <th className="sticky right-0 z-10 w-32 bg-gray-50 px-3 py-3 font-medium whitespace-nowrap">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedUser.devices.map(device => {
                      const hitRules = device.hitRules ?? [];
                      const validSessions = device.sessions.filter(session => session.status === '有效').length;
                      return (
                        <tr key={device.id} className="hover:bg-[#f5f9fd]">
                          <td className="px-3 py-4 whitespace-nowrap"><span className="inline-flex items-center gap-2 text-gray-700"><DeviceTypeIcon type={device.type} />{device.type}</span></td>
                          <td className="px-3 py-4 whitespace-nowrap font-medium text-gray-900">{device.name}</td>
                          <td className="px-3 py-4"><div className="whitespace-nowrap">{device.manufacturer}</div><div className="mt-1 text-xs text-gray-500">{device.model}</div></td>
                          <td className="px-3 py-4 whitespace-nowrap"><div>v{device.clientVersion}</div><div className="mt-1 text-xs text-gray-500">{device.clientChannel}</div></td>
                          <td className="px-3 py-4 whitespace-nowrap"><div>{device.bound ? '已绑定' : '未绑定'}</div><div className="mt-1 text-xs text-gray-500">{device.trusted ? '可信设备' : '非可信设备'}</div></td>
                          <td className="px-3 py-4 align-top"><DecisionBadge decision={device.decision} /></td>
                          <td className="px-3 py-4 align-top"><div className="max-w-[130px] space-y-1" title={hitRules.join('\n')}>{hitRules.length === 0 ? <span className="text-xs text-gray-400">未命中</span> : hitRules.map(rule => <div key={rule} className="truncate text-xs text-gray-600">{rule}</div>)}</div></td>
                          <td className="px-3 py-4 whitespace-nowrap">{device.lastActiveAt}</td>
                          <td className="px-3 py-4 whitespace-nowrap"><span className={`rounded px-2 py-1 text-xs ${device.status === '在线' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{device.status}</span></td>
                          <td className="sticky right-0 z-10 bg-white px-3 py-4 whitespace-nowrap shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.08)]"><button type="button" onClick={() => setDetailDeviceId(device.id)} className="mr-3 text-[#337AB7] hover:underline">详情</button><button type="button" disabled={validSessions === 0} onClick={() => logoutDevices([selectedUser.id], device.id)} className="mr-3 text-[#337AB7] hover:underline disabled:text-gray-300 disabled:no-underline">退出</button>{device.bound ? <button type="button" onClick={() => unbindDevice(selectedUser.id, device.id)} className="text-red-600 hover:underline">解绑</button> : <button type="button" onClick={() => bindDevice(selectedUser.id, device.id)} className="text-[#337AB7] hover:underline">绑定</button>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'sessions' && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-gray-50 text-gray-600"><tr><th className="px-5 py-3 font-medium">设备</th><th className="px-5 py-3 font-medium">会话 ID</th><th className="px-5 py-3 font-medium">登录时间</th><th className="px-5 py-3 font-medium">最后活跃</th><th className="px-5 py-3 font-medium">IP / 地点</th><th className="px-5 py-3 font-medium">状态</th></tr></thead>
                  <tbody className="divide-y divide-gray-100">{personSessions.map(session => <tr key={session.id}><td className="px-5 py-4"><div className="font-medium text-gray-800">{session.deviceName}</div><div className="mt-1 text-xs text-gray-400">{session.deviceType}</div></td><td className="px-5 py-4 font-mono text-xs">{session.id}</td><td className="px-5 py-4 whitespace-nowrap text-gray-600">{session.loginAt}</td><td className="px-5 py-4 whitespace-nowrap text-gray-600">{session.lastActiveAt}</td><td className="px-5 py-4"><div>{session.ip}</div><div className="mt-1 text-xs text-gray-400">{session.location}</div></td><td className="px-5 py-4 whitespace-nowrap"><span className={session.status === '有效' ? 'text-emerald-700' : 'text-gray-400'}>{session.status}</span></td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* 设备详情：页面内右侧侧弹窗 */}
        {detailDevice && (
          <div className="fixed inset-0 z-[100] flex justify-end bg-black/25" onMouseDown={event => { if (event.target === event.currentTarget) setDetailDeviceId(null); }}>
            <aside className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-blue-50"><DeviceTypeIcon type={detailDevice.type} size={20} /></span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-lg font-semibold text-gray-900">{detailDevice.name}</h3>
                      <DecisionBadge decision={detailDevice.decision} />
                      <span className={`rounded px-2 py-0.5 text-xs ${detailDevice.status === '在线' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{detailDevice.status}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-gray-500">{detailDevice.type} · {detailDevice.manufacturer} {detailDevice.model}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setDetailDeviceId(null)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="关闭设备详情"><X size={19} /></button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <section>
                  <h4 className="mb-3 font-semibold text-gray-900">设备信息</h4>
                  <div className="grid gap-x-6 gap-y-3 rounded border border-gray-200 px-4 py-3 text-xs sm:grid-cols-2">
                    <InfoItem label="品牌 / 型号" value={`${detailDevice.manufacturer} ${detailDevice.model}`} />
                    <InfoItem label="客户端版本" value={`v${detailDevice.clientVersion} · ${detailDevice.clientChannel}`} />
                    <InfoItem label="系统架构" value={detailDevice.architecture} />
                    <InfoItem label="绑定 / 可信" value={`${detailDevice.bound ? '已绑定' : '未绑定'} · ${detailDevice.trusted ? '可信设备' : '非可信设备'}`} />
                    <InfoItem label="首次安装" value={detailDevice.installedAt} />
                    <InfoItem label="设备标识" value={detailDevice.identifier} />
                    <InfoItem label="序列号" value={detailDevice.serialNumber} />
                    {detailDevice.type === '网页浏览器' && <InfoItem label="IP 地址" value={detailDevice.lastIp} />}
                  </div>
                </section>

                <section className="mt-6">
                  <div className="mb-3 flex items-center justify-between"><h4 className="font-semibold text-gray-900">登录风险决策</h4><span className="text-xs text-gray-400">命中规则（{(detailDevice.hitRules ?? []).length}）</span></div>
                  <div className="divide-y divide-gray-100 rounded border border-gray-200 px-4">
                    <div className="flex items-center justify-between py-2.5 text-xs"><span className="text-gray-700">决策值</span><span title={`接口取值：${detailDevice.decision}`}><DecisionBadge decision={detailDevice.decision} /></span></div>
                  </div>
                </section>

                <section className="mt-6">
                  <div className="mb-3 flex items-center justify-between"><h4 className="font-semibold text-gray-900">命中规则</h4><span className="text-xs text-gray-400">共 {LOGIN_HIT_RULES.length} 条 · 命中 {(detailDevice.hitRules ?? []).length} 条</span></div>
                  <div className="divide-y divide-gray-100 rounded border border-gray-200 px-4">
                    {LOGIN_HIT_RULES.map(rule => {
                      const hit = (detailDevice.hitRules ?? []).includes(rule);
                      return (
                        <div key={rule} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                          <span className={hit ? 'text-gray-800' : 'text-gray-500'}>{rule}</span>
                          <span className={`shrink-0 ${hit ? 'font-medium text-red-600' : 'text-gray-400'}`}>{hit ? '命中' : '未命中'}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="mt-6">
                  <div className="mb-3 flex items-center justify-between"><h4 className="font-semibold text-gray-900">设备会话</h4><span className="text-xs text-gray-400">共 {detailDevice.sessions.length} 条</span></div>
                  <div className="space-y-2">{detailDevice.sessions.map(session => <div key={session.id} className="rounded border border-gray-200 px-3 py-2.5 text-xs"><div className="flex items-center justify-between gap-2"><span className="font-mono text-gray-700">{session.id}</span><span className={session.status === '有效' ? 'text-emerald-700' : 'text-gray-400'}>{session.status}</span></div><div className="mt-1.5 text-gray-500">{session.ip} · {session.location}</div><div className="mt-0.5 text-gray-400">登录 {session.loginAt} · 最后活跃 {session.lastActiveAt}</div></div>)}</div>
                </section>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4">
                <button type="button" onClick={() => setDeviceTrusted(selectedUser.id, detailDevice.id, !detailDevice.trusted)} className="inline-flex h-9 items-center gap-1.5 rounded border border-gray-300 bg-white px-3 text-gray-700 hover:bg-gray-50">{detailDevice.trusted ? '取消可信' : '设为可信'}</button>
                <div className="flex gap-2">
                  <button type="button" disabled={detailDevice.sessions.every(session => session.status !== '有效')} onClick={() => logoutDevices([selectedUser.id], detailDevice.id)} className="inline-flex h-9 items-center gap-1.5 rounded border border-gray-300 bg-white px-3 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><LogOut size={15} />退出登录</button>
                  {detailDevice.bound
                    ? <button type="button" onClick={() => unbindDevice(selectedUser.id, detailDevice.id)} className="inline-flex h-9 items-center gap-1.5 rounded border border-red-200 bg-white px-3 text-red-600 hover:bg-red-50">解绑设备</button>
                    : <button type="button" onClick={() => bindDevice(selectedUser.id, detailDevice.id)} className="inline-flex h-9 items-center gap-1.5 rounded border border-blue-200 bg-white px-3 text-[#337AB7] hover:bg-blue-50">绑定设备</button>}
                </div>
              </div>
            </aside>
          </div>
        )}

        {confirmAction && <ConfirmDialog action={confirmAction} onClose={() => setConfirmAction(null)} />}
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-9rem)] bg-[#eef1f5] text-sm text-gray-800" data-requirement-id="custom-20261123-002">
      {toast && <div className="fixed left-1/2 top-20 z-[120] -translate-x-1/2 rounded bg-gray-900 px-4 py-2 text-white shadow-lg">{toast}</div>}
      <header className="bg-white px-6 py-5"><h2 className="text-2xl font-semibold text-gray-900">设备管理</h2><p className="mt-1 text-gray-500">按人员统一查看移动 APP、PC 客户端与网页浏览器的登录状态和安全风险。</p></header>

      <div className="space-y-4 p-5">
        <section className="border border-gray-200 bg-white px-6 py-5">
          <div className="grid grid-cols-[100px_minmax(220px,1.4fr)_100px_minmax(180px,1fr)_100px_minmax(180px,1fr)] items-center gap-4 max-xl:grid-cols-[100px_1fr]">
            <span className="text-right text-sm text-gray-700 max-xl:text-left">关键词</span>
            <input value={keyword} onChange={event => setKeyword(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }} placeholder="姓名、账号、设备名称或标识" className="h-10 rounded border border-gray-300 px-3 text-sm outline-none focus:border-[#337AB7]" />
            <span className="text-right text-sm text-gray-700 max-xl:text-left">部门</span>
            <div className="min-w-0"><button type="button" onClick={() => setDepartmentPickerOpen(true)} className="flex h-10 w-full items-center justify-between gap-2 rounded border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none hover:border-[#337AB7]">{department === '全部' ? <span className="text-gray-400">全部部门</span> : <span className="truncate">{department}</span>}<span className="shrink-0 text-xs text-gray-400">▾</span></button><ContactPicker open={departmentPickerOpen} onOpenChange={setDepartmentPickerOpen} hideTrigger selections={departmentSelections} onSelectionsChange={next => { setDepartmentSelections(next); setDepartment(next.length > 0 ? next[0].name : '全部'); }} allowedKinds={['department']} placeholder="全部部门" /></div>
            <span className="text-right text-sm text-gray-700 max-xl:text-left">在职情况</span>
            <select value={employmentStatus} onChange={event => setEmploymentStatus(event.target.value)} className="h-10 rounded border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7]"><option>全部</option><option>在职</option><option>离职</option></select>
            <span className="text-right text-sm text-gray-700 max-xl:text-left">设备构成</span>
            <select value={deviceOwnership} onChange={event => setDeviceOwnership(event.target.value)} className="h-10 rounded border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7]"><option>全部设备</option><option>拥有PC客户端</option><option>拥有移动APP</option><option>拥有网页浏览器</option><option>同时拥有客户端和APP</option></select>
            <span className="text-right text-sm text-gray-700 max-xl:text-left">设备状态</span>
            <select value={deviceCondition} onChange={event => setDeviceCondition(event.target.value)} className="h-10 rounded border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#337AB7]"><option>全部状态</option><option>存在在线设备</option><option>存在风险设备</option><option>存在未绑定设备</option></select>
            <div className="col-span-2 flex items-center gap-3 max-xl:col-span-2">
              <button type="button" onClick={applyFilters} className="h-10 rounded bg-[#337AB7] px-5 text-sm font-medium text-white hover:bg-[#5695C4]">查询</button>
              <button type="button" onClick={resetFilters} className="h-10 rounded border border-gray-300 bg-white px-5 text-sm text-gray-600 hover:bg-gray-50">重置</button>
            </div>
          </div>
        </section>

        <section className="bg-white shadow-sm">
          <div className="flex min-h-12 items-center justify-between gap-3 border-b border-gray-100 px-5 py-2"><span className="text-xs text-gray-500">共 {filteredUsers.length} 人{selectedUserIds.length > 0 ? `，已选择 ${selectedUserIds.length} 人` : ''}</span>{selectedUserIds.length > 0 && <button type="button" onClick={() => logoutDevices(selectedUserIds)} className="inline-flex h-8 items-center gap-1 rounded border border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50"><LogOut size={14} />批量退出全部设备</button>}</div>
          <div className="overflow-x-auto"><table className="w-full min-w-[1180px] text-left"><thead className="bg-gray-50 text-gray-600"><tr><th className="w-12 px-4 py-3"><input type="checkbox" checked={allFilteredSelected} onChange={event => setSelectedUserIds(event.target.checked ? pagedUsers.map(user => user.id) : [])} className="h-4 w-4 accent-[#337AB7]" /></th><th className="px-4 py-3 font-medium">人员</th><th className="px-4 py-3 font-medium">公司 / 部门</th><th className="px-4 py-3 font-medium">在职情况</th><th className="px-4 py-3 font-medium">设备构成</th><th className="px-4 py-3 font-medium">在线设备</th><th className="px-4 py-3 font-medium">最后活跃</th><th className="px-4 py-3 font-medium">决策值</th><th className="sticky right-0 z-10 w-44 bg-gray-50 px-4 py-3 font-medium">操作</th></tr></thead><tbody className="divide-y divide-gray-100">{pagedUsers.map(user => { const reviewCount = decisionCount(user, 'Review'); const rejectCount = decisionCount(user, 'Reject'); return <tr key={user.id} className="hover:bg-[#f5f9fd]"><td className="px-4 py-4"><input type="checkbox" checked={selectedUserIds.includes(user.id)} onChange={event => setSelectedUserIds(current => event.target.checked ? [...current, user.id] : current.filter(id => id !== user.id))} className="h-4 w-4 accent-[#337AB7]" /></td><td className="px-4 py-4"><div className="font-medium text-gray-900">{user.name}</div><div className="mt-1 text-xs text-gray-500">{user.account}</div></td><td className="px-4 py-4"><div className="text-gray-800">{user.company}</div><div className="mt-1 text-xs text-gray-500">{user.department}</div></td><td className="px-4 py-4"><span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700">{user.employmentStatus}</span></td><td className="px-4 py-4"><div className="font-medium">共 {user.devices.length} 台</div><div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-gray-500"><span>PC {deviceTypeCount(user, 'PC客户端')}</span><span>APP {deviceTypeCount(user, '移动APP')}</span><span>网页 {deviceTypeCount(user, '网页浏览器')}</span></div></td><td className="px-4 py-4"><span className="font-medium text-emerald-700">{onlineDeviceCount(user)}</span><span className="text-gray-400"> / {user.devices.length}</span></td><td className="px-4 py-4 text-gray-600">{latestActiveAt(user)}</td><td className="px-4 py-4">{reviewCount === 0 && rejectCount === 0 ? <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs text-blue-700"><CheckCircle2 size={13} />全部正常</span> : <div className="flex flex-wrap items-center gap-1.5">{rejectCount > 0 && <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-1 text-xs text-red-700"><AlertTriangle size={13} />拒绝 {rejectCount}</span>}{reviewCount > 0 && <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-700">审核 {reviewCount}</span>}</div>}</td><td className="sticky right-0 z-10 bg-white px-4 py-4 shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.08)]"><button type="button" onClick={() => openPersonDetail(user.id)} className="mr-4 text-[#337AB7] hover:underline">详情</button><button type="button" disabled={onlineDeviceCount(user) === 0} onClick={() => logoutDevices([user.id])} className="text-[#337AB7] hover:underline disabled:text-gray-300 disabled:no-underline">全部退出</button></td></tr>; })}{pagedUsers.length === 0 && <tr><td colSpan={9} className="px-4 py-16 text-center text-gray-400"><Search size={28} className="mx-auto mb-3 text-gray-300" />暂无匹配人员</td></tr>}</tbody></table></div>
          <div className="px-5 pb-4"><AdminPagination total={filteredUsers.length} page={page} pageSize={PAGE_SIZE} onChange={setPage} /></div>
        </section>
      </div>

      {confirmAction && <ConfirmDialog action={confirmAction} onClose={() => setConfirmAction(null)} />}
    </div>
  );
}

function ConfirmDialog({ action, onClose }: { action: { title: string; message: string; run: () => void }; onClose: () => void }) {
  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/35 p-4"><div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"><div className="flex items-start justify-between"><h3 className="text-lg font-semibold text-gray-900">{action.title}</h3><button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={19} /></button></div><p className="mt-3 text-sm leading-6 text-gray-500">{action.message}</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} className="rounded border border-gray-300 px-4 py-2 text-gray-700">取消</button><button type="button" onClick={() => { action.run(); onClose(); }} className="rounded bg-[#337AB7] px-4 py-2 font-medium text-white hover:bg-[#5695C4]">确认执行</button></div></div></div>;
}
