import React, {useCallback, useEffect, useRef, useState} from 'react';
import {apiRequest, SERVER_AUTH} from './auth-client';
import {workStyleSummarySource} from './interest-quiz-model';

const endpoint = '/api/reports/work-style-summary';
const statusCopy = {
  loading: '正在生成工作风格总结…',
  consent: '启用后，已保存的工作风格选项会发送给 DeepSeek。以后保存有变化的答复时，总结会自动更新。',
  changed: '工作风格答复有变化，请刷新页面后重试。',
  error: '暂时无法生成工作风格总结，请重试。',
  disableError: '关闭未确认，请重试。',
  unavailable: '当前无法使用工作风格 AI 总结。',
  offline: '离线演示无法生成工作风格总结。',
};

function WorkStyleRequest({source, language, active, available}) {
  const [view, setView] = useState({status: available ? 'loading' : 'offline', enabled: false});
  const currentRequest = useRef(null);
  const run = useCallback(action => {
    currentRequest.current?.controller.abort();
    const controller = new AbortController();
    currentRequest.current = {action, controller};
    setView(previous => ({status: 'loading', enabled: previous.enabled}));
    const options = action === 'disable'
      ? {method: 'DELETE', data: {}}
      : {data: action === 'enable' ? {language, enable: true} : {language}};

    apiRequest(endpoint, {...options, signal: controller.signal}).then(response => {
      if (controller.signal.aborted) return;
      if (action === 'disable') {
        setView({status: 'consent', enabled: false});
      } else if (response.source === source && typeof response.summary === 'string' && response.summary.trim()) {
        setView({status: 'ready', enabled: true, summary: response.summary});
      } else {
        setView({status: 'changed', enabled: true});
      }
    }).catch(error => {
      if (controller.signal.aborted) return;
      setView(previous => {
        if (action === 'disable') return {status: 'disableError', enabled: true};
        if (error.code === 'WORK_STYLE_CONSENT_REQUIRED') return {status: 'consent', enabled: false};
        const enabled = error.fields?.workStyleEnabled === true || previous.enabled;
        if (error.status === 401 || error.status === 403 || error.code === 'AI_NOT_CONFIGURED') {
          return {status: 'unavailable', enabled};
        }
        return {status: error.status === 409 ? 'changed' : 'error', enabled: enabled || action === 'enable'};
      });
    }).finally(() => {
      if (currentRequest.current?.controller === controller) currentRequest.current = null;
    });
    return controller;
  }, [language, source]);

  useEffect(() => () => currentRequest.current?.controller.abort(), []);
  useEffect(() => {
    if (!available || !active || (currentRequest.current && currentRequest.current.action !== 'read')) return;
    const controller = run('read');
    return () => controller.abort();
  }, [active, available, run]);

  return <div className="report-work-style-summary">
    <p role="status" translate={view.status === 'ready' ? 'no' : undefined}>
      {view.status === 'ready' ? view.summary : statusCopy[view.status]}
    </p>
    <div className="report-work-style-actions">
      {view.status === 'consent' && <button type="button" onClick={() => run('enable')}>启用 AI 总结</button>}
      {['error', 'changed'].includes(view.status) && <button type="button" onClick={() => run('read')}>重试</button>}
      {view.enabled && view.status !== 'loading' && <button type="button" className="report-work-style-disable"
        onClick={() => run('disable')}>{view.status === 'disableError' ? '重试关闭 AI 总结' : '关闭 AI 总结'}</button>}
    </div>
  </div>;
}

export default function ReportWorkStyleSummary({result, language, active, accountId}) {
  const source = workStyleSummarySource(result);
  return <WorkStyleRequest key={JSON.stringify([accountId, language, source])}
    {...{source, language, active}} available={SERVER_AUTH && Boolean(accountId && source)}/>;
}
