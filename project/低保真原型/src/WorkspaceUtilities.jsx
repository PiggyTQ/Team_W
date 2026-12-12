import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { displayText } from './i18n/render';
import './sidebar-account-menu.css';

export default function WorkspaceUtilities({ avatar, name, email, children }) {
  const disclosure = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const identityId = useId();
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
      if (!anchor.width || anchor.bottom <= viewportTop || anchor.top >= viewportBottom ||
          anchor.right <= viewportLeft || anchor.left >= viewportRight) {
        details.open = false;
        return;
      }
      const edge = 8;
      menu.style.maxWidth = `${Math.max(0, viewportRight - viewportLeft - 2 * edge)}px`;
      const compact=details.closest('#workspace-sidebar')?.dataset.collapsed==='true' &&
        window.matchMedia('(min-width:721px)').matches;
      const width=menu.getBoundingClientRect().width;
      const toRight=compact && anchor.right+edge+width<=viewportRight-edge;
      const above=anchor.top-viewportTop-2*edge;
      const below=viewportBottom-anchor.bottom-2*edge;
      const openAbove=above>=below;
      const room=toRight?viewportBottom-viewportTop-2*edge:Math.max(above,below);
      menu.style.maxHeight=Math.max(0,room)+'px';
      const height=menu.getBoundingClientRect().height;
      const left=toRight?anchor.right+edge:Math.max(viewportLeft+edge,Math.min(anchor.left,viewportRight-edge-width));
      const top=toRight?Math.max(viewportTop+edge,Math.min(anchor.bottom-height,viewportBottom-height-edge)):
        openAbove?anchor.top-edge-height:anchor.bottom+edge;
      Object.assign(menu.style, {
        top: `${top}px`,
        left: `${left}px`,
      });
    };
    document.addEventListener('pointerdown', dismissOutside);
    if (supportsPopover) menu.showPopover();
    positionMenu();
    const observer=new ResizeObserver(positionMenu);
    observer.observe(trigger.current);
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, true);
    viewport?.addEventListener('resize', positionMenu);
    viewport?.addEventListener('scroll', positionMenu);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', dismissOutside);
      if (supportsPopover && menu.matches(':popover-open')) menu.hidePopover();
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu, true);
      viewport?.removeEventListener('resize', positionMenu);
      viewport?.removeEventListener('scroll', positionMenu);
    };
  }, [expanded]);

  const accountLabel=displayText('账户与工具');
  return <details ref={disclosure} className="workspace-utilities sidebar-account-menu"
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
    <summary ref={trigger} aria-label={accountLabel} aria-describedby={identityId} title={accountLabel}>
      <span className="workspace-account-avatar">{avatar}</span>
      <span className="account-menu-identity" id={identityId}>
        <strong translate="no">{name || accountLabel}</strong>
        {email&&<small translate="no" title={email}>{email}</small>}
      </span>
      <svg className="account-menu-chevron" viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
        <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </summary>
    <div ref={panel} className="header-right" popover="manual" onClick={event => {
      if (event.target.closest('button, a')) disclosure.current.open = false;
    }}>{children}</div>
  </details>;
}
