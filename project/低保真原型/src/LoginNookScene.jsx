import React, {useEffect, useRef, useState} from 'react';

/** The login companion is local decoration; it never receives field values. */
export default function LoginNookScene({secret = false, focus, greeting = false, reaction = 0, reactionActive = false, language, onReact, onMotionState, label, activity = 'idle', error = false, authFeedback = null, showLoadingPoster = true, startRendering = true, loadTimeoutMs = 0, onLoadState}) {
  const mount = useRef(null);
  const engine = useRef(null);
  const latest = useRef(null);
  const [status, setStatus] = useState('loading');
  const pose = secret ? 'privacy' : error ? 'attentive' : greeting ? 'greeting' : focus === 'email' ? 'reading'
    : activity === 'rest' ? 'rest' : activity === 'think' ? 'think' : 'idle';
  latest.current = {secret, focus, greeting, reaction, reactionActive, activity, error, authFeedback, language, onMotionState};

  useEffect(() => {
    if (!startRendering) return;
    let disposed = false, failed = false, loadTimer;
    const fail = error => {
      if (disposed || failed) return;
      failed = true;
      clearTimeout(loadTimer);
      if (mount.current) mount.current.dataset.failureReason = error?.message || 'WebGL unavailable';
      console.warn('Cheese companion fallback:', error?.message || 'WebGL unavailable');
      engine.current?.dispose();
      engine.current = null;
      setStatus('fallback');
      latest.current?.onMotionState?.('fallback');
    };
    if (loadTimeoutMs > 0) {
      loadTimer = setTimeout(() => fail(new Error('Companion loading timed out')), loadTimeoutMs);
    }
    import('./login-cheese-engine.js').then(({createLoginCheeseScene}) => {
      if (disposed || failed || !mount.current) return;
      const scene = createLoginCheeseScene(mount.current, latest.current, fail, () => {
        if (disposed || failed) return;
        clearTimeout(loadTimer);
        setStatus('ready');
      });
      if (failed) scene?.dispose();
      else engine.current = scene;
    }).catch(fail);
    return () => {
      disposed = true;
      clearTimeout(loadTimer);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [startRendering, loadTimeoutMs]);

  useEffect(() => {
    onLoadState?.(status);
  }, [onLoadState, status]);

  useEffect(() => {
    engine.current?.update(latest.current);
  }, [secret, focus, greeting, reaction, reactionActive, language, activity, error, authFeedback, onMotionState]);

  function retainInputFocus(event) {
    // A playful tap must not blur a field or end password privacy.
    // Keyboard navigation still focuses and activates this ordinary button.
    if (event.button === 0 && document.activeElement?.matches('.auth-form input')) event.preventDefault();
  }

  const loadingWithoutPoster = status === 'loading' && !showLoadingPoster;
  return <button className="auth-nook-scene" type="button" disabled={loadingWithoutPoster} onPointerDown={retainInputFocus} onClick={onReact} aria-label={label}
    data-renderer={status} data-model="source-articulated-cheese-glb" data-pose={pose} data-secret={secret}>
    <span className="auth-nook-canvas" ref={mount} aria-hidden="true" />
    {status !== 'ready' && !loadingWithoutPoster && <span className="cheese-scene-fallback" aria-hidden="true">
      <img src={secret?'/mascot/privacy.png':'/mascot/cheese-source-poster.png'} alt="" draggable="false" />
    </span>}
  </button>;
}

