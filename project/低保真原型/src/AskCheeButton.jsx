import React, {forwardRef} from 'react';
import CheeseAvatar from './CheeseAvatar';
import {useLanguage} from './i18n/render';
import './chee-entry.css';

const AskCheeButton = forwardRef(function AskCheeButton({expanded=false, controls='chee-quick-panel', children, ...props}, ref) {
  const en = useLanguage() === 'en';
  return <button type="button" ref={ref} className="chee-ask-button" data-chee-ask=""
    data-i18n="off" aria-expanded={expanded} aria-controls={controls} {...props}>
    <CheeseAvatar size={24}/><span>{children ?? (en ? 'Ask Chee' : '问 Chee')}</span>
  </button>;
});

export default AskCheeButton;
