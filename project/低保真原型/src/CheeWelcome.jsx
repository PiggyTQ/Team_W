import React from 'react';
import {CheesePose} from './CheeseAvatar';
import {useLanguage} from './i18n/render';

export default function CheeWelcome({prompts = [], onSelect, description, disabled = false}) {
  const english = useLanguage() === 'en';
  const questions = onSelect ? prompts.slice(0, 3) : [];
  const hint = description || (questions.length > 0 && (english
    ? 'Choose a question to edit before sending.'
    : '点选一个问题，可以编辑后再发送。'));

  return <section className="chee-welcome">
    <CheesePose pose="read" width={60} height={60} loading="eager"/>
    <h3>{english ? 'Where would you like to start?' : '想先聊点什么？'}</h3>
    {hint && <p>{hint}</p>}
    {questions.length > 0 && <div className="chee-welcome-prompts">
      {questions.map(question => <button key={question} type="button" disabled={disabled}
        onClick={() => onSelect(question)}>{question}</button>)}
    </div>}
  </section>;
}
