import React, {useEffect, useId, useRef, useState} from 'react';
import {apiRequest, SERVER_AUTH} from './auth-client';
import {createSuggestionsController, personalSignalKey} from './personal-suggestions-controller';
import {suggestionBenefit} from './personal-suggestion-benefits';
import {useLanguage, displayPublicText} from './i18n/render';
import {supplementalActionSuggestions} from '../shared/personal-suggestion-actions';
import ProductIcon from './ProductIcon';
import DisclosureContent from './DisclosureContent';
import {PlanCardPattern} from './PlanDecoration';
import './personal-suggestions.css';

const actionRoute = /^\/(assessment|careers|plan|assistant|learning|career-map|work\/[-a-zA-Z0-9]+)(?=[?#]|$)/;
const visibleCount = 5;

function SuggestionRow({row, link, busy, onDismiss}) {
  const [showBasis, setShowBasis] = useState(false);
  const basisId = useId();
  const titleId = `${basisId}-title`;
  const benefitId = `${basisId}-benefit`;
  const route = row.action?.route;
  const label = displayPublicText(row.action?.label || row.reason);
  const actionCopy = <span className="personal-suggestion-copy">
    <ProductIcon name="pushpin" size={16}/>
    <span className="personal-suggestion-text">
      <span id={titleId}>{label}</span>
      <span id={benefitId} className="personal-suggestion-benefit">{displayPublicText(suggestionBenefit(row.id))}</span>
    </span>
  </span>;

  return <li>
    <div className="personal-suggestion-row">
      {actionRoute.test(route)
        ? React.cloneElement(link(route, <>
          <PlanCardPattern tone="blue"/>
          <span className="plan-wave-cover" aria-hidden="true">
            <span className="plan-wave-content"><PlanCardPattern tone="yellow"/></span>
          </span>
          {actionCopy}
          <ProductIcon name="arrow" size={16}/>
        </>, 'personal-suggestion-action plan-wave-card'), {'aria-labelledby': titleId, 'aria-describedby': benefitId})
        : <span className="personal-suggestion-action">{actionCopy}</span>}
      <div className="personal-suggestion-controls">
        <button type="button" aria-expanded={showBasis} aria-controls={basisId} onClick={() => setShowBasis(!showBasis)}>
          查看建议依据
          <ProductIcon name="chevronDown" size={13}/>
        </button>
        <button type="button" disabled={busy} onClick={onDismiss}>忽略此建议</button>
      </div>
    </div>
    <DisclosureContent id={basisId} open={showBasis} keepMounted>
      <div className="personal-suggestion-basis">
        <p>{displayPublicText(row.reason)}</p>
        {row.refs.map(ref => <small key={`${ref.kind}-${ref.id}`} translate="no">{ref.kind} · {ref.id} · v{ref.version}</small>)}
      </div>
    </DisclosureContent>
  </li>;
}

export default function PersonalSuggestions({owner, workspace, state, link}) {
  useLanguage();
  const [view, setView] = useState({status: 'idle', data: null});
  const controller = useRef(null);
  if (!controller.current) controller.current = createSuggestionsController({request: apiRequest, onChange: setView});
  const signalKey = personalSignalKey(state);
  const ready = workspace.status === 'saved';
  useEffect(() => {
    if (SERVER_AUTH) controller.current.update(owner, signalKey, ready);
  }, [owner, signalKey, ready]);
  useEffect(() => () => controller.current.destroy(), []);

  if (!SERVER_AUTH || !owner) return null;
  if (view.owner !== owner) return <p role="status">正在读取建议…</p>;

  const issued = view.data?.suggestions || [];
  const issuedIds = new Set(issued.map(row => row.id));
  const locallyDismissed = new Set(view.supplementalDismissed);
  const rows = issued.filter(row => !locallyDismissed.has(row.id) && !['dismissed', 'not_relevant'].includes(row.status));
  if (view.data && rows.length < visibleCount) {
    // Older servers can return only the record-specific rows.
    const issuedRoutes = new Set(issued.map(row => row.action?.route));
    const supplemental = supplementalActionSuggestions(view.data.snapshot ?? state)
      .filter(row => !locallyDismissed.has(row.id) && !issuedIds.has(row.id) && !issuedRoutes.has(row.action.route));
    rows.push(...supplemental.slice(0, visibleCount - rows.length));
  }
  const loading = ['idle', 'loading'].includes(view.status);
  const busy = view.status !== 'ready';
  const refreshLabel = displayPublicText('刷新建议');
  const refresh = () => controller.current.update(owner, signalKey, ready, {force: true});
  const dismiss = id => issuedIds.has(id)
    ? controller.current.feedback(id, 'dismissed')
    : controller.current.dismissSupplemental(id);
  const renderRow = row => <SuggestionRow key={row.id} row={row} link={link} busy={busy}
    onDismiss={() => dismiss(row.id)}/>;

  return <section className="personal-suggestions home-complete-board" aria-labelledby="personal-suggestions-title" data-status={view.status}>
    <header>
      <h2 id="personal-suggestions-title" className="workbench-panel-title">行动建议</h2>
      <button type="button" className="personal-suggestion-refresh" aria-label={refreshLabel} title={refreshLabel}
        aria-busy={loading} disabled={!ready || loading || view.status === 'feedback'} onClick={refresh}>
        <ProductIcon name="refresh" size={21}/>
      </button>
    </header>
    {loading && !view.data && <p role="status">正在读取建议…</p>}
    {view.status === 'waiting' && <p role="status">保存记录后更新建议。</p>}
    {view.status === 'error' && <p role="alert">暂时无法更新建议。</p>}
    {view.data && (rows.length
      ? <ul className="personal-suggestion-list">{rows.slice(0, visibleCount).map(renderRow)}</ul>
      : <p role="status">暂无行动建议。</p>)}
    {rows.length > visibleCount && <details className="personal-suggestion-more">
      <summary>查看其余建议<ProductIcon name="chevronDown" size={15}/></summary>
      <ul className="personal-suggestion-list">{rows.slice(visibleCount).map(renderRow)}</ul>
    </details>}
  </section>;
}
