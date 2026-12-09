import {PDFDocument, PageSizes, rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import english from './i18n/my-resume-en.json' with {type:'json'};

const margin = 37;
const bottomMargin = 42.5;
const [pageWidth, pageHeight] = PageSizes.A4;
const contentWidth = pageWidth - 2 * margin;
const ink = rgb(.145, .161, .196);
const blue = rgb(.173, .314, .588);
const body = {size: 11, leading: 16};
const name = {size: 27, leading: 37};
const target = {size: 13, leading: 19, color: blue};
const heading = {size: 16, leading: 23, color: blue};
const entry = {size: 12, leading: 17};
const compact = {size: 10.5, leading: 15};
const filled = value => typeof value === 'string' && Boolean(value.trim());
const hasFields = row => Object.entries(row).some(([key,value]) => key !== 'id' && filled(value));
const join = values => values.filter(filled).join(' | ');
const words = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'word'}) : null;

let resumeFontBytes;
async function loadResumeFont() {
  if (!resumeFontBytes) {
    const asset = (import.meta.env?.BASE_URL || '/') + 'fonts/noto-sans-sc-resume.ttf';
    const response = await fetch(asset);
    if (!response.ok) throw new Error('Resume PDF font is unavailable');
    resumeFontBytes = await response.arrayBuffer();
  }
  return resumeFontBytes;
}

function wrapParagraph(text, maxWidth, width) {
  const lines = [];
  let line = '';
  const segments = words ? words.segment(text) : Array.from(text,segment=>({segment}));
  for (const {segment} of segments) {
    if (width(line + segment) <= maxWidth) {
      line += segment;
      continue;
    }
    if (line.trim()) lines.push(line.trimEnd());
    line = segment.trimStart();
    if (width(line) <= maxWidth) continue;

    // A long URL or compound word gets the same precise wrapping as ordinary text.
    let fragment = '';
    for (const character of line) {
      if (fragment && width(fragment + character) > maxWidth) {
        lines.push(fragment);
        fragment = '';
      }
      fragment += character;
    }
    line = fragment;
  }
  lines.push(line.trimEnd());
  return lines;
}

/** Generate downloadable, selectable text on A4 from the current resume fields. */
export async function createResumePdf(resume, language = 'zh') {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // The bundled TTF pads glyph data to even offsets, as required by fontkit's short loca table.
  const font = await pdf.embedFont(await loadResumeFont(), {subset:true, features:{liga:false, clig:false}});
  const label = text => language === 'en' ? english[text] : text;
  const characters = new Set(font.getCharacterSet());
  const missing = characters.has(0xfffd) ? '\uFFFD' : '?';
  const textValue = value => Array.from(value.replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/\t/g,' '), character =>
    character === '\n' || characters.has(character.codePointAt(0)) ? character : missing).join('');
  const measure = (value, style) => font.widthOfTextAtSize(value, style.size);
  let page;
  let cursor;

  function ensureSpace(height) {
    if (!page || cursor - height < bottomMargin) {
      page = pdf.addPage(PageSizes.A4);
      cursor = pageHeight - margin;
    }
  }

  function drawLine(text, style, x) {
    if (text) page.drawText(text, {x, y:cursor - style.size, font, size:style.size, color:style.color || ink});
  }

  function paragraph(value, style = body, bullet = false) {
    if (!filled(value)) return;
    const indent = bullet ? 13 : 0;
    const width = text => measure(text, style);
    let firstLine = true;
    for (const row of textValue(value).trim().split('\n')) {
      for (const line of wrapParagraph(row, contentWidth - indent, width)) {
        ensureSpace(style.leading);
        if (firstLine && bullet) page.drawCircle({x:margin + 4,y:cursor - style.size + 3,size:1.5,color:ink});
        drawLine(line, style, margin + indent);
        cursor -= style.leading;
        firstLine = false;
      }
    }
  }

  function section(title) {
    ensureSpace(12 + heading.leading + 9 + body.leading * 2);
    if (cursor < pageHeight - margin) cursor -= 12;
    paragraph(label(title), heading);
    page.drawLine({start:{x:margin,y:cursor},end:{x:pageWidth-margin,y:cursor},color:blue,thickness:1});
    cursor -= 8;
  }

  function educationHeader(school, dates) {
    if (!filled(school) || !filled(dates)) {
      paragraph(school, entry);
      paragraph(dates, compact);
      return;
    }
    const schoolLine = textValue(school.trim());
    const dateLine = textValue(dates.trim());
    const dateWidth = measure(dateLine, compact);
    if (/\n/.test(schoolLine + dateLine) || measure(schoolLine, entry) + dateWidth + 14 > contentWidth) {
      paragraph(school, entry);
      paragraph(dates, compact);
      return;
    }
    drawLine(schoolLine, entry, margin);
    drawLine(dateLine, compact, pageWidth - margin - dateWidth);
    cursor -= entry.leading;
  }

  ensureSpace(body.leading);
  const education = resume.education.filter(hasFields);
  const projects = resume.projects.filter(hasFields);
  const skills = [resume.skills,resume.languages,resume.certifications].filter(filled);
  const connector = language === 'en' ? ': ' : '：';
  paragraph(resume.name, name);
  if (filled(resume.target)) paragraph(label('求职意向') + connector + resume.target, target);
  paragraph(join([resume.phone,resume.email,resume.portfolio]), compact);

  if (education.length) {
    section('教育背景');
    for (const [index,row] of education.entries()) {
      ensureSpace(entry.leading + body.leading + (index ? 4 : 0));
      if (index && cursor < pageHeight - margin) cursor -= 4;
      educationHeader(row.school,row.dates);
      paragraph(join([row.degree,row.major]));
      for (const detail of (row.details || '').split(/\r?\n/)) paragraph(detail, body, true);
    }
  }
  if (projects.length) {
    section('项目');
    for (const [index,row] of projects.entries()) {
      ensureSpace(entry.leading + body.leading + (index ? 4 : 0));
      if (index && cursor < pageHeight - margin) cursor -= 4;
      paragraph(row.title, entry);
      for (const item of [row.goal,row.contribution,row.result]) paragraph(item, body, true);
    }
  }
  if (skills.length) {
    section('技能');
    for (const skill of skills) paragraph(skill, body, true);
  }
  if (filled(resume.summary)) {
    section('个人简介');
    paragraph(resume.summary);
  }
  pdf.setTitle(filled(resume.name) ? resume.name.trim() : label('我的简历'));
  pdf.setLanguage(language === 'en' ? 'en' : 'zh-CN');
  return pdf.save();
}
