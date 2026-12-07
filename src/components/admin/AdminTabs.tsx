import { Search, X } from 'lucide-react';

/** 后台列表管理页顶部多页签（对齐汇报管理-模板管理 Console 范式：首页 / 一级菜单 / 当前页面） */
export default function AdminTabs({ active }: { active: string }) {
  const tabs = ['首页', '系统管理', active];
  return (
    <div className="flex h-10 items-end gap-1 border-b border-gray-200 bg-gray-100 px-4">
      {tabs.map((tab, index) => (
        <div
          key={`${tab}-${index}`}
          className={`flex h-10 items-center gap-2 border border-b-0 px-5 text-sm ${
            index === tabs.length - 1
              ? 'bg-white text-[#337AB7]'
              : 'bg-white/80 text-gray-600'
          }`}
        >
          {index === tabs.length - 1 && <Search size={14} />}
          <span>{tab}</span>
          {index > 0 && <X size={13} className="text-gray-400" />}
        </div>
      ))}
    </div>
  );
}
