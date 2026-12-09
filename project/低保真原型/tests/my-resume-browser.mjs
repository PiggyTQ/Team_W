import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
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
const capture=async(name,element=page)=>{
 if(output){await mkdir(output,{recursive:true});await element.screenshot({path:join(output,name+'.png')});}
};
const btn=name=>page.getByRole('button',{name,exact:true});
const resumeTab='/reports?tab='+encodeURIComponent('岗位简历');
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
  window.print=()=>{throw new Error('Resume download should not invoke browser printing');};
 },{key:KEY,fixture:scenarioState('PT01')});
 await page.goto(origin+resumeTab);
 const form=page.locator('.resume-tab-form .my-resume-form');
 await form.waitFor();
 const downloadButton=page.getByRole('button',{name:'下载我的简历',exact:true});
 await downloadButton.click();
 await page.getByRole('alert').getByText('请先填写简历内容再下载。',{exact:true}).waitFor();
 assert.deepEqual(await form.getByRole('heading').allTextContents(),['基本信息','教育背景','项目','技能','个人简介']);
 assert.equal(await page.getByRole('button',{name:'成稿预览',exact:true}).count(),0);
 await capture('embedded-empty-desktop');
 await page.setViewportSize({width:2560,height:1560});
 const card=await form.boundingBox();
 const name=await form.locator('input[name=name]').boundingBox();
 const target=await form.locator('input[name=target]').boundingBox();
 assert.ok(card.width<=870&&card.width>=800);
 assert.ok(Math.abs(name.width-target.width)<1&&name.y===target.y&&target.x>name.x);
 assert.ok((await form.locator('textarea[name=skills]').boundingBox()).height>=110);
 await capture('embedded-form-desktop',form);
 await page.setViewportSize({width:1440,height:980});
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
 await page.locator('.material-receipt').getByRole('link',{name:'我的简历',exact:true}).waitFor();
 await page.goto(origin+resumeTab);
 assert.equal(await form.locator('input[name=name]').inputValue(),'林舟');
 assert.equal(await form.locator('input[name=target]').inputValue(),'数据分析师');
 await form.locator('textarea[name=summary]').fill('已在岗位简历编辑');
 const current=page.url();
 const stored=await page.evaluate(key=>localStorage.getItem(key),KEY);
 const [pdf]=await Promise.all([page.waitForEvent('download'),downloadButton.click()]);
 assert.equal(pdf.suggestedFilename(),'我的简历.pdf');
 assert.equal((await readFile(await pdf.path())).subarray(0,5).toString(),'%PDF-');
 assert.equal(page.url(),current);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),KEY),stored);
 assert.equal(await form.locator('textarea[name=summary]').inputValue(),'已在岗位简历编辑');
 await form.getByRole('button',{name:'保存修改',exact:true}).click();
 await form.getByText('修改已保存',{exact:true}).waitFor();
 await form.locator('input[name=name]').fill('取消测试');
 await form.getByRole('button',{name:'取消编辑',exact:true}).click();
 assert.equal(await form.locator('input[name=name]').inputValue(),'林舟');
 await page.locator('.resume-tab-form .my-resume-link').click();
 const paper=page.locator('.my-resume-paper');
 await paper.getByText('林舟',{exact:true}).waitFor();
 for(const item of ['数据分析师','13800001111','lin@example.test','lin_survey','江城大学','校园出行调查','Python、SQL','英语 B2','数据分析结业证书','已在岗位简历编辑']){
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
 await page.goto(origin+resumeTab+'&resumeSection=education');
 const education=form.locator('[data-resume-section=education]');
 await education.waitFor();
 await page.waitForFunction(()=>document.activeElement?.dataset.resumeSection==='education');
 assert.deepEqual(await form.getByRole('heading').allTextContents(),['Personal details','Education','Projects','Skills','Profile']);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await capture('embedded-mobile-en');
 assert.deepEqual(errors,[]);
 console.log('PASS import, autofill, current-draft PDF download, add/remove, cancel, save/reload, template language, 390px and version output.');
}finally{await browser.close();}
