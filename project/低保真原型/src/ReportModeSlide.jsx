import React, {useLayoutEffect, useRef} from 'react';
import useHorizontalPaneSlide from './useHorizontalPaneSlide';

const modes = ['report', 'resume'];

export default function ReportModeSlide({mode, children}) {
  const {stage, panels, panes, direction} = useHorizontalPaneSlide(mode, modes, 'report-mode-slide');
  const content = useRef({});

  useLayoutEffect(() => {
    content.current[mode] = children;
    for (const id of modes) {
      if (!panes.includes(id)) delete content.current[id];
    }
  }, [children, mode, panes]);

  return <div ref={stage} className="report-mode-stage horizontal-pane-stage" data-page-reveal-group=""
    data-report-slide={direction} data-pane-sliding={direction ? '' : undefined}>
    {modes.filter(id => panes.includes(id)).map(id => <div key={id}
      ref={element => { panels.current[id] = element; }} data-report-mode={id} data-slide-pane=""
      data-page-reveal-group="" inert={id !== mode} aria-hidden={id !== mode || undefined}>
      {id === mode ? children : content.current[id]}
    </div>)}
  </div>;
}
