/* =====================================================
   three breaths - app.js
   threebreaths.app | 2.0 | june 2026

   2.0 changes:
   - three patterns: box (4:4:4:4), pranayama (4:7:8), coherent (5:5:5:5)
   - seconds-per-beat removed; every beat is one second
   - per-second sound is a soft tonal pip; beat one is the same pip a fifth higher
   - audio and haptic are icon toggles that work mid session
   - circle sits at rest; begin is a separate button beneath it

   2.0.10 changes:
   - download source button retired, along with the client-side
     single-file generator and the offline-copy detection it required.
     the source now lives at github.com/lifebase-io/threebreaths under
     the mit license, linked from the footer. simpler app, same ethos:
     the source you read in devtools is the source that runs.
   ===================================================== */

(function() {
  'use strict';

  /* keep in step with the service worker CACHE_NAME on every deployment */
  var APP_VERSION = '2.0.10';

  /* patterns in real seconds. seconds-per-beat is gone. box runs at 1 second per beat.
     pranayama uses the 4:7:8 timing. */
  var PATTERNS = {
    'box':       { inhale: 4, holdIn: 4, exhale: 4, holdOut: 4 },
    'pranayama': { inhale: 4, holdIn: 7, exhale: 8, holdOut: 0 },
    'coherent':  { inhale: 5, holdIn: 5, exhale: 5, holdOut: 5 }
  };
  var TOTAL_BREATHS = 3;

  var circleEl = document.getElementById('circle');
  var phaseTextEl = document.getElementById('phase-text');
  var countdownEl = document.getElementById('countdown');
  var breathCounterEl = document.getElementById('breath-counter');
  var beginBtn = document.getElementById('begin-btn');
  var completionMsg = document.getElementById('completion-msg');
  var srPhase = document.getElementById('sr-phase');
  var srStatus = document.getElementById('sr-status');
  var toggleAudio = document.getElementById('toggle-audio');
  var toggleHaptic = document.getElementById('toggle-haptic');
  var patternBtns = document.querySelectorAll('.pattern-btn');

  var isRunning = false;
  var sessionTimers = [];
  var countdownInterval = null;
  var audioCtx = null;
  var audioOn = true;
  var hapticOn = true;
  var selectedPattern = 'pranayama';

  /* preferences (localStorage). audio, haptic, and pattern persist.
     migration: any retired pattern id (the old 4-7-8 and custom) falls
     through to the default pattern; the ancient 4-4-6 maps to box. */
  function loadPrefs() {
    try {
      var a = localStorage.getItem('tb-audio');
      if (a !== null) audioOn = a === 'true';
      var h = localStorage.getItem('tb-haptic');
      if (h !== null) hapticOn = h === 'true';
      var p = localStorage.getItem('tb-pattern');
      if (p === '4-4-6') p = 'box';
      if (p && PATTERNS[p]) selectedPattern = p;
    } catch (e) {}
  }
  function savePrefs() {
    try {
      localStorage.setItem('tb-audio', audioOn);
      localStorage.setItem('tb-haptic', hapticOn);
      localStorage.setItem('tb-pattern', selectedPattern);
    } catch (e) {}
  }

  function getActivePattern() { return PATTERNS[selectedPattern]; }

  function setupHapticToggle() {
    if (!('vibrate' in navigator) || !navigator.vibrate) { hapticOn = false; return false; }
    toggleHaptic.style.display = 'flex';
    return true;
  }
  function updateToggleStates() {
    toggleAudio.setAttribute('aria-pressed', String(audioOn));
    toggleAudio.setAttribute('aria-label', audioOn ? 'audio on. press to mute.' : 'audio muted. press to turn on.');
    toggleHaptic.setAttribute('aria-pressed', String(hapticOn));
    toggleHaptic.setAttribute('aria-label', hapticOn ? 'haptics on. press to turn off.' : 'haptics off. press to turn on.');
  }
  function updatePatternStates() {
    patternBtns.forEach(function(btn) {
      var checked = btn.getAttribute('data-pattern') === selectedPattern;
      btn.setAttribute('aria-checked', String(checked));
      btn.tabIndex = checked ? 0 : -1;
    });
  }
  /* lock pattern choice during a breath (wcag 3.2.2). audio + haptic stay live so they can be toggled mid session. */
  function setControlsDisabled(disabled) {
    patternBtns.forEach(function(btn) {
      if (disabled) { btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('tabindex', '-1'); }
      else { btn.removeAttribute('aria-disabled'); }
    });
    if (!disabled) updatePatternStates();
  }

  function announce(el, text) {
    el.textContent = '';
    requestAnimationFrame(function() { requestAnimationFrame(function() { el.textContent = text; }); });
  }

  function setPhaseText(text) { phaseTextEl.textContent = text; if (text) phaseTextEl.classList.add('visible'); else phaseTextEl.classList.remove('visible'); }
  function setCountdownText(text) { countdownEl.textContent = text; if (text) countdownEl.classList.add('visible'); else countdownEl.classList.remove('visible'); }
  function clearCountdown() { if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; } countdownEl.textContent = ''; countdownEl.classList.remove('visible'); }

  function startCountdown(seconds) {
    clearCountdown();
    if (seconds <= 0) return;
    var elapsed = 1;
    setCountdownText(String(elapsed));
    playSecond(true);            /* beat 1 of the phase is the accent */
    countdownInterval = setInterval(function() {
      elapsed++;
      if (elapsed <= seconds) { setCountdownText(String(elapsed)); playSecond(false); }
      else clearCountdown();
    }, 1000);
  }

  /* ── audio: soft tonal pips (sine through lowpass), warm like the bell ── */
  function playPip(freq, peak, dur, withPartial) {
    if (!audioCtx || !audioOn) return;
    var t = audioCtx.currentTime;
    function voice(f, g) {
      var osc = audioCtx.createOscillator();
      var lpf = audioCtx.createBiquadFilter();
      var gain = audioCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      lpf.type = 'lowpass'; lpf.frequency.value = 1700; lpf.Q.value = 0.6;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(g, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(lpf); lpf.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + dur + 0.05);
    }
    voice(freq, peak);
    if (withPartial) voice(freq * 2, peak * 0.28);
  }
  function playSecond(isAccent) {
    if (isAccent) playPip(494, 0.09, 0.20, false);   /* accent: same pip as the others, a perfect fifth up (B4 over E4) */
    else playPip(330, 0.09, 0.20, false);            /* regular second: E4 */
    if (hapticOn && 'vibrate' in navigator) { try { navigator.vibrate(isAccent ? 70 : 40); } catch (e) {} }
  }
  /* completion: descending bell c4 to g3 to c3 (unchanged from production) */
  function playChime() {
    if (!audioCtx || !audioOn) return;
    var t = audioCtx.currentTime;
    var fundamentals = [264, 198, 132];
    var partials = [1, 1.5, 2.0];
    for (var f = 0; f < fundamentals.length; f++) {
      var startTime = t + f * 0.7;
      for (var p = 0; p < partials.length; p++) {
        var osc = audioCtx.createOscillator();
        var lpf = audioCtx.createBiquadFilter();
        var gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.value = fundamentals[f] * partials[p];
        lpf.type = 'lowpass'; lpf.frequency.value = 600; lpf.Q.value = 0.5;
        var pVol = 0.035 / (p + 1);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(pVol, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.0);
        osc.connect(lpf); lpf.connect(gain); gain.connect(audioCtx.destination);
        osc.start(startTime); osc.stop(startTime + 2.0);
      }
    }
  }
  function vibrate(pattern) { if (hapticOn && 'vibrate' in navigator) { try { navigator.vibrate(pattern); } catch (e) {} } }
  function stopVibrate() { if ('vibrate' in navigator) { try { navigator.vibrate(0); } catch (e) {} } }

  function clearCircleTransition() { circleEl.style.transition = ''; }
  function applyInhaleTransition(d) { circleEl.style.transition = 'transform ' + d + 's cubic-bezier(0.4, 0, 0.2, 1), background-color 0.5s ease'; }
  function applyExhaleTransition(d) { circleEl.style.transition = 'transform ' + d + 's cubic-bezier(0.4, 0, 0.2, 1), background-color 0.5s ease, box-shadow 0.3s ease'; }

  function runBreathCycle(breathNum) {
    var p = getActivePattern();
    return new Promise(function(resolve) {
      if (!isRunning) { resolve(); return; }
      breathCounterEl.textContent = 'breath ' + breathNum + ' of ' + TOTAL_BREATHS;
      setPhaseText('breathe in');
      startCountdown(p.inhale);
      announce(srPhase, 'breathe in.');

      circleEl.classList.remove('phase-hold', 'phase-exhale', 'phase-hold-out');
      clearCircleTransition();
      void circleEl.offsetWidth;
      applyInhaleTransition(p.inhale);
      circleEl.classList.add('phase-inhale');

      sessionTimers.push(setTimeout(function() {
        if (!isRunning) { resolve(); return; }
        if (p.holdIn > 0) {
          setPhaseText('hold'); startCountdown(p.holdIn); announce(srPhase, 'hold.');
          circleEl.classList.remove('phase-inhale'); circleEl.classList.add('phase-hold'); clearCircleTransition();
          stopVibrate();
          sessionTimers.push(setTimeout(function() { if (!isRunning) { resolve(); return; } doExhale(); }, p.holdIn * 1000));
        } else { stopVibrate(); doExhale(); }

        function doExhale() {
          setPhaseText('breathe out'); startCountdown(p.exhale); announce(srPhase, 'breathe out.');
          applyExhaleTransition(p.exhale);
          circleEl.classList.remove('phase-inhale', 'phase-hold'); circleEl.classList.add('phase-exhale');
          sessionTimers.push(setTimeout(function() {
            if (!isRunning) { resolve(); return; }
            stopVibrate();
            if (p.holdOut > 0) {
              setPhaseText('hold'); startCountdown(p.holdOut); announce(srPhase, 'hold.');
              circleEl.classList.remove('phase-exhale'); circleEl.classList.add('phase-hold-out'); clearCircleTransition();
              sessionTimers.push(setTimeout(function() { if (!isRunning) { resolve(); return; } finishBreath(); }, p.holdOut * 1000));
            } else { finishBreath(); }
          }, p.exhale * 1000));
        }
        function finishBreath() { announce(srStatus, 'breath ' + breathNum + ' of ' + TOTAL_BREATHS + ' complete.'); resolve(); }
      }, p.inhale * 1000));
    });
  }

  function settleCircle() {
    circleEl.classList.remove('phase-inhale', 'phase-hold', 'phase-exhale', 'phase-hold-out');
    clearCircleTransition();
  }

  function completeSession() {
    isRunning = false;
    clearCountdown(); stopVibrate();
    setControlsDisabled(false);
    settleCircle();
    setPhaseText(''); setCountdownText('');
    breathCounterEl.textContent = '';
    completionMsg.classList.add('visible');
    completionMsg.setAttribute('aria-hidden', 'false');
    announce(srPhase, 'you have taken three breaths. well done.');
    beginBtn.textContent = 'again';
    beginBtn.setAttribute('aria-label', 'begin breathing exercise again');
    playChime();
    vibrate([100, 50, 100]);
    beginBtn.focus();
  }

  function cancelSession() {
    if (!isRunning) return;
    isRunning = false;
    sessionTimers.forEach(function(t) { clearTimeout(t); });
    sessionTimers = [];
    clearCountdown(); stopVibrate();
    setControlsDisabled(false);
    settleCircle();
    setPhaseText(''); setCountdownText('');
    breathCounterEl.textContent = '';
    announce(srPhase, 'session cancelled.');
    beginBtn.textContent = 'begin';
    beginBtn.setAttribute('aria-label', 'begin breathing exercise');
    beginBtn.focus();
  }

  function startSession() {
    if (isRunning) { cancelSession(); return; }
    isRunning = true;
    sessionTimers = [];
    completionMsg.classList.remove('visible');
    completionMsg.setAttribute('aria-hidden', 'true');
    breathCounterEl.textContent = '';

    /* ios audio unlock inside the gesture */
    try {
      var silentWav = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
      var aud = new Audio(silentWav); aud.setAttribute('playsinline', ''); aud.play().catch(function() {});
    } catch (e) {}
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var uOsc = audioCtx.createOscillator(); var uGain = audioCtx.createGain();
    uGain.gain.value = 0; uOsc.connect(uGain); uGain.connect(audioCtx.destination);
    uOsc.start(0); uOsc.stop(audioCtx.currentTime + 0.001);

    beginBtn.textContent = 'stop';
    beginBtn.setAttribute('aria-label', 'stop breathing exercise');
    setControlsDisabled(true);

    var breathNum = 1;
    function nextBreath() {
      if (!isRunning || breathNum > TOTAL_BREATHS) { if (isRunning) completeSession(); return; }
      runBreathCycle(breathNum).then(function() { breathNum++; nextBreath(); });
    }
    nextBreath();
  }

  /* ── events ── */
  beginBtn.addEventListener('click', function() { startSession(); });

  toggleAudio.addEventListener('click', function() { audioOn = !audioOn; updateToggleStates(); savePrefs(); });
  toggleHaptic.addEventListener('click', function() { hapticOn = !hapticOn; updateToggleStates(); savePrefs(); });

  var patternGroup = document.querySelector('.patterns');
  patternGroup.addEventListener('click', function(e) {
    var btn = e.target.closest('.pattern-btn');
    if (!btn || btn.getAttribute('aria-disabled') === 'true') return;
    selectedPattern = btn.getAttribute('data-pattern');
    updatePatternStates();
    savePrefs();
  });
  patternGroup.addEventListener('keydown', function(e) {
    if (e.target.getAttribute('aria-disabled') === 'true') return;
    var btns = Array.prototype.slice.call(patternBtns);
    var idx = btns.indexOf(e.target);
    if (idx === -1) return;
    var newIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') newIdx = (idx + 1) % btns.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') newIdx = (idx - 1 + btns.length) % btns.length;
    if (newIdx !== -1) { e.preventDefault(); selectedPattern = btns[newIdx].getAttribute('data-pattern'); updatePatternStates(); savePrefs(); btns[newIdx].focus(); }
  });

  /* ── modals (faq + donate + privacy), shared helpers ── */
  var faqOverlay = document.getElementById('faq-overlay');
  var donateOverlay = document.getElementById('donate-overlay');
  var privacyOverlay = document.getElementById('privacy-overlay');
  var lastFocusedEl = null;
  var activeOverlay = null;
  function openOverlay(overlay, closeBtn) {
    lastFocusedEl = document.activeElement;
    activeOverlay = overlay;
    overlay.style.display = 'flex';
    requestAnimationFrame(function() { requestAnimationFrame(function() { overlay.classList.add('visible'); }); });
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }
  function closeOverlay(overlay) {
    overlay.classList.remove('visible');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(function() { if (!overlay.classList.contains('visible')) overlay.style.display = 'none'; }, 300);
    if (activeOverlay === overlay) activeOverlay = null;
    if (lastFocusedEl) lastFocusedEl.focus();
  }
  /* keep tab focus inside the open dialog (wcag 2.2 aa) */
  function trapFocus(e) {
    if (e.key !== 'Tab' || !activeOverlay) return;
    var nodes = activeOverlay.querySelectorAll('a[href], button, summary, [tabindex]:not([tabindex="-1"])');
    var focusable = [];
    for (var i = 0; i < nodes.length; i++) { if (nodes[i].offsetParent !== null) focusable.push(nodes[i]); }
    if (!focusable.length) return;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', trapFocus);
  document.getElementById('faq-open').addEventListener('click', function() { openOverlay(faqOverlay, document.getElementById('faq-close')); });
  document.getElementById('faq-close').addEventListener('click', function() { closeOverlay(faqOverlay); });
  faqOverlay.addEventListener('click', function(e) { if (e.target === faqOverlay) closeOverlay(faqOverlay); });
  document.getElementById('donate-open').addEventListener('click', function() { openOverlay(donateOverlay, document.getElementById('donate-close')); });
  document.getElementById('donate-close').addEventListener('click', function() { closeOverlay(donateOverlay); });
  donateOverlay.addEventListener('click', function(e) { if (e.target === donateOverlay) closeOverlay(donateOverlay); });
  document.getElementById('privacy-open').addEventListener('click', function() { openOverlay(privacyOverlay, document.getElementById('privacy-close')); });
  document.getElementById('privacy-close').addEventListener('click', function() { closeOverlay(privacyOverlay); });
  privacyOverlay.addEventListener('click', function(e) { if (e.target === privacyOverlay) closeOverlay(privacyOverlay); });

  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    if (faqOverlay.classList.contains('visible')) closeOverlay(faqOverlay);
    else if (donateOverlay.classList.contains('visible')) closeOverlay(donateOverlay);
    else if (privacyOverlay.classList.contains('visible')) closeOverlay(privacyOverlay);
    else if (isRunning) cancelSession();
  });

  /* visit counter: increments the global count and shows it.
     the count floor is set server-side (540 at 2.0 publishing).
     a saved copy has no api and should not phone home, so it skips this. */
  function updateVisitCounter() {
    var el = document.getElementById('visit-counter');
    if (!el) return;
    fetch('/api/counter', { method: 'POST' })
      .then(function(r) { return r.json(); })
      .then(function(data) { if (data && data.count) el.textContent = 'visit #' + data.count.toLocaleString(); })
      .catch(function() {});
  }

  /* init */
  loadPrefs();
  setupHapticToggle();
  updateToggleStates();
  updatePatternStates();
  updateVisitCounter();

  /* registration is not allowed on the file: protocol (local preview) */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function() { navigator.serviceWorker.register('/sw.js'); });
  }
})();