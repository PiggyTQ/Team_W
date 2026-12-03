import React, { useLayoutEffect, useRef, useState } from 'react';
import { displayText } from './i18n/render';

export default function WorkspaceUtilities({ avatar, children }) {
  const disclosure = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    if (!expanded) return;
    const details = disclosure.current;
    const menu = panel.current;
    const viewport = window.visualViewport;
    const supportsPopover = typeof menu.showPopover === 'function';
    const dismissOutside = event => {
      if (!details.contains(event.target)) details.open = false;
    };
    const positionMenu = () => {
      const anchor = trigger.current.getBoundingClientRect();
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportRight = viewportLeft + (viewport?.width ?? window.innerWidth);
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      if (anchor.bottom <= viewportTop || anchor.top >= viewportBottom) {
        details.open = false;
        return;
      }
      const edge = 8;
      const top = anchor.bottom + edge;
      menu.style.maxWidth = `${Math.max(0, viewportRight - viewportLeft - 2 * edge)}px`;
      const width = menu.getBoundingClientRect().width;
      const left = Math.max(viewportLeft + edge, Math.min(anchor.right - width, viewportRight - width - edge));
      Object.assign(menu.style, {
        top: `${top}px`,
        left: `${left}px`,
        maxHeight: `${Math.max(0, viewportBottom - top - edge)}px`,
      });
    };
    document.addEventListener('pointerdown', dismissOutside);
    if (supportsPopover) {
      menu.showPopover();
      positionMenu();
      window.addEventListener('resize', positionMenu);
      window.addEventListener('scroll', positionMenu, true);
      viewport?.addEventListener('resize', positionMenu);
      viewport?.addEventListener('scroll', positionMenu);
    }
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      if (supportsPopover) {
        if (menu.matches(':popover-open')) menu.hidePopover();
        window.removeEventListener('resize', positionMenu);
        window.removeEventListener('scroll', positionMenu, true);
        viewport?.removeEventListener('resize', positionMenu);
        viewport?.removeEventListener('scroll', positionMenu);
      }
    };
  }, [expanded]);

  return <details ref={disclosure} className="workspace-utilities"
    onToggle={event => {
      if (event.target === event.currentTarget) setExpanded(event.currentTarget.open);
    }}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.open = false;
      trigger.current.focus({ preventScroll: true });
    }}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}>
    <summary ref={trigger} aria-label={displayText('账户与工具')} title={displayText('账户与工具')}>
      <span className="workspace-account-avatar">{avatar}</span>
      <span className="workspace-account-label">账户与工具</span>
    </summary>
    <div ref={panel} className="header-right" popover="manual" onClick={event => {
      if (event.target.closest('button, a')) disclosure.current.open = false;
    }}>{children}</div>
  </details>;
}
