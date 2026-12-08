import React, {useEffect, useId, useRef, useState} from 'react';
import ControlIcon from './ControlIcon';

export default function ResumeHoverPreview() {
  const [expanded, setExpanded] = useState(false);
  const anchor = useRef(null);
  const surface = useRef(null);
  const previewId = useId();

  useEffect(() => {
    if (!expanded) return;
    const dismissWithKey = event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        setExpanded(false);
      }
    };
    const dismissOutside = event => {
      if (!surface.current?.contains(event.target)) setExpanded(false);
    };
    document.addEventListener('keydown', dismissWithKey);
    document.addEventListener('pointerdown', dismissOutside);
    return () => {
      document.removeEventListener('keydown', dismissWithKey);
      document.removeEventListener('pointerdown', dismissOutside);
    };
  }, [expanded]);

  const activate = event => {
    if (event.detail > 0 && event.nativeEvent.pointerType === 'mouse') {
      setExpanded(true);
      return;
    }
    // On a narrow touch screen, bring the attachment point above the fixed flow controls.
    if (!expanded && event.nativeEvent.pointerType === 'touch' && anchor.current.getBoundingClientRect().top > innerHeight * .38) {
      anchor.current.scrollIntoView({block: 'start'});
    }
    setExpanded(!expanded);
  };

  return <div className="resume-hover-anchor" ref={anchor}>
    <div className="resume-hover-preview" ref={surface} data-expanded={expanded}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setExpanded(true); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setExpanded(false); }}>
      <button type="button" className="resume-hover-trigger" data-button-motion="off"
        aria-expanded={expanded} aria-controls={previewId} onClick={activate}
        onBlur={() => { if (!surface.current?.matches(':hover')) setExpanded(false); }}>
        <ControlIcon name="file" size={25} accent={false}/>
        <span>成稿预览</span>
      </button>
      <div className="resume-hover-placeholders" id={previewId} role="img" aria-label="简历成稿布局占位" aria-hidden={!expanded}>
        <span/><span/><span/><span/>
      </div>
    </div>
  </div>;
}
