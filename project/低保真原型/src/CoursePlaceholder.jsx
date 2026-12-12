import React from 'react';
import {useLanguage} from './i18n/render';
export default function CoursePlaceholder({course}) {
  const en=useLanguage()==='en';
  return <section data-i18n="off" className="course-placeholder">
    <p className="notice">{en?'Course materials are being prepared.':'课程资料准备中。'}</p>
    <h3>{en?'Chapter outline':'章节目录'}</h3>
    <ol>{(course?.chapters||[]).map(chapter=><li key={chapter.id}><span>{chapter.title}</span> · <small>{en?'Content pending':'内容待补充'}</small></li>)}</ol>
    <h3>{en?'Video':'视频'}</h3>
    <p>{en?'Video pending.':'视频待补充。'}</p>
    {!course&&<p role="status">{en?'The course directory is temporarily unavailable. Please retry later.':'课程目录暂未读取到，请稍后重试。'}</p>}
  </section>;
}
