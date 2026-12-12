import React, {useEffect, useLayoutEffect, useRef} from 'react';
import AssistantSymbol from './AssistantSymbols';
import CheeseAvatar from './CheeseAvatar';
import './chee-sidebar.css';

export default function CheeSidebar({id='chee-quick-panel', children, onClose, onExpand, triggerRef, contextLabel, language}) {
  const panel = useRef(null);
  const title = useRef(null);
  const english = language === 'en';
  const closeLabel = english ? 'Close Chee' : '关闭 Chee';
  const expandLabel = english ? 'Open in AI workspace' : '在 AI 工作台展开';

  useLayoutEffect(() => {
    const dialog = panel.current;
    const trigger = triggerRef?.current || document.activeElement;
    const wide = window.matchMedia('(min-width: 1024px)');
    const viewport = window.visualViewport;

    function fitKeyboard() {
      if (!viewport || wide.matches) return;
      dialog.style.setProperty('--chee-visible-height', viewport.height + 'px');
      dialog.style.setProperty('--chee-visible-top', viewport.offsetTop + 'px');
    }

    function display() {
      const previous = dialog.contains(document.activeElement) ? document.activeElement : null;
      if (dialog.open) dialog.close();
      if (wide.matches) dialog.show();
      else dialog.showModal();
      fitKeyboard();
      (previous || title.current)?.focus({preventScroll:true});
    }

    display();
    wide.addEventListener('change', display);
    viewport?.addEventListener('resize', fitKeyboard);
    viewport?.addEventListener('scroll', fitKeyboard);
    return () => {
      wide.removeEventListener('change', display);
      viewport?.removeEventListener('resize', fitKeyboard);
      viewport?.removeEventListener('scroll', fitKeyboard);
      dialog.close();
      const returnTo = trigger?.isConnected && trigger.getClientRects().length
        ? trigger : document.querySelector('.workspace-mobile-nav');
      if (returnTo?.getClientRects().length) returnTo.focus({preventScroll:true});
    };
  }, [triggerRef]);

  useEffect(() => {
    const closeOnEscape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return <dialog ref={panel} id={id} className="drawer cheese-context-drawer cheese-assisted-panel"
    aria-labelledby="chee-sidebar-title" aria-describedby={contextLabel ? 'chee-sidebar-context' : undefined}
    onCancel={event => {event.preventDefault(); onClose();}}>
    <header className="chee-sidebar-header">
      <CheeseAvatar size={26}/>
      <div className="chee-sidebar-heading">
        <h2 ref={title} tabIndex={-1} id="chee-sidebar-title">Chee</h2>
        {contextLabel && <p id="chee-sidebar-context">{contextLabel}</p>}
      </div>
      {onExpand && <button type="button" className="chee-sidebar-expand" onClick={onExpand} aria-label={expandLabel} title={expandLabel}>
        <AssistantSymbol name="external" size={17}/>
      </button>}
      <button type="button" className="chee-sidebar-close" onClick={onClose} aria-label={closeLabel} title={closeLabel}>
        <AssistantSymbol name="close" size={18}/>
      </button>
    </header>
    <div className="chee-sidebar-body">{children}</div>
  </dialog>;
}
