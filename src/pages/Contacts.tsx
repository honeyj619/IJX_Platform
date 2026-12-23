import { useMemo, useState } from 'react';
import { Bell, Headset, UserRoundPlus, Users } from 'lucide-react';
import {
  contactDirectory, CONTACT_ORG_ROOT, flattenContactOrg,
  type ContactPerson, type ContactOrgNode,
} from '@/data/contactDirectory';
import { useContactDirectoryStore } from '@/store/contactDirectoryStore';
import ContactBrowser from '@/components/contacts/ContactBrowser';
import ContactCategoryNav from '@/components/contacts/ContactCategoryNav';
import ContactDeptRow from '@/components/contacts/ContactDeptRow';
import ContactEmptyScope from '@/components/contacts/ContactEmptyScope';
import ContactPersonRow from '@/components/contacts/ContactPersonRow';
import ContactSearch from '@/components/contacts/ContactSearch';
import { useContactProfileCard } from '@/components/contacts/useContactProfileCard';
import { CONTACT_SCOPES, type ContactScope } from '@/constants/contactScopes';

/** 公司根到目标节点的路径（面包屑）；找不到时回落到根 */
function findNodePath(node: ContactOrgNode, targetId: string): ContactOrgNode[] | null {
  if (node.id === targetId) return [node];
  for (const child of node.children ?? []) {
    const childPath = findNodePath(child, targetId);
    if (childPath) return [node, ...childPath];
  }
  return null;
}

export default function Contacts() {
  const { preferences } = useContactDirectoryStore();

  const [scope, setScope] = useState<ContactScope>('org');
  const [selectedDeptId, setSelectedDeptId] = useState<string>(CONTACT_ORG_ROOT.id);

  /** 特别提醒分类的列表来源：名片中开启「特别提醒」的联系人 */
  const reminderIds = useMemo(
    () => new Set(Object.entries(preferences).filter(([, preference]) => preference.specialReminder).map(([contactId]) => contactId)),
    [preferences],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, ContactOrgNode>();
    const walk = (node: ContactOrgNode) => { map.set(node.id, node); (node.children ?? []).forEach(walk); };
    walk(CONTACT_ORG_ROOT);
    return map;
  }, []);

  const currentNode = useMemo(() => nodeById.get(selectedDeptId) ?? CONTACT_ORG_ROOT, [nodeById, selectedDeptId]);
  const breadcrumb = useMemo(() => findNodePath(CONTACT_ORG_ROOT, currentNode.id) ?? [CONTACT_ORG_ROOT], [currentNode]);

  const scopeMeta = CONTACT_SCOPES.find((item) => item.key === scope) ?? CONTACT_SCOPES[0];

  /** 特别提醒分类的列表来源：已开启特别提醒的联系人 */
  const reminderPeople = useMemo(
    () => contactDirectory.filter((person) => reminderIds.has(person.id)),
    [reminderIds],
  );

  const enterDepartmentOf = (person: ContactPerson) => {
    const target = (CONTACT_ORG_ROOT.children ?? []).find((child) => child.name === person.department);
    setScope('org');
    setSelectedDeptId(target?.id ?? CONTACT_ORG_ROOT.id);
  };

  /** 联系人名片固定工具：状态、toast 由工具内部管理，其他功能可直接复用 */
  const { openCard, closeCard, activePersonId, element: cardElement } = useContactProfileCard({
    onEnterDepartment: enterDepartmentOf,
  });

  const enterPerson = (person: ContactPerson) => openCard(person);

  /** 搜索结果点击：定位到联系人所在的最深部门节点，切换组织分区并打开名片 */
  const handleSearchSelect = (person: ContactPerson) => {
    const target = flattenContactOrg(CONTACT_ORG_ROOT)
      .filter((node) => node.memberIds?.includes(person.id))
      .pop();
    setScope('org');
    setSelectedDeptId(target?.id ?? CONTACT_ORG_ROOT.id);
    openCard(person);
  };

  const currentMembers = useMemo(() => {
    const ids = new Set(currentNode.memberIds ?? []);
    return contactDirectory.filter((person) => ids.has(person.id));
  }, [currentNode]);

  const handleScopeChange = (next: ContactScope) => {
    setScope(next);
    closeCard();
  };

  const enterNode = (nodeId: string) => setSelectedDeptId(nodeId);

  const listContent = () => {
    if (scope === 'org') {
      if (currentMembers.length === 0 && (currentNode.children ?? []).length === 0) {
        return <ContactEmptyScope icon={Users} title="该部门暂无成员" description="可在左侧分类切换其他分区" />;
      }
      return (
        <>
          {(currentNode.children ?? []).map((child) => (
            <ContactDeptRow key={child.id} node={child} onEnter={(node) => enterNode(node.id)} />
          ))}
          {currentMembers.map((person) => (
            <ContactPersonRow
              key={person.id}
              person={person}
              active={person.id === activePersonId}
              reminded={reminderIds.has(person.id)}
              onSelect={enterPerson}
            />
          ))}
        </>
      );
    }

    if (scope === 'reminder') {
      if (reminderPeople.length === 0) {
        return <ContactEmptyScope icon={Bell} title="暂无特别提醒" description="在联系人名片中开启「特别提醒」后，会出现在这里" />;
      }
      return reminderPeople.map((person) => (
        <ContactPersonRow
          key={person.id}
          person={person}
          active={person.id === activePersonId}
          reminded
          onSelect={enterPerson}
        />
      ));
    }

    switch (scope) {
      case 'external':
        return <ContactEmptyScope icon={UserRoundPlus} title="暂无外部联系人" description="外部联系人能力尚未接入真实通讯录服务" showSoon />;
      case 'groups':
        return <ContactEmptyScope icon={Users} title="我的群组浏览暂未开放" description="群组数据可在消息页查看" showSoon />;
      default:
        return <ContactEmptyScope icon={Headset} title="服务台暂未开放" description="员工服务台入口尚未接入" showSoon />;
    }
  };

  return (
    <div className="flex h-full min-w-0 overflow-hidden">
      <ContactCategoryNav
        company={contactDirectory[0]?.company ?? CONTACT_ORG_ROOT.name}
        companyMark={CONTACT_ORG_ROOT.name.charAt(0) || '企'}
        scope={scope}
        onScopeChange={handleScopeChange}
      />

      <ContactBrowser
        title={scopeMeta.label}
        breadcrumb={scope === 'org' ? breadcrumb : undefined}
        onNavigateCrumb={enterNode}
        footerNote={scope === 'org' ? '电脑在线状态为演示数据（mock）' : undefined}
        headerAction={<ContactSearch people={contactDirectory} onSelect={handleSearchSelect} />}
      >
        {listContent()}
      </ContactBrowser>

      {cardElement}
    </div>
  );
}
