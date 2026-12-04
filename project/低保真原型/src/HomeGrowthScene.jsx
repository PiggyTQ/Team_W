import React, {useEffect, useRef, useState} from 'react';
import ProductIcon from './ProductIcon';
import './home-growth-scene.css';

const officePoster = `${import.meta.env.BASE_URL}home-growth/office.webp`;

const sceneCopy = {
  zh: {
    description: '芝士在笔记本电脑前工作，演示 chee 如何探索职业方向、整理个人经历、推进实践项目并生成阶段成长报告。',
    pause: '暂停演示',
    play: '播放演示',
    exploration: {title: '职业方向探索', rows: [
      ['数据分析', 'SQL · 数据整理'],
      ['软件开发', '编程 · 调试'],
      ['产品设计', '用户研究 · 原型'],
    ]},
    experience: {title: '经历整理', rows: ['课程项目', '社团活动', '个人作品', '已有技能']},
    practice: {title: '实践项目', rows: ['SQL 数据处理', '清洗重复与缺失数据', '完成分组统计'], progress: '任务进度'},
    report: {title: '阶段成长报告', rows: [
      ['推荐方向', '数据分析'],
      ['能力差距', '指标口径'],
      ['实践成果', '分组统计表'],
      ['下一步', '补充数据说明'],
    ]},
  },
  en: {
    description: 'Cheese works at a laptop, demonstrating how chee helps students explore careers, organize experience, practice with projects, and compile a progress report.',
    pause: 'Pause demo',
    play: 'Play demo',
    exploration: {title: 'Career exploration', rows: [
      ['Data analysis', 'SQL · Prep'],
      ['Software dev', 'Code · Debug'],
      ['Product design', 'Research · UX'],
    ]},
    experience: {title: 'Experience review', rows: ['Course projects', 'Club activities', 'Portfolio work', 'Existing skills']},
    practice: {title: 'Practice project', rows: ['Process data with SQL', 'Clean the data', 'Summarize groups'], progress: 'Task progress'},
    report: {title: 'Progress report', rows: [
      ['Career fit', 'Data analysis'],
      ['Skill gap', 'Define metrics'],
      ['Output', 'Summary table'],
      ['Next step', 'Add data notes'],
    ]},
  },
};

function FlowCard({beat, kind, icon, title, children}) {
  return (
    <div className={`home-growth-scene__card home-growth-scene__card--${kind}`} style={{'--home-growth-beat': beat}}>
      <div className="home-growth-scene__card-heading">
        <span className="home-growth-scene__card-icon"><ProductIcon name={icon} size={16} accent={false}/></span>
        <strong>{title}</strong>
      </div>
      {children}
    </div>
  );
}

export default function HomeGrowthScene({lang = 'zh', videoSrc}) {
  const sceneRef = useRef(null);
  const videoRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true);
  const [paused, setPaused] = useState(false);
  const copy = sceneCopy[lang] ?? sceneCopy.zh;
  const playing = inView && visible && !reducedMotion && !paused;
  const showVideo = Boolean(videoSrc && hasEntered && !reducedMotion);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updatePreference();
    updateVisibility();
    preference.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      preference.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      setHasEntered(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      const onScreen = entry.intersectionRatio >= 0.05;
      setInView(onScreen);
      if (onScreen) setHasEntered(true);
    }, {threshold: 0.05});
    observer.observe(sceneRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing) video.play().catch(() => {});
    else video.pause();
  }, [playing, showVideo, videoSrc]);

  return (
    <figure className="home-growth-scene" ref={sceneRef} data-i18n="off" data-motion={reducedMotion ? 'static' : playing ? 'playing' : 'paused'}>
      <img className="home-growth-scene__poster" src={officePoster} alt="" decoding="async" fetchPriority="high"/>
      {showVideo && <video key={videoSrc} className="home-growth-scene__video" src={videoSrc} ref={videoRef} muted loop playsInline disablePictureInPicture preload="none" aria-hidden="true" onPlaying={event => {event.currentTarget.dataset.ready = 'true';}} onError={event => {delete event.currentTarget.dataset.ready;}}/>}
      <figcaption className="home-growth-scene__caption">{copy.description}</figcaption>

      <div className="home-growth-scene__flow" aria-hidden="true">
        <span className="home-growth-scene__origin"/>
        <FlowCard beat={0} kind="exploration" icon="compass" title={copy.exploration.title}>
          <ul className="home-growth-scene__matches">
            {copy.exploration.rows.map(([label, skill]) => <li key={label}><strong>{label}</strong><span>{skill}</span></li>)}
          </ul>
        </FlowCard>
        <FlowCard beat={1} kind="experience" icon="clipboard" title={copy.experience.title}>
          <ul className="home-growth-scene__checklist">
            {copy.experience.rows.map((label, index) => (
              <li key={label} style={{'--home-growth-row': index}}>
                <span className="home-growth-scene__checkbox">{index < 3 && <ProductIcon name="check" size={11}/>}</span>
                {label}
              </li>
            ))}
          </ul>
        </FlowCard>
        <FlowCard beat={2} kind="practice" icon="database" title={copy.practice.title}>
          <ol className="home-growth-scene__tasks">
            {copy.practice.rows.map((label, index) => <li key={label} style={{'--home-growth-row': index}}>{label}</li>)}
          </ol>
          <div className="home-growth-scene__progress"><span>{copy.practice.progress}</span><i/></div>
        </FlowCard>
        <FlowCard beat={3} kind="report" icon="graph" title={copy.report.title}>
          <dl className="home-growth-scene__report">
            {copy.report.rows.map(([label, result]) => <div key={label}><dt>{label}</dt><dd>{result}</dd></div>)}
          </dl>
        </FlowCard>
      </div>

      {!reducedMotion && <button className="home-growth-scene__toggle" type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? copy.play : copy.pause} title={paused ? copy.play : copy.pause}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          {paused ? <path d="M5 2.7 13 8l-8 5.3Z" fill="currentColor"/> : <path d="M5.5 3.5v9m5-9v9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>}
        </svg>
      </button>}
    </figure>
  );
}
