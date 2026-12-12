import React from 'react';
import HomeCapabilityIcon from './HomeCapabilityIcon';
import HomeGrowthScene from './HomeGrowthScene';
import ProductIcon from './ProductIcon';
import './desktop-career-cover.css';

const assessment = '/assessment?tab=' + encodeURIComponent('综合评估');
const entries = [
  ['explore', '比较职业方向', 'Compare careers', '对照实际工作与能力要求', 'Compare real tasks and skills', '/careers?tab=' + encodeURIComponent('比较')],
  ['preparation', '梳理已有经历', 'Review experience', '理清做过的事和自己的贡献', 'Record your contributions', '/assessment?tab=' + encodeURIComponent('资料经历')],
  ['learning', '用项目验证方向', 'Try a project', '试着用 SQL 排查重复记录', 'Find duplicates with SQL', '/learning'],
  ['reports', '整理实践成果', 'Document your work', '把作品与反思写进阶段报告', 'Build a progress report', '/reports'],
];

export default function DesktopCareerCover({en, go, follow, mobileIntro, mobileLinks}) {
  return <div className="career-cover" data-i18n="off">
    <div className="career-cover__hero">
      <section className="career-cover__copy" aria-labelledby="career-cover-title">
        <p className="career-cover__eyebrow"><span aria-hidden="true"/>{en ? 'AI career growth assistant' : 'AI 职业成长助手'}</p>
        <h1 id="career-cover-title">
          <span>{en ? 'Which careers should' : '哪些职业值得你'}</span>
          <span><em>{en ? 'you explore first' : '优先考虑'}</em>{en ? '?' : '？'}</span>
        </h1>
        <p className="career-cover__description">
          <span>{en ? 'Compare careers with AI using your interests, skills, and experience.' : '从兴趣、能力和已有经历出发，与 AI 一起比较职业方向。'}</span>
          <span>{en ? 'Try real work through a small project and create something to show.' : '再用一个小项目体验实际工作，留下自己的作品。'}</span>
        </p>
        <div className="career-cover__actions">
          <button type="button" className="career-cover__primary" onClick={() => go(assessment)}>
            {en ? 'Start my career analysis' : '开始我的职业分析'}<ProductIcon name="arrow" size={18}/>
          </button>
          <a href="#case-study">{en ? 'See a project case study' : '看项目案例'}<ProductIcon name="arrow" size={17}/></a>
        </div>
        <p className="career-cover__note">{en ? 'Start with a class assignment or a student club activity.' : '可以从一份课程作业或一次社团活动开始。'}</p>
      </section>
      {mobileIntro}
      <HomeGrowthScene lang={en ? 'en' : 'zh'} videoSrc={`${import.meta.env.BASE_URL}home-growth/work.mp4`}/>
    </div>
    <nav className="career-cover__links" aria-label={en ? 'Four starting points for career planning' : '职业规划的四个起点'}>
      {entries.map(([icon, zhTitle, enTitle, zhDescription, enDescription, to]) => (
        <a key={icon} href={to} onClick={event => follow(event, to)}>
          <span className="career-cover__icon"><HomeCapabilityIcon name={icon} size={32}/></span>
          <span><strong>{en ? enTitle : zhTitle}</strong><small>{en ? enDescription : zhDescription}</small></span>
          <ProductIcon name="arrow" size={17} className="career-cover__link-arrow"/>
        </a>
      ))}
    </nav>
    {mobileLinks}
  </div>;
}
