import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5331';
const output=process.env.CAREER_CHECK_OUTPUT;
const browser=await chromium.launch({channel:'msedge'});
const context=await browser.newContext({viewport:{width:1440,height:980},reducedMotion:'reduce'});
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const capture=async name=>{
 if(output){await mkdir(output,{recursive:true});await page.screenshot({path:join(output,name+'.png')});}
};
const btn=name=>page.getByRole('button',{name,exact:true});
const source=[
 '姓名：林舟','电话：13800001111','邮箱：lin@example.test','微信号：lin_survey','求职意向：数据分析师',
 '教育背景','江城大学','本科 2022.09 至今','专业：统计学','相关课程：统计推断、数据可视化',
 '项目','项目名称：校园出行调查','项目目标：分析同学通勤时间与交通方式的关系。',
 '本人贡献：设计问卷，使用 Python 整理匿名回访记录。','成果：完成调查分析报告和三张可视化图表。',
 '技能','Python、SQL、数据可视化','语言能力','英语 B2','证书','数据分析结业证书',
 '个人简介','关注城市出行，擅长用调查数据解释实际问题。'
].join('\n');
try{
 await context.addInitScript(({key,fixture})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture));
  localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));
 },{key:KEY,fixture:scenarioState('PT01')});
 await page.goto(origin+'/reports/resume');
 await page.getByRole('link',{name:'导入简历资料'}).click();
 await page.getByText('粘贴或修改简历原文',{exact:true}).click();
 await page.getByLabel('简历原文',{exact:true}).fill(source);
 await btn('整理成核对表').click();
 const review=page.locator('fieldset.material-review');
 await review.waitFor();
 for(const boxes of ['写入简历联系资料','写入这条教育经历','写入这条经历','写入这个栏目']){
  const group=review.getByRole('checkbox',{name:boxes,exact:true});
  assert.ok(await group.count()>0,boxes);
  for(const box of await group.all())await box.check();
 }
 await page.getByRole('checkbox',{name:'我已核对所选内容，同意写入自己的档案'}).check();
 await btn('确认并保存到档案').click();
 await page.locator('.material-receipt').getByRole('link',{name:'我的简历',exact:true}).click();
 const paper=page.locator('.my-resume-paper');
 await paper.getByText('林舟',{exact:true}).waitFor();
 for(const item of ['数据分析师','13800001111','lin@example.test','lin_survey','江城大学','校园出行调查','Python、SQL','英语 B2','数据分析结业证书','关注城市出行']){
  assert.ok((await paper.innerText()).includes(item),item);
 }
 const edit=()=>btn('编辑简历').click();
 await edit();
 await page.locator('input[name=target]').fill('数据分析实习生');
 await page.locator('textarea[name=summary]').fill('研究城市出行，使用 SQL 和 Python 整理、分析与展示调查结果。');
 await btn('添加项目').click();
 await page.locator('input[name$="-title"]').last().fill('补充访谈');
 await btn('保存修改').first().click();
 await paper.getByText('补充访谈',{exact:true}).waitFor();
 await page.reload();
 await paper.getByText('补充访谈',{exact:true}).waitFor();
 await edit();
 await page.locator('input[name=name]').fill('未保存姓名');
 await btn('取消编辑').first().click();
 await paper.getByText('林舟',{exact:true}).waitFor();
 await edit();
 await page.getByRole('button',{name:/移除.*项目经历 2/}).click();
 await btn('保存修改').first().click();
 await paper.waitFor();
 assert.doesNotMatch(await paper.innerText(),/补充访谈|未保存姓名/);
 await capture('desktop-zh');
 await btn('英文模板').click();
 await paper.getByRole('heading',{name:'Projects',exact:true}).waitFor();
 await page.reload();
 await paper.getByRole('heading',{name:'Education',exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await capture('mobile-en-template');
 await edit();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await capture('mobile-edit');
 await btn('取消编辑').first().click();
 await page.setViewportSize({width:1440,height:980});
 await page.locator('.resume-versions-link').click();
 await btn('保存简历版本').click();
 await page.locator('.resume-history summary').click();
 await btn('查看 / 打印为 PDF（模拟输出）').click();
 const saved=page.locator('#printable .my-resume-paper');
 await saved.getByRole('heading',{name:'Profile',exact:true}).waitFor();
 assert.match(await saved.innerText(),/研究城市出行，使用 SQL 和 Python/);
 assert.doesNotMatch(await saved.innerText(),/补充访谈/);
 await page.evaluate(()=>localStorage.setItem('career-prototype-language','en'));
 await page.goto(origin+'/reports/resume');
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('heading',{name:'My Resume',exact:true}).waitFor();
 await capture('mobile-en');
 await btn('Edit resume').click();
 await page.locator('.my-resume-form input[name=name]').waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('PASS import, confirmation, autofill, add/remove, cancel, save/reload, template language, 390px and version output.');
}finally{await browser.close();}
