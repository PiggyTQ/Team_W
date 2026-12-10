import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import ProductIcon from './ProductIcon';
import {getFormattingLocale, useLanguage} from './i18n/render';
import {isPlanDate} from './plan-budget';
import './localized-date-input.css';

const formats = {date: 'YYYY-MM-DD', month: 'YYYY-MM', time: 'HH:MM'};
const pickerLabels = {date: 'Choose date', month: 'Choose month', time: 'Choose time'};
const pad = number => String(number).padStart(2, '0');
const monthFormat = new Intl.DateTimeFormat('en-US', {month: 'long', timeZone: 'UTC'});
const months = Array.from({length: 12}, (_, index) => ({
  value: pad(index + 1),
  label: monthFormat.format(Date.UTC(2000, index, 1)),
}));
const hours = Array.from({length: 24}, (_, index) => pad(index));
const minutes = Array.from({length: 60}, (_, index) => pad(index));

function validValue(type, value) {
  if (type === 'time') return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (value.startsWith('0000')) return false;
  return type === 'month' ? /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value) : isPlanDate(value);
}

function validationMessage(type, value, required, min, max) {
  if (!value) return required ? 'Enter a value in ' + formats[type] + ' format.' : '';
  if (!validValue(type, value)) return 'Enter a valid value in ' + formats[type] + ' format.';
  if (min && value < min) return 'Choose ' + min + ' or later.';
  if (max && value > max) return 'Choose ' + max + ' or earlier.';
  return '';
}

function splitDate(type, value) {
  if (type === 'time') return value.split(':');
  return value.split('-');
}

function pickStart(type, current, min, max) {
  const today = new Date();
  let initial = type === 'time'
    ? pad(today.getHours()) + ':' + pad(today.getMinutes())
    : [String(today.getFullYear()), pad(today.getMonth() + 1), pad(today.getDate())].slice(0, type === 'month' ? 2 : 3).join('-');
  if (validValue(type, current)) initial = current;
  if (min && initial < min) initial = min;
  if (max && initial > max) initial = max;
  return splitDate(type, initial);
}

function daysInMonth(year, month) {
  for (let day = 31; day >= 28; day--) {
    if (isPlanDate(year + '-' + month + '-' + day)) return day;
  }
  return 31;
}

function DateOptions({type, parts, change}) {
  const [year, month, day] = parts;
  const dayCount = daysInMonth(year, month);
  const changeMonth = (nextYear, nextMonth) => {
    const nextDay = day ? pad(Math.min(Number(day), daysInMonth(nextYear, nextMonth))) : day;
    change([nextYear, nextMonth, nextDay]);
  };
  return <>
    <select aria-label="Month" value={month} onChange={event => changeMonth(year, event.target.value)}>
      {months.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
    {type === 'date' && <select aria-label="Day" value={day} onChange={event => change([year, month, event.target.value])}>
      {Array.from({length: dayCount}, (_, index) => pad(index + 1)).map(item =>
        <option key={item} value={item}>{Number(item)}</option>)}
    </select>}
    <input aria-label="Year" type="text" inputMode="numeric" size="4" maxLength="4" value={year}
      onChange={event => changeMonth(event.target.value, month)}/>
  </>;
}

function TimeOptions({parts, change}) {
  return <>
    <select aria-label="Hour" value={parts[0]} onChange={event => change([event.target.value, parts[1]])}>
      {hours.map(item => <option key={item}>{item}</option>)}
    </select>
    <select aria-label="Minute" value={parts[1]} onChange={event => change([parts[0], event.target.value])}>
      {minutes.map(item => <option key={item}>{item}</option>)}
    </select>
  </>;
}

function EnglishDateInput({type, value, defaultValue, onValueChange, min, max, required, disabled, readOnly, ...props}) {
  const [local, setLocal] = useState(defaultValue ?? '');
  const [editing, setEditing] = useState(null);
  const [showError, setShowError] = useState(false);
  const [parts, setParts] = useState(null);
  const input = useRef(null);
  const picker = useRef(null);
  const id = useId();
  const saved = value ?? local;
  const shown = editing?.base === saved ? editing.text : saved;
  const error = validationMessage(type, shown, required, min, max);
  const chosen = parts ? parts.slice(0, type === 'date' ? 3 : 2).join(type === 'time' ? ':' : '-') : '';
  const pickerError = parts ? validationMessage(type, chosen, true, min, max) : '';
  const canPick = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

  useLayoutEffect(() => { input.current.setCustomValidity(error); }, [error]);

  function update(next) {
    if (next && !validValue(type, next)) {
      setEditing({base: saved, text: next});
      return;
    }
    setEditing(null);
    if (value === undefined) setLocal(next);
    if (next !== saved) onValueChange?.(next);
  }

  function openPicker() {
    if (picker.current.matches(':popover-open')) {
      picker.current.hidePopover();
      return;
    }
    setParts(pickStart(type, shown, min, max));
    picker.current.showPopover();
    const anchor = input.current.getBoundingClientRect();
    const panel = picker.current;
    const width = Math.min(300, window.innerWidth - 24);
    panel.style.width = width + 'px';
    panel.style.left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12)) + 'px';
    window.requestAnimationFrame(() => {
      if (!panel.matches(':popover-open')) return;
      const height = panel.offsetHeight;
      panel.style.top = (anchor.bottom + height + 16 > window.innerHeight
        ? Math.max(12, anchor.top - height - 6)
        : anchor.bottom + 6) + 'px';
      panel.querySelector('select')?.focus();
    });
  }

  function apply() {
    update(chosen);
    picker.current.hidePopover();
    input.current.focus();
  }

  return <span className="localized-date-field">
    <input {...props} ref={input} type="text" data-date-input={type} autoComplete="off" spellCheck={false}
      placeholder={formats[type]} value={shown} required={required} disabled={disabled} readOnly={readOnly}
      aria-invalid={showError && !!error || undefined}
      aria-describedby={[props['aria-describedby'], showError && error && id + '-error'].filter(Boolean).join(' ') || undefined}
      onChange={event => update(event.target.value)}
      onBlur={() => { if (shown) setShowError(true); }}
      onInvalid={event => {
        event.preventDefault();
        setShowError(true);
        input.current.focus();
      }}/>
    {canPick && !readOnly && <button type="button" className="localized-date-toggle"
      aria-label={pickerLabels[type]} aria-controls={id} disabled={disabled} onClick={openPicker}>
      <ProductIcon name={type === 'time' ? 'clock' : 'calendar'} size={17} accent={false}/>
    </button>}
    <span ref={picker} id={id} className="localized-date-picker" role="group" aria-label={pickerLabels[type]} popover="auto" hidden={!canPick}
      onKeyDown={event => {
        if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
          event.preventDefault();
          if (!pickerError) apply();
        }
      }}>
      {parts && <>
        <span className="localized-date-options" data-kind={type}>
          {type === 'time' ? <TimeOptions parts={parts} change={setParts}/> : <DateOptions type={type} parts={parts} change={setParts}/>}
        </span>
        {pickerError && <span className="localized-date-error" role="status">{pickerError}</span>}
        <button type="button" disabled={!!pickerError} onClick={apply}>Apply</button>
      </>}
    </span>
    {showError && error && <span className="localized-date-error" id={id + '-error'} role="alert">{error}</span>}
  </span>;
}

export default function LocalizedDateInput({type = 'date', onValueChange, ...props}) {
  const language = useLanguage();
  if (language === 'en') return <EnglishDateInput type={type} onValueChange={onValueChange} {...props}/>;
  return <input type={type} data-date-input={type} lang={getFormattingLocale()} {...props}
    onChange={onValueChange ? event => onValueChange(event.target.value) : undefined}/>;
}

