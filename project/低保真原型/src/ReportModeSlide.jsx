import React from 'react';
import useHorizontalPaneSlide from './useHorizontalPaneSlide';

const modes = ['report', 'resume'];

export default function ReportModeSlide({mode, report, resume}) {
  const {stage, panels, panes, direction} = useHorizontalPaneSlide(mode, modes, 'report-mode-slide');

  return <div ref={stage} className="report-mode-stage horizontal-pane-stage" data-page-reveal-group=""
    data-report-slide={direction} data-pane-sliding={direction ? '' : undefined}>
    {modes.filter(id => panes.includes(id)).map(id => <div key={id}
      ref={element => { panels.current[id] = element; }} className="report-mode-pane" data-page-reveal-group=""
      data-report-mode={id} data-slide-pane="" inert={id !== mode} aria-hidden={id !== mode || undefined}>
      {id === 'report' ? report : resume}
    </div>)}
  </div>;
}
