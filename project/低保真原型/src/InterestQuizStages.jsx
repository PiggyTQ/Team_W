import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import ActivityCardArt, {ActivityBackArt} from './ActivityCardArt';
import {taskCardCopy} from './i18n/interest-task-copy';

const iconNames = new Set([
  'arrow', 'arrowBack', 'bar-chart', 'book', 'brain', 'briefcase', 'check', 'clipboard', 'close',
  'code', 'collaboration', 'compare', 'compass', 'database', 'delivery', 'edit', 'eye',
  'file', 'folder', 'graduation', 'graph', 'grid', 'hand', 'heart', 'lightbulb',
  'pipeline', 'plus', 'route', 'search', 'shield', 'sliders', 'spark', 'target', 'testing', 'user', 'video',
]);
const typeIcons = {R: 'hand', I: 'search', A: 'edit', S: 'collaboration', E: 'target', C: 'clipboard'};
const itemIcons = {
  bolt: 'pipeline', chart: 'graph', chat: 'collaboration', checklist: 'clipboard',
  cube: 'testing', film: 'video', flag: 'target', flask: 'testing', layout: 'grid',
  pencil: 'edit', people: 'user', tools: 'hand',
};
export function InterestIcon({name, type}) {
  const icon = itemIcons[name] || (iconNames.has(name) ? name : typeIcons[type] || 'spark');
  return <span className="iq-icon" style={{'--iq-icon': 'url("/icons/roundline/' + icon + '.svg")'}} aria-hidden="true"/>;
}

function Emblem({item}) {
  return <span className="iq-emblem" data-type={item.type} aria-hidden="true"><InterestIcon name={item.icon} type={item.type}/></span>;
}

function fly(source, destination) {
  if (!source || !destination || !source.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = source.getBoundingClientRect(), to = destination.getBoundingClientRect();
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const chip = source.cloneNode(true);
  chip.inert = true;
  chip.setAttribute('aria-hidden', 'true');
  chip.classList.add('iq-flying');
  Object.assign(chip.style, {left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px', animation: 'none'});
  const scale = Math.min(.46, 38 / from.width);
  source.closest('.interest-quiz').append(chip);
  const animation = chip.animate([
    {transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 0},
    {transform: 'translate(' + x * .35 + 'px, ' + (y * .42 - 24) + 'px) rotate(-15deg) scale(1.07)', opacity: 1, offset: .38},
    {transform: 'translate(' + x + 'px, ' + y + 'px) rotate(0) scale(' + scale + ')', opacity: 0, offset: 1},
  ], {duration: 470, easing: 'cubic-bezier(.3,.62,.36,1)'});
  animation.finished.then(() => chip.remove(), () => chip.remove());
}

const activityEase = 'cubic-bezier(.23,1,.32,1)';
const activityTurn = 'cubic-bezier(.77,0,.175,1)';
const activityDuration = 660;

function flyActivity(source, destination) {
  if (!destination || !source.animate) return;
  const from = source.getBoundingClientRect();
  const to = destination.getBoundingClientRect();
  const x = to.left + (to.width - from.width) / 2 - from.left;
  const y = to.top + (to.height - from.height) / 2 - from.top;
  const scale = Math.min(to.width / from.width, to.height / from.height);
  const overlay = document.createElement('div');
  overlay.className = 'iq-card-flight';
  overlay.dataset.type = source.dataset.type;
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px'});

  const card = document.createElement('div');
  card.className = 'iq-card-flip';
  const face = source.querySelector('.iq-activity-face').cloneNode(true);
  const back = source.querySelector('.iq-card-back').cloneNode(true);
  card.append(face, back);
  overlay.append(card);
  source.closest('.interest-quiz').append(overlay);

  const flight = overlay.animate([
    {transform: 'translateY(2px) scale(.96)', offset: 0, easing: activityEase},
    {transform: 'translateY(-22px) scale(1.055)', offset: .29},
    {transform: 'translateY(-22px) scale(1.055)', offset: .42, easing: activityEase},
    {transform: `translate(${x * .46}px, ${y * .38 - 28}px) rotate(-6deg) scale(1.02)`, offset: .65, easing: activityEase},
    {transform: `translate(${x}px, ${y}px) scale(${scale})`, offset: 1},
  ], {duration: activityDuration, fill: 'both'});
  const flip = card.animate([
    {transform: 'rotateY(0deg)', offset: 0, easing: activityTurn},
    {transform: 'rotateY(180deg)', offset: .28},
    {transform: 'rotateY(180deg)', offset: .41, easing: activityTurn},
    {transform: 'rotateY(360deg)', offset: .6},
    {transform: 'rotateY(360deg)', offset: 1},
  ], {duration: activityDuration, fill: 'both'});

  return {
    finished: flight.finished,
    moved() {
      const current = source.getBoundingClientRect();
      return Math.abs(current.top - from.top) > 1 || Math.abs(current.left - from.left) > 1;
    },
    cancel() {
      overlay.remove();
      flight.cancel();
      flip.cancel();
    },
  };
}

function ActivityFace({item, language, removable = false}) {
  return <span className="iq-activity-face">
    <span className="iq-activity-art"><ActivityCardArt id={item.id}/></span>
    <span className="iq-activity-label">{item.label[language]}</span>
    {removable && <span className="iq-activity-remove"><InterestIcon name="close"/></span>}
  </span>;
}

function ActivityBack({item, language, picked}) {
  return <span className="iq-card-back" aria-hidden="true">
    <ActivityBackArt id={item.id}/>
    <span className="iq-card-back-label">{item.label[language]}</span>
    {picked && <span className="iq-card-back-check"><InterestIcon name="check"/></span>}
  </span>;
}

export function ActivityGrid({items, selected, limit, choose, language, t}) {
  const slots = useRef([]);
  const flights = useRef(new Map());
  const [flying, setFlying] = useState([]);

  useEffect(() => {
    const active = flights.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function cancelFlights() {
      if (!active.size) return;
      active.forEach(flight => flight.cancel());
      active.clear();
      setFlying([]);
    }
    function cancelOnScroll() {
      if ([...active.values()].some(flight => flight.moved())) cancelFlights();
    }
    window.addEventListener('resize', cancelFlights);
    window.addEventListener('scroll', cancelOnScroll, true);
    reduced.addEventListener('change', cancelFlights);
    return () => {
      window.removeEventListener('resize', cancelFlights);
      window.removeEventListener('scroll', cancelOnScroll, true);
      reduced.removeEventListener('change', cancelFlights);
      active.forEach(flight => flight.cancel());
      active.clear();
    };
  }, []);

  function remove(id) {
    flights.current.forEach(flight => flight.cancel());
    flights.current.clear();
    setFlying([]);
    choose(id);
  }

  function select(event, id) {
    if (event.detail > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const flight = flyActivity(event.currentTarget, slots.current[selected.length]);
      if (flight) {
        flights.current.set(id, flight);
        setFlying(previous => [...previous, id]);
        function finish() {
          if (flights.current.get(id) !== flight) return;
          flights.current.delete(id);
          flight.cancel();
          setFlying(previous => previous.filter(item => item !== id));
        }
        flight.finished.then(finish, finish);
      }
    }
    choose(id);
  }

  return <div className="iq-activities">
    <div className="iq-activity-grid" role="group" aria-label={t('activities')}>{items.map(item => {
      const picked = selected.includes(item.id);
      return <button className="iq-activity iq-activity-card" type="button" key={item.id} data-type={item.type} data-flying={flying.includes(item.id)}
        aria-label={item.label[language]} title={picked ? item.label[language] : undefined} aria-pressed={picked} disabled={!picked && selected.length >= limit}
        onClick={event => picked ? remove(item.id) : select(event, item.id)}>
        <ActivityFace item={item} language={language}/>
        <ActivityBack item={item} language={language} picked={picked}/>
      </button>;
    })}</div>
    <section className="iq-activity-tray" aria-labelledby="iq-tray-title">
      <div className="iq-tray-heading">
        <h2 id="iq-tray-title">{t('reviewActivities')}</h2>
        <img src="/mascot/interest-assessment-cheese.webp" width="1056" height="704" alt="" draggable="false"/>
      </div>
      <ol className="iq-activity-slots">{Array.from({length: limit}, (_, index) => {
        const item = items.find(activity => activity.id === selected[index]);
        const inFlight = !!item && flying.includes(item.id);
        return <li className="iq-activity-slot" ref={node => {slots.current[index] = node;}} key={index} data-empty={!item || inFlight}>
          {item ? <button className="iq-activity-card iq-tray-card" type="button" data-type={item.type} data-flying={inFlight} onClick={() => remove(item.id)}
            aria-label={t('removeActivity').replace('{activity}', item.label[language])}>
            <ActivityFace item={item} language={language} removable/>
          </button> : <span className="iq-activity-empty"><InterestIcon name="plus"/>{t('emptyActivitySlot')}</span>}
        </li>;
      })}</ol>
    </section>
  </div>;
}

const workStyleStops = [-2, -1, 0, 1, 2];

export function StyleSliders({items, values, choose, language, t}) {
  return <div className="iq-style-list">{items.map(item =>
    <StyleSlider key={item.id} item={item} value={values[item.id]} choose={choose} language={language} t={t}/>
  )}</div>;
}

function StyleSlider({item: {id, topic, left, right}, value, choose, language, t}) {
  const [landed, setLanded] = useState(false);
  const pendingLanding = useRef(false);
  const position = value ?? 0;
  const side = Math.sign(position);
  const state = value === undefined ? 'unanswered' : side === 0 ? 'equal' : Math.abs(position) === 2 ? 'strong' : 'slight';
  const status = t(state);
  const valueText = side === 0 ? status : status + ' · ' + (side < 0 ? left[language] : right[language]);
  const topicId = 'iq-style-topic-' + id;

  function select(next) {
    if (next === value) return;
    setLanded(false);
    pendingLanding.current = next !== position && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    choose(id, next);
  }

  function celebrateLanding(event) {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform' || !pendingLanding.current) return;
    pendingLanding.current = false;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setLanded(true);
  }

  return <div role="group" aria-labelledby={topicId} className="iq-style-row" data-side={side} data-state={state} style={{'--position': position}}>
    <h2 className="iq-style-topic" id={topicId}>{topic[language]}</h2>
    <div className="iq-style-choices">
      <button type="button" aria-pressed={value === -2} onClick={() => select(-2)}>{left[language]}</button>
      <button type="button" aria-pressed={value === 2} onClick={() => select(2)}>{right[language]}</button>
    </div>
    <div className="iq-range" data-position={position} data-answered={value !== undefined}>
      <span className="iq-range-lane" aria-hidden="true">
        <span className="iq-range-pivot"/>
        <span className="iq-range-visual">
          <span className="iq-range-track"/>
          {workStyleStops.map(stop => <span className="iq-range-point" key={stop} data-stop={stop} data-current={stop === position} style={{'--iq-stop': stop}}/>)}
          <span className="iq-range-thumb" data-landed={landed} onTransitionEnd={celebrateLanding}>
            {landed && <svg className="iq-range-celebration" viewBox="0 0 168 94" fill="none" focusable="false"
              onAnimationEnd={event => {
                if (event.target === event.currentTarget) setLanded(false);
              }}>
              <g className="iq-landing-wing" strokeLinecap="round">
                <path d="M71 67c-8-14-18 3-25-10-7-12-17-2-23-14" stroke="#efa31f" strokeWidth="4.5"/>
                <path d="M74 64c-7-9-6-22-17-28-5-3-11-1-15-8" stroke="#3e75b2" strokeWidth="3.5"/>
                <path d="M69 72c-16-6-20 7-34-1" stroke="#d56778" strokeWidth="3.5"/>
                <path d="m21 24-4-4m5 42-5 2m32-46-2-4" stroke="#b67b1b" strokeWidth="3"/>
              </g>
              <g transform="translate(168 0) scale(-1 1)">
                <g className="iq-landing-wing" strokeLinecap="round">
                  <path d="M71 67c-8-14-18 3-25-10-7-12-17-2-23-14" stroke="#42a18b" strokeWidth="4.5"/>
                  <path d="M74 64c-7-9-6-22-17-28-5-3-11-1-15-8" stroke="#e7a321" strokeWidth="3.5"/>
                  <path d="M69 72c-16-6-20 7-34-1" stroke="#5289c8" strokeWidth="3.5"/>
                  <path d="m21 24-4-4m5 42-5 2m32-46-2-4" stroke="#c0687b" strokeWidth="3"/>
                </g>
              </g>
              <path d="m74 78-7 4m17-2v6m10-8 7 4" stroke="#bd8325" strokeWidth="3" strokeLinecap="round"/>
            </svg>}
            <img src="/brand/chee-favicon.png" width="50" height="50" alt="" draggable="false"/>
          </span>
        </span>
        <span className="iq-range-status">{status}</span>
      </span>
      <input type="range" min="-2" max="2" step="1" value={position} onChange={event => select(Number(event.currentTarget.value))}
        onPointerUp={event => select(Number(event.currentTarget.value))}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          select(position);
        }}
        aria-label={[topic[language], left[language], right[language]].join(' · ')} aria-valuetext={valueText}/>
    </div>
  </div>;
}

function useRounds(items, values, onAnimating) {
  const [index, setIndex] = useState(() => {
    const missing = items.findIndex(item => !Object.hasOwn(values, item.id));
    return missing < 0 ? items.length : missing;
  });
  const [motion, setMotion] = useState(null);
  const animating = motion !== null;
  const timer = useRef(null), focusAfter = useRef(false), focusTarget = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => onAnimating?.(animating), [onAnimating, animating]);
  useLayoutEffect(() => {
    if (focusAfter.current) focusTarget.current?.focus({preventScroll: true});
    focusAfter.current = false;
  }, [index]);

  function go(next, focus = false) {
    if (motion !== null) return;
    if (next < 0 || next > items.length || next === index) return;
    focusAfter.current = focus;
    setIndex(next);
  }

  function play(value, commit, focus) {
    if (timer.current !== null) return;
    commit();
    setMotion(value);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = setTimeout(() => {
      timer.current = null;
      focusAfter.current = focus;
      setIndex(index + 1);
      setMotion(null);
    }, reduce ? 0 : 520);
  }
  return {item: items[index], index, motion, go, play, focusTarget};
}

function RoundControls({round, items, values, t}) {
  const {index, motion, go, focusTarget} = round;
  return <div className="iq-round-controls" ref={focusTarget} tabIndex={-1}>
    <button type="button" onClick={event => go(index - 1, event.detail === 0)} disabled={!index || motion !== null} aria-label={t('previousQuestion')}><InterestIcon name="arrowBack"/></button>
    <span role="status">{Math.min(index + 1, items.length)} / {items.length}</span>
    <button type="button" onClick={event => go(index + 1, event.detail === 0)}
      disabled={index >= items.length || !Object.hasOwn(values, items[index]?.id) || motion !== null} aria-label={t('nextQuestion')}><InterestIcon name="arrow"/></button>
  </div>;
}

export function PairRound({heading, items, values, choose, language, t, onAnimating}) {
  const round = useRounds(items, values, onAnimating);
  const {item, index, motion, go, play} = round;
  const collected = useRef(null);
  return <div className="iq-pairs">
    <div className="iq-task-heading">
      {heading}
      {item && <span className="iq-task-index" aria-hidden="true">{t('taskNumber').replace('{position}', index + 1).replace('{total}', items.length)}</span>}
    </div>
    <div className="iq-pair-board">
      {item ? <div className="iq-pair" key={item.id} data-illustrated="true">
        {item.options.map((option, optionIndex) => {
          const letter = optionIndex === 0 ? 'A' : 'B';
          const [category, description] = taskCardCopy(item.id, optionIndex, language);
          return <button className="iq-pair-card" type="button" key={letter} data-side={letter.toLowerCase()}
            data-choice={motion === null ? '' : motion === optionIndex ? 'picked' : 'faded'}
            aria-pressed={values[item.id] === optionIndex} aria-disabled={motion !== null} onClick={event => {
              if (motion !== null) return;
              fly(event.currentTarget, collected.current);
              play(optionIndex, () => choose(item.id, optionIndex), event.detail === 0);
            }}>
            <span className="iq-task-card-meta"><span className="iq-option-marker">{letter}</span><span className="iq-task-category">{category}</span></span>
            <span className="iq-task-card-copy"><strong>{option.label[language]}</strong><span className="iq-task-description">{description}</span></span>
            <img className="iq-task-card-art" src={'/illustrations/interest-tasks/' + item.id + '-' + letter.toLowerCase() + '.webp'}
              alt="" width="560" height="216" decoding="async" draggable="false"/>
            {(values[item.id] === optionIndex || motion === optionIndex) && <span className="iq-pair-check" aria-hidden="true"><InterestIcon name="check"/></span>}
          </button>;
        })}
        <span className="iq-task-vs" aria-hidden="true">VS</span>
      </div> : <div className="iq-recap-copy"><InterestIcon name="check"/><strong>{t('pairReviewTitle')}</strong><p>{t('pairReviewHelp')}</p></div>}
    </div>
    <RoundControls round={round} items={items} values={values} t={t}/>
    <div className="iq-collection" ref={collected} role="group" aria-label={t('pairChoices')}>
      {items.map((pair, i) => {
        const option = pair.options[values[pair.id]];
        return option && <button type="button" key={pair.id} aria-current={i === index ? 'step' : undefined} title={option.label[language]} aria-label={option.label[language]}
          onClick={event => go(i, event.detail === 0)}><Emblem item={option}/></button>;
      })}
    </div>
    {item && <p className="iq-task-note"><span aria-hidden="true">i</span>{t('taskPreference')}</p>}
  </div>;
}

function useDrag(onDrop, onMove, onClear) {
  const origin = useRef(null);
  const [offset, setOffset] = useState(null);
  const clear = () => {
    origin.current = null;
    setOffset(null);
    onClear?.();
  };
  return {
    offset,
    events: {
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0 || origin.current) return;
        origin.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
        event.currentTarget.setPointerCapture(event.pointerId);
        setOffset({x: 0, y: 0});
      },
      onPointerMove(event) {
        if (origin.current?.id === event.pointerId) {
          setOffset({x: event.clientX - origin.current.x, y: event.clientY - origin.current.y});
          onMove?.(event);
        }
      },
      onPointerUp(event) {
        if (origin.current?.id !== event.pointerId) return;
        const distance = {x: event.clientX - origin.current.x, y: event.clientY - origin.current.y};
        clear();
        onDrop(event, distance);
      },
      onPointerCancel: clear,
      onLostPointerCapture: clear,
    },
  };
}

const skillLevelSymbols = [
  'M12 22v-9m0 2C5 15 3 10 4 4c5 0 8 3 8 7m0 5c6-1 9-5 8-10-5 1-8 3-8 8',
  'm2 9 10-5 10 5-10 5L2 9Zm4 2v5c3 3 9 3 12 0v-5m4-2v7',
  'm5 12 4 4L19 6',
  'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
  'm3 7 5 4 4-7 4 7 5-4-2 12H5L3 7Zm2 12h14',
];

function SkillBasket({rating, label}) {
  return <>
    <svg className="iq-basket-art" viewBox="0 0 208 126" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <ellipse cx="104" cy="119" rx="83" ry="5" fill="var(--skill-outline)" opacity=".16"/>
      <path d="M19 42h170l-10 62q-3 15-18 15H47q-15 0-18-15Z" fill="var(--skill-basket)" stroke="var(--skill-outline)" strokeWidth="2.3"/>
      <path d="M27 65h153l-7 40q-2 8-12 8H48q-9 0-11-8Z" fill="white" opacity=".22"/>
      <path d="M5 39Q17 26 33 26h142q16 0 28 13v8H5Z" fill="var(--skill-outline)" stroke="var(--skill-outline)" strokeWidth="2"/>
      <path d="M13 39q9-9 20-9h142q11 0 20 9" fill="none" stroke="white" opacity=".55" strokeWidth="2.2"/>
      <path d="M12 39h184q7 0 7 7v3q0 7-7 7H12q-7 0-7-7v-3q0-7 7-7Z" fill="var(--skill-lip)" stroke="var(--skill-outline)" strokeWidth="2"/>
      <path d="M51 49c7-24 13-35 30-35h46c17 0 23 11 30 35" fill="none" stroke="var(--skill-outline)" strokeWidth="10" strokeLinecap="round"/>
      <path d="M51 49c7-24 13-35 30-35h46c17 0 23 11 30 35" fill="none" stroke="var(--skill-lip)" strokeWidth="6" strokeLinecap="round"/>
      <rect x="79" y="8" width="50" height="12" rx="5" fill="var(--skill-lip)" stroke="var(--skill-outline)" strokeWidth="2"/>
    </svg>
    <span className="iq-basket-label">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={skillLevelSymbols[rating]}/></svg>
      <span>{label}</span>
    </span>
  </>;
}

function skillRatingAt(event) {
  const bin = document.elementsFromPoint(event.clientX, event.clientY)
    .map(element => element.closest('[data-skill-rating]')).find(Boolean);
  return bin ? Number(bin.dataset.skillRating) : null;
}

export function SkillRound({items, values, choose, language, t, onAnimating}) {
  const round = useRounds(items, values, onAnimating);
  const {item, index, motion, go, play} = round;
  const card = useRef(null), bins = useRef([]);
  const levels = t('skillLevels');
  const [targeted, setTargeted] = useState(null);

  function rate(value, keyboard = false) {
    if (!item || motion !== null) return;
    fly(card.current, bins.current[value]);
    play(value, () => choose(item.id, value), keyboard);
  }

  const drag = useDrag(event => {
    const rating = skillRatingAt(event);
    if (rating !== null) rate(rating);
  }, event => setTargeted(skillRatingAt(event)), () => setTargeted(null));

  const style = drag.offset ? {'--drag-x': drag.offset.x + 'px', '--drag-y': drag.offset.y + 'px', '--drag-angle': Math.max(-12, Math.min(12, drag.offset.x / 15)) + 'deg'} : undefined;
  return <div className="iq-skills">
    <div className="iq-conveyor">
      <img className="iq-conveyor-art" src="/illustrations/interest-skill-conveyor.webp" width="1450" height="327" alt="" decoding="async" draggable="false"/>
      <img className="iq-skill-tracker" src="/illustrations/interest-skill-tracker.webp" width="360" height="380" alt="" decoding="async" draggable="false"/>
      {item ? <div className="iq-skill-lane">
        <div className="iq-skill-queue" aria-hidden="true">{items.slice(index + 1, index + 4).map(next => <div className="iq-skill-preview" key={next.id}>
          <Emblem item={next}/><span className="iq-skill-preview-bars"/>
        </div>)}</div>
        <div key={item.id} ref={card} className="iq-skill-card" data-dragging={!!drag.offset} data-rated={motion !== null} style={style}
          {...(motion === null ? drag.events : {})}>
          <Emblem item={item}/><div><strong>{item.label[language]}</strong><span>{item.description?.[language]}</span></div>
        </div>
      </div> : <div className="iq-skill-complete iq-recap-copy"><InterestIcon name="check"/><strong>{t('skillReviewTitle')}</strong><p>{t('skillReviewHelp')}</p></div>}
    </div>
    <div className="iq-skill-bins">{levels.map((label, rating) => {
      const rated = items.filter(skill => values[skill.id] === rating);
      return <div className="iq-skill-bin-group" key={rating} ref={node => {bins.current[rating] = node;}} data-tone={rating} data-skill-rating={rating} data-targeted={targeted === rating || motion === rating}>
        {item ? <button type="button" className="iq-skill-bin" aria-pressed={values[item.id] === rating} aria-disabled={motion !== null} onClick={event => rate(rating, event.detail === 0)}><SkillBasket rating={rating} label={label}/></button>
          : <div className="iq-skill-bin"><SkillBasket rating={rating} label={label}/></div>}
        <div className="iq-bin-items">{rated.map(skill => <button key={skill.id} type="button" aria-label={skill.label[language]} title={skill.label[language]}
          onClick={event => go(items.indexOf(skill), event.detail === 0)}><Emblem item={skill}/></button>)}</div>
      </div>;
    })}</div>
    <RoundControls round={round} items={items} values={values} t={t}/>
  </div>;
}

const sceneArtwork = id => '/illustrations/interest-scenes/' + id + '.webp';

function SceneArt({item, loading}) {
  return <img className="iq-scene-art" src={sceneArtwork(item.id)} alt="" width="960" height="540"
    loading={loading} decoding="async" draggable="false"/>;
}

export function SceneRound({items, values, choose, language, t, onReview}) {
  const round = useRounds(items, values);
  const {item, index, motion, go, play} = round;
  const card = useRef(null), collection = useRef(null);
  const [departure, setDeparture] = useState(null);
  const reviewing = !item;
  const upcoming = items[index + 1];
  useLayoutEffect(() => onReview(reviewing), [onReview, reviewing]);
  useEffect(() => {
    if (!upcoming) return;
    const image = new Image();
    image.src = sceneArtwork(upcoming.id);
  }, [upcoming]);

  function decide(like, keyboard = false, offset = null) {
    if (!item || motion !== null) return;
    if (like) fly(card.current?.querySelector('.iq-scene-art'), collection.current);
    setDeparture(offset);
    play(like ? 'like' : 'skip', () => choose(item.id, like), keyboard);
  }

  const drag = useDrag((event, offset) => {
    if (Math.abs(offset.x) >= 52) decide(offset.x > 0, false, offset);
  });
  const offset = drag.offset || (motion ? departure : null);
  const preview = offset && Math.abs(offset.x) > 24 ? offset.x > 0 ? 'like' : 'skip' : '';
  const style = offset ? {'--drag-x': offset.x + 'px', '--drag-y': offset.y * .38 + 'px', '--drag-angle': Math.max(-22, Math.min(22, offset.x / 8)) + 'deg'} : undefined;

  return item ? <div className="iq-scenes" data-preview={motion || preview}>
    <div className="iq-scene-deck">
      <button type="button" className="iq-scene-action iq-skip" aria-disabled={motion !== null} onClick={event => decide(false, event.detail === 0)}><InterestIcon name="close"/><span>{t('skip')}</span></button>
      <div className="iq-scene-stack">
        {items.slice(index + 1, index + 3).map(next => <div className="iq-scene-shadow" key={next.id} data-type={next.type} aria-hidden="true"/>)}
        <div key={item.id} className="iq-scene-card" data-type={item.type} data-dragging={!!drag.offset} data-flight={motion || ''} ref={card} style={style} {...(motion === null ? drag.events : {})}>
          <SceneArt item={item}/>
          <strong>{item.label[language]}</strong>
          {(motion || preview) && <span className="iq-swipe-stamp" data-action={motion || preview}><InterestIcon name={(motion || preview) === 'like' ? 'heart' : 'close'}/></span>}
        </div>
      </div>
      <button type="button" className="iq-scene-action iq-like" aria-disabled={motion !== null} onClick={event => decide(true, event.detail === 0)}><InterestIcon name="heart"/><span>{t('like')}</span></button>
    </div>
    <p className="iq-scene-gesture"><span aria-hidden="true">←</span><InterestIcon name="hand"/>{t('sceneGesture')}<span aria-hidden="true">→</span></p>
    <RoundControls round={round} items={items} values={values} t={t}/>
    <div className="iq-collection" ref={collection} role="group" aria-label={t('savedScenes')}>
      {items.map((scene, i) => values[scene.id] === true && <button key={scene.id} type="button" aria-current={index === i ? 'step' : undefined}
        aria-label={scene.label[language]} title={scene.label[language]} onClick={event => go(i, event.detail === 0)}><Emblem item={scene}/></button>)}
    </div>
  </div> : <div className="iq-scene-review" tabIndex={-1} ref={round.focusTarget}>
    <div className="iq-recap-copy"><strong>{t('sceneReviewTitle')}</strong><p>{t('sceneReviewHelp')}</p></div>
    <div className="iq-scene-grid">
      {items.map(scene => <button type="button" className="iq-scene-mini" key={scene.id} data-type={scene.type} aria-pressed={values[scene.id] === true}
        onClick={() => choose(scene.id, !values[scene.id])}>
        <SceneArt item={scene} loading="lazy"/><span>{scene.label[language]}</span>
        {values[scene.id] && <InterestIcon name="check"/>}
      </button>)}
    </div>
  </div>;
}
