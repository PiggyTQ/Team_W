const standardFields = [
  ['target', '求职意向', 'briefcase'],
  ['phone', '电话', 'phone'],
  ['email', '邮箱', 'mail'],
];
const contactText = value => typeof value === 'string' ? value.trim() : '';

export function resumeContactFields(resume) {
  const fields = standardFields.map(([key, label, icon]) => ({key, label, icon, value: contactText(resume[key])}));
  const portfolio = contactText(resume.portfolio);
  const parts = portfolio.split(' | ');
  // Saved and imported documents store the labeled WeChat ID at the end of the same field.
  const wechat = parts.at(-1).trim().match(/^(?:微信(?:号|ID)?|WeChat(?: ID)?)\s*[:：]\s*(.*)$/i);
  const contact = wechat ? parts.slice(0, -1).join(' | ').trim() : portfolio;
  const website = /^(?:https?:\/\/|www\.)\S+$/i.test(contact);
  fields.push({
    key: 'portfolio', label: website ? '个人主页' : '其他联系方式',
    icon: website ? 'browser' : 'user', value: contact,
  });
  if (wechat) fields.push({key: 'wechat', label: '微信', icon: 'chat', value: wechat[1].trim()});
  return fields.filter(field => field.value);
}
