import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {checkFormDesign, designFromHtml, FORM_SKILL, formDesign, formEvidence, registrationFlow,
  emptyRegistration, registrationHtml, runFormScenarios} from '../src/registration-practice.js';
import {currentPracticeEvidence, practiceWorksheet, writeWorksheetStep} from '../src/skill-practice-workbook.js';
import {readSkillWork, skillPreparation, updatePracticeTask, writeSkillWork} from '../src/skill-learning-model.js';

const fixture = name => JSON.parse(readFileSync(new URL('../public/practice-projects/accessible-form/1/' + name, import.meta.url)));
const design = formDesign({title:'Campus events', emailLabel:'Email', requiredMessage:'Enter an email address',
  formatMessage:'Use an address with a domain', failureMessage:'Your address is retained. Please retry.',
  required:true, validateFormat:true, retainInput:true, cancelOnEdit:true});

test('configured form runs the frozen project fixture and reports disabled behavior', () => {
  assert.equal(checkFormDesign(design).passed, true);
  assert.deepEqual(runFormScenarios(design,fixture('input/fixture.json').actions), fixture('reference/result.json'));
  assert.deepEqual(checkFormDesign({...design,retainInput:false,cancelOnEdit:false}).issues, ['failure','edited','timeout']);
  assert.deepEqual(checkFormDesign({...design,required:false,formatMessage:''}).issues, ['empty','format']);
});

test('pending requests reject duplicates, ignore an obsolete response and retain input for retry', () => {
  const form = registrationFlow(design);
  const first = form.submit(form.edit(emptyRegistration,'first@example.invalid'));
  assert.equal(form.submit(first),first);
  const second = form.submit(form.edit(first,'second@example.invalid'));
  assert.equal(form.settle(second,first.ticket,'success'),second);
  const failed = form.settle(second,second.ticket,'failure');
  assert.equal(failed.email,'second@example.invalid');
  const retry = form.submit(failed);
  assert.equal(form.settle(retry,retry.ticket,'success').status,'success');
});

test('export preserves settings without treating author text as markup or script', () => {
  const authored = {...design,title:'</title><img src=x>',failureMessage:'</script><script>window.bad=true</script>'};
  const html = registrationHtml(authored,'en');
  assert.deepEqual(designFromHtml(html),authored);
  assert.doesNotMatch(html,/<img src=x>|<script>window\.bad/);
  assert.match(html,/person@example\.invalid/);
});

test('form evidence and the original worksheet coexist, and incomplete settings cannot unlock the skill check', () => {
  const packet = practiceWorksheet(FORM_SKILL,'independent');
  const task = updatePracticeTask({artifact:'',reflection:'',section:'concept'},'independent',{
    ...writeWorksheetStep(packet,{},0,'Original worksheet response')
  }).tasks.independent;
  const work = updatePracticeTask({artifact:task.artifact,reflection:'',section:'concept',tasks:{independent:task}},'independent',{
    artifact:formEvidence(design,'en'),fields:{...task.fields,formRecipe:JSON.stringify(design)},
    check:checkFormDesign(design),reflection:'Checked keyboard focus and failure recovery.',reviewed:true
  });
  const restored = readSkillWork(writeSkillWork(work));
  const saved = restored.tasks.independent;
  assert.equal(saved.fields.answer1,'Original worksheet response');
  assert.equal(currentPracticeEvidence(FORM_SKILL,saved),true);
  assert.equal(skillPreparation({read:true},restored,currentPracticeEvidence(FORM_SKILL,saved)).ready,true);
  assert.equal(currentPracticeEvidence(FORM_SKILL,{...saved,fields:{...saved.fields,formRecipe:'{}'}}),false);
  assert.equal(writeWorksheetStep(packet,saved,0,'Edited response').fields.formRecipe,saved.fields.formRecipe);
});
