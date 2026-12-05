import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

const iconNames = new Set([
  'arrow', 'arrowBack', 'book', 'brain', 'briefcase', 'check', 'clipboard', 'close',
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

export function ActivityGrid({items, selected, limit, choose, language, t}) {
  const slots = useRef([]);
  return <div className="iq-activities">
    <div className="iq-activity-tray">
      <span>{t('reviewActivities')}</span>
      <div className="iq-activity-slots">{Array.from({length: limit}, (_, index) => {
        const item = items.find(activity => activity.id === selected[index]);
        return <div className="iq-activity-slot" ref={node => {slots.current[index] = node;}} key={index}>
          {item && <button type="button" onClick={() => choose(item.id)} aria-label={item.label[language]} aria-pressed="true" title={item.label[language]}><Emblem item={item}/></button>}
        </div>;
      })}</div>
    </div>
    <div className="iq-activity-grid">{items.map((item, index) => {
      const picked = selected.includes(item.id);
      return <button className="iq-activity" type="button" key={item.id} data-type={item.type} style={{'--index': index}}
        aria-pressed={picked} disabled={!picked && selected.length >= limit} onClick={event => {
          if (!picked) fly(event.currentTarget.querySelector('.iq-emblem'), slots.current[selected.length]);
          choose(item.id);
        }}>
        <Emblem item={item}/><span>{item.label[language]}</span>
        {picked && <span className="iq-activity-check"><InterestIcon name="check"/></span>}
      </button>;
    })}</div>
  </div>;
}

export function StyleSliders({items, values, choose, language, t}) {
  return <div className="iq-style-list">{items.map(({id, left, right}, index) => {
    const value = values[id], position = value ?? 0;
    const side = Math.sign(position);
    const labels = [left[language], right[language]];
    const valueText = side === 0 ? (value === 0 ? t('equal') : undefined) : t(Math.abs(position) === 2 ? 'strong' : 'slight') + ' · ' + labels[side > 0 ? 1 : 0];
    return <div role="group" aria-label={labels.join(' / ')} className="iq-style-row" key={id} data-side={side} style={{'--index': index, '--position': position}}>
      <div className="iq-style-choices">
        <button type="button" aria-pressed={side < 0} onClick={() => choose(id, -2)}>{labels[0]}</button>
        <button type="button" aria-pressed={side > 0} onClick={() => choose(id, 2)}>{labels[1]}</button>
      </div>
      <div className="iq-range">
        <span className="iq-range-track" aria-hidden="true"><i/></span>
        <input type="range" min="-2" max="2" step="1" value={position} onChange={event => choose(id, Number(event.currentTarget.value))}
          onPointerUp={event => choose(id, Number(event.currentTarget.value))}
          aria-label={labels.join(' / ')} aria-valuetext={valueText}/>
      </div>
      <button type="button" className="iq-neutral" aria-pressed={value === 0} onClick={() => choose(id, 0)}>{t('equal')}</button>
    </div>;
  })}</div>;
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

export function PairRound({items, values, choose, language, t, illustrated = false, onAnimating}) {
  const round = useRounds(items, values, onAnimating);
  const {item, index, motion, go, play} = round;
  const collected = useRef(null);
  return <div className="iq-pairs">
    <div className="iq-pair-board">
      {item ? <div className="iq-pair" key={item.id} data-illustrated={illustrated}>
        {item.options.map((option, optionIndex) => <button className="iq-pair-card" type="button" key={optionIndex}
          data-choice={motion === null ? '' : motion === optionIndex ? 'picked' : 'faded'}
          aria-pressed={values[item.id] === optionIndex} aria-disabled={motion !== null} onClick={event => {
            if (motion !== null) return;
            fly(event.currentTarget, collected.current);
            play(optionIndex, () => choose(item.id, optionIndex), event.detail === 0);
          }}>
          <span className="iq-option-marker">{optionIndex === 0 ? 'A' : 'B'}</span>
          <Emblem item={option}/><strong>{option.label[language]}</strong>
          {motion === optionIndex && <span className="iq-pair-check"><InterestIcon name="check"/></span>}
        </button>)}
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
  </div>;
}

function useDrag(onDrop) {
  const origin = useRef(null);
  const [offset, setOffset] = useState(null);
  const clear = () => {origin.current = null; setOffset(null);};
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

export function SkillRound({items, values, choose, language, t, onAnimating}) {
  const round = useRounds(items, values, onAnimating);
  const {item, index, motion, go, play} = round;
  const card = useRef(null), bins = useRef([]);
  const levels = t('skillLevels');

  function rate(value, keyboard = false) {
    if (!item || motion !== null) return;
    fly(card.current, bins.current[value]);
    play(value, () => choose(item.id, value), keyboard);
  }

  const drag = useDrag(event => {
    const bin = document.elementsFromPoint(event.clientX, event.clientY)
      .map(element => element.closest('[data-skill-rating]')).find(Boolean);
    if (bin) rate(Number(bin.dataset.skillRating));
  });

  const style = drag.offset ? {'--drag-x': drag.offset.x + 'px', '--drag-y': drag.offset.y + 'px', '--drag-angle': Math.max(-12, Math.min(12, drag.offset.x / 15)) + 'deg'} : undefined;
  return <div className="iq-skills">
    <div className="iq-conveyor">
      <div className="iq-conveyor-belt" data-moving={motion !== null} aria-hidden="true"/>
      <div className="iq-skill-queue" aria-hidden="true">{items.slice(index + 1, index + 4).map(next => <Emblem key={next.id} item={next}/>)}</div>
      {item ? <div key={item.id} ref={card} className="iq-skill-card" data-dragging={!!drag.offset} data-rated={motion !== null} style={style}
        {...(motion === null ? drag.events : {})}>
        <Emblem item={item}/><div><strong>{item.label[language]}</strong><span>{item.description?.[language]}</span></div>
      </div> : <div className="iq-skill-complete iq-recap-copy"><InterestIcon name="check"/><strong>{t('skillReviewTitle')}</strong><p>{t('skillReviewHelp')}</p></div>}
    </div>
    <div className="iq-skill-bins">{levels.map((label, rating) => {
      const rated = items.filter(skill => values[skill.id] === rating);
      return <div className="iq-skill-bin-group" key={rating} ref={node => {bins.current[rating] = node;}} data-tone={rating} data-skill-rating={rating}>
        {item ? <button type="button" className="iq-skill-bin" aria-pressed={values[item.id] === rating} aria-disabled={motion !== null} onClick={event => rate(rating, event.detail === 0)}>{label}</button> : <span className="iq-skill-bin">{label}</span>}
        <div className="iq-bin-items">{rated.map(skill => <button key={skill.id} type="button" aria-label={skill.label[language]} title={skill.label[language]}
          onClick={event => go(items.indexOf(skill), event.detail === 0)}><Emblem item={skill}/></button>)}</div>
      </div>;
    })}</div>
    <RoundControls round={round} items={items} values={values} t={t}/>
  </div>;
}

function SceneArt({item}) {
  return <span className="iq-scene-art" aria-hidden="true">
    <svg viewBox="0 0 220 155" fill="none"><path d="M6 139 83 62l40 40 40-40 51 51M15 151h191M47 24h126M75 13v106M149 18v101" stroke="currentColor" strokeWidth="1"/><circle cx="110" cy="77" r="57" stroke="currentColor" strokeWidth="1"/><circle cx="110" cy="77" r="73" stroke="currentColor" strokeDasharray="2 7" strokeWidth="1"/><circle cx="178" cy="36" r="4" fill="currentColor"/><circle cx="49" cy="106" r="5" fill="currentColor"/></svg>
    <Emblem item={item}/>
  </span>;
}

export function SceneRound({items, values, choose, language, t, onReview}) {
  const round = useRounds(items, values);
  const {item, index, motion, go, play} = round;
  const card = useRef(null), collection = useRef(null);
  const [departure, setDeparture] = useState(null);
  const reviewing = !item;
  useLayoutEffect(() => onReview(reviewing), [onReview, reviewing]);

  function decide(like, keyboard = false, offset = null) {
    if (!item || motion !== null) return;
    if (like) fly(card.current?.querySelector('.iq-emblem'), collection.current);
    setDeparture(offset);
    play(like ? 'like' : 'skip', () => choose(item.id, like), keyboard);
  }

  const drag = useDrag((event, offset) => {
    if (Math.abs(offset.x) >= 52) decide(offset.x > 0, false, offset);
  });
  const offset = drag.offset || (motion ? departure : null);
  const preview = offset && Math.abs(offset.x) > 24 ? offset.x > 0 ? 'like' : 'skip' : '';
  const style = offset ? {'--drag-x': offset.x + 'px', '--drag-y': offset.y * .38 + 'px', '--drag-angle': Math.max(-22, Math.min(22, offset.x / 8)) + 'deg'} : undefined;

  return item ? <div className="iq-scenes">
    <div className="iq-scene-deck">
      <button type="button" className="iq-scene-action iq-skip" aria-disabled={motion !== null} onClick={event => decide(false, event.detail === 0)}><InterestIcon name="close"/><span>{t('skip')}</span></button>
      <div className="iq-scene-stack">
        {items[index + 1] && <div className="iq-scene-shadow" data-type={items[index + 1].type} aria-hidden="true"/>}
        <div key={item.id} className="iq-scene-card" data-type={item.type} data-dragging={!!drag.offset} data-flight={motion || ''} ref={card} style={style} {...(motion === null ? drag.events : {})}>
          <SceneArt item={item}/>
          <strong>{item.label[language]}</strong>
          {(motion || preview) && <span className="iq-swipe-stamp" data-action={motion || preview}><InterestIcon name={(motion || preview) === 'like' ? 'heart' : 'close'}/></span>}
        </div>
      </div>
      <button type="button" className="iq-scene-action iq-like" aria-disabled={motion !== null} onClick={event => decide(true, event.detail === 0)}><InterestIcon name="heart"/><span>{t('like')}</span></button>
    </div>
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
        <SceneArt item={scene}/><span>{scene.label[language]}</span>
        {values[scene.id] && <InterestIcon name="check"/>}
      </button>)}
    </div>
  </div>;
}
