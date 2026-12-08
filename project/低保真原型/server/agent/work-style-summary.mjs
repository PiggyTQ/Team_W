import {randomUUID} from 'node:crypto';
import {interestWorkStyles, workStyleSummarySource} from '../../src/interest-quiz-model.js';
import {businessError} from '../business-error.mjs';

function messagesFor(result, language) {
  const choices = interestWorkStyles.map(({id, topic, left, right}) => {
    const {value} = result.workStyles.find(item => item.id === id);
    return {topic: topic[language], preference: value === 0 ? (language === 'en' ? 'No preference' : '无明显偏好') : (value < 0 ? left : right)[language], strength: Math.abs(value)};
  });
  return [
    {role: 'system', content: `Summarize how this person prefers to work from their self-reported choices. Answer in ${language === 'en' ? 'English' : 'Simplified Chinese'}. Write one short paragraph of 2–4 sentences directly to the reader. Connect compatible preferences and acknowledge relevant tradeoffs, without listing answers or treating neutral choices as a preference. Describe tendencies, not demonstrated ability, personality diagnoses or job fit. Use only these choices and do not invent examples or facts. Return a JSON object with only the string field "summary".`},
    {role: 'user', content: JSON.stringify(choices)},
  ];
}

export function createWorkStyleSummaries({db, business, agent, limitProvider}) {
  db.exec(`CREATE TABLE IF NOT EXISTS work_style_summary_grants (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    grant_id TEXT NOT NULL,
    generation INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS work_style_summaries (
    user_id TEXT NOT NULL REFERENCES work_style_summary_grants(user_id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK(language IN ('zh','en')),
    source TEXT,
    summary TEXT,
    PRIMARY KEY(user_id,language)
  );`);
  const grantFor = db.prepare('SELECT grant_id,generation FROM work_style_summary_grants WHERE user_id=?');
  const grantAccess = db.prepare('INSERT INTO work_style_summary_grants(user_id,grant_id) VALUES(?,?) ON CONFLICT DO NOTHING');
  const revokeAccess = db.prepare('DELETE FROM work_style_summary_grants WHERE user_id=?');
  const languagesFor = db.prepare('SELECT language FROM work_style_summaries WHERE user_id=? ORDER BY language');
  const rememberLanguage = db.prepare('INSERT INTO work_style_summaries(user_id,language) VALUES(?,?) ON CONFLICT DO NOTHING');
  const lookup = db.prepare('SELECT summary FROM work_style_summaries WHERE user_id=? AND language=? AND source=?');
  const persist = db.prepare('UPDATE work_style_summaries SET source=?,summary=? WHERE user_id=? AND language=?');
  const nextGeneration = db.prepare('UPDATE work_style_summary_grants SET generation=generation+1 WHERE user_id=?');
  const invalidate = db.prepare('UPDATE work_style_summaries SET source=NULL,summary=NULL WHERE user_id=?');
  const exportSummaries = db.prepare('SELECT language,source,summary FROM work_style_summaries WHERE user_id=? AND summary IS NOT NULL');
  const pending = new Map();
  const queues = new Map();
  let closed = false;

  function currentResult(userId) {
    const result = business.read(userId).state.preferences?.interestAssessment;
    return {result, source: workStyleSummarySource(result)};
  }

  function requireCurrent(userId, grant, source) {
    if (closed) throw businessError('AI_NOT_CONFIGURED', 503);
    const currentGrant = grantFor.get(userId);
    if (currentGrant?.grant_id !== grant.grant_id) throw businessError('WORK_STYLE_CONSENT_REQUIRED', 403);
    const current = currentResult(userId);
    if (currentGrant.generation !== grant.generation || current.source !== source) throw businessError('WORK_STYLE_CHANGED', 409);
    return current.result;
  }

  function generate(userId, language, grant, source) {
    const cached = lookup.get(userId, language, source);
    if (cached?.summary) return Promise.resolve({source, summary: cached.summary});
    const key = JSON.stringify([userId, grant.grant_id, grant.generation, language, source]);
    if (pending.has(key)) return pending.get(key);
    const previous = queues.get(userId);
    const task = (async () => {
      if (previous) await previous.catch(() => {});
      const result = requireCurrent(userId, grant, source);
      limitProvider(userId);
      const {output} = await agent.summarizeWorkStyle(userId, messagesFor(result, language));
      const summary = typeof output?.summary === 'string' ? output.summary.replace(/\s+/g, ' ').trim() : '';
      if (!summary || summary.length > 720) throw businessError('AI_INVALID_RESPONSE', 502);
      requireCurrent(userId, grant, source);
      persist.run(source, summary, userId, language);
      return {source, summary};
    })().finally(() => {
      pending.delete(key);
      if (queues.get(userId) === task) queues.delete(userId);
    });
    pending.set(key, task);
    queues.set(userId, task);
    return task;
  }

  async function respond(userId, input) {
    const {language, enable} = input;
    if (!['zh','en'].includes(language) || Object.keys(input).some(key => !['language','enable'].includes(key)) || (enable !== undefined && enable !== true)) throw businessError('INVALID_REQUEST');
    const capability = agent.capabilities(userId);
    if (!capability.enabled || !agent.summarizeWorkStyle) {
      const denied = capability.unavailableReason === 'AI_ACCESS_DENIED';
      throw businessError(denied ? 'AI_ACCESS_DENIED' : 'AI_NOT_CONFIGURED', denied ? 403 : 503);
    }
    const {source} = currentResult(userId);
    if (!source) throw businessError('WORK_STYLE_RESULT_REQUIRED', 409);
    if (enable) grantAccess.run(userId, randomUUID());
    const grant = grantFor.get(userId);
    if (!grant) throw businessError('WORK_STYLE_CONSENT_REQUIRED', 403);
    rememberLanguage.run(userId, language);
    const response = await generate(userId, language, grant, source);
    requireCurrent(userId, grant, source);
    return response;
  }

  async function workspaceSaved(userId, previousSource) {
    const grant = grantFor.get(userId);
    if (!grant) return;
    const {source} = currentResult(userId);
    if (source === previousSource) return;
    nextGeneration.run(userId);
    invalidate.run(userId);
    if (!source || !agent.capabilities(userId).enabled) return;
    const currentGrant = grantFor.get(userId);
    await Promise.allSettled(languagesFor.all(userId).map(({language}) => generate(userId, language, currentGrant, source)));
  }

  return {
    respond, workspaceSaved,
    isEnabled: userId => !!grantFor.get(userId),
    beforeWorkspaceSave: userId => grantFor.get(userId) ? currentResult(userId).source : null,
    revoke(userId) {revokeAccess.run(userId);return {enabled:false};},
    exportData: userId => ({enabled: !!grantFor.get(userId), summaries: exportSummaries.all(userId)}),
    close() {closed = true;},
  };
}
