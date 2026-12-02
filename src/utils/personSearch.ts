import { contactDirectory, type ContactPerson } from '../data/contactDirectory';

/**
 * 联系人匹配评分（与新建日程/会议的人员搜索同一口径）：
 * 姓名精确 > 姓名前缀 > 账号/邮箱 > 手机号/部门/岗位等辅助字段。
 */
export const scoreContact = (person: ContactPerson, queryLower: string): number => {
  let score = 0;
  if (person.name.toLowerCase() === queryLower) score = Math.max(score, 400);
  else if (person.name.toLowerCase().startsWith(queryLower)) score = Math.max(score, 300);
  else if (person.name.toLowerCase().includes(queryLower)) score = Math.max(score, 240);
  const account = (person.account ?? '').toLowerCase();
  if (account) {
    if (account === queryLower) score = Math.max(score, 280);
    else if (account.includes(queryLower)) score = Math.max(score, 220);
  }
  const email = person.email.toLowerCase();
  if (email === queryLower) score = Math.max(score, 280);
  else if (email.includes(queryLower)) score = Math.max(score, 220);
  if (person.mobile.toLowerCase().includes(queryLower)) score = Math.max(score, 160);
  if (person.department.toLowerCase().includes(queryLower)) score = Math.max(score, 150);
  if (person.title.toLowerCase().includes(queryLower)) score = Math.max(score, 140);
  return score;
};

/** 按关键词搜索联系人，按匹配得分降序取前 limit 条 */
export const searchContacts = (keyword: string, limit = 6): ContactPerson[] => {
  const queryLower = keyword.trim().toLowerCase();
  if (!queryLower) return [];
  return contactDirectory
    .map(person => ({ person, score: scoreContact(person, queryLower) }))
    .filter(entry => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(entry => entry.person);
};
