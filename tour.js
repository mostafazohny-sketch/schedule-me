'use strict';
/*
 * The first-run tour: lights up one part of the app at a time with a short explanation.
 * Next goes on, Back goes back, Skip ends it, and the last step says Finish.
 * Shown once (settings.tourDone), and again from Settings. Works in Arabic (RTL) and English.
 * Loaded before app.js: only functions here.
 */

const TOUR_STEPS = [
  { sel: '#next-card', key: 'tour1' },
  { sel: '#week-strip', key: 'tour2' },
  { sel: '#timeline', key: 'tour3' },
  { sel: '#tabs [data-action="add"]', key: 'tour4' },
  { sel: '#tabs [data-view="habits"]', key: 'tour5' },
  { sel: '#tabs [data-view="trip"]', key: 'tour6' },
  { sel: '#tabs [data-view="settings"]', key: 'tour7' },
];

let tourAt = -1;
let tourSteps = [];
let tourDoneCb = null;
let tourLastFocus = null;

function tourOpen() { return tourAt >= 0; }

/** Starts the tour on the Today tab. `then` runs once it is finished or skipped. */
function startTour(then) {
  if (tourOpen()) return;
  tourDoneCb = then || null;
  tourLastFocus = document.activeElement;
  selDay = 0;
  if (currentView !== 'home') { currentView = 'home'; render(); }
  window.scrollTo(0, 0);
  tourSteps = TOUR_STEPS.filter((s) => { const el = $(s.sel); return el && el.getClientRects().length; });
  if (!tourSteps.length) return;
  const o = document.createElement('div');
  o.id = 'tour';
  o.innerHTML = `<div class="tour-block"></div><div class="tour-hole" aria-hidden="true"></div>
    <div class="tour-tip" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body">
      <div class="between"><span class="muted small" id="tour-count"></span><span class="tour-dots" aria-hidden="true"></span></div>
      <h3 id="tour-title"></h3><p id="tour-body"></p>
      <div class="tour-actions">
        <button type="button" class="link" data-tour="skip">${h('tourSkip')}</button>
        <span class="spacer"></span>
        <button type="button" data-tour="prev">${h('tourBack')}</button>
        <button type="button" class="primary" data-tour="next"></button>
      </div></div>`;
  document.body.append(o);
  document.body.classList.add('touring');
  o.querySelector('[data-tour=skip]').onclick = () => endTour();
  o.querySelector('[data-tour=prev]').onclick = () => showTourStep(tourAt - 1);
  o.querySelector('[data-tour=next]').onclick = () => (tourAt >= tourSteps.length - 1 ? endTour() : showTourStep(tourAt + 1));
  document.addEventListener('keydown', tourKey);
  window.addEventListener('resize', placeTour);
  showTourStep(0);
}

function tourKey(e) {
  if (!tourOpen()) return;
  if (e.key === 'Escape') { e.preventDefault(); endTour(); }
  else if (e.key === 'Tab') {               // keep focus inside the tip
    const btns = [...document.querySelectorAll('#tour button:not([hidden])')];
    const i = btns.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); btns[btns.length - 1].focus(); }
    else if (!e.shiftKey && i === btns.length - 1) { e.preventDefault(); btns[0].focus(); }
  }
}

function showTourStep(i) {
  if (i < 0 || i >= tourSteps.length) return;
  tourAt = i;
  const s = tourSteps[i];
  const o = $('#tour');
  o.querySelector('#tour-count').textContent = t('tourCount', { n: i + 1, of: tourSteps.length });
  o.querySelector('.tour-dots').innerHTML = tourSteps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
  o.querySelector('#tour-title').textContent = t(s.key + 'T');
  o.querySelector('#tour-body').textContent = t(s.key + 'B', { name: callName() || '' });
  o.querySelector('[data-tour=prev]').hidden = i === 0;
  const next = o.querySelector('[data-tour=next]');
  next.textContent = t(i === tourSteps.length - 1 ? 'tourFinish' : 'tourNext');
  const el = $(s.sel);
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  placeTour();
  setTimeout(placeTour, 350);          // after a smooth scroll settles
  next.focus();
}

/** Puts the lit hole over the step's element, and the tip above or below it. */
function placeTour() {
  const o = $('#tour');
  if (!o || !tourOpen()) return;
  const el = $(tourSteps[tourAt].sel);
  const hole = o.querySelector('.tour-hole');
  const tip = o.querySelector('.tour-tip');
  if (!el) return;
  const r = el.getBoundingClientRect();
  const pad = 6;
  const top = Math.max(4, r.top - pad), bottom = Math.min(innerHeight - 4, r.bottom + pad);
  Object.assign(hole.style, { left: `${Math.max(4, r.left - pad)}px`, top: `${top}px`,
    width: `${Math.min(innerWidth - 8, r.width + pad * 2)}px`, height: `${Math.max(0, bottom - top)}px`,
    borderRadius: el.closest('#tabs') && el.dataset.action === 'add' ? '50%' : '16px' });
  const th = tip.offsetHeight;
  const below = innerHeight - bottom, above = top;
  let y;
  if (below >= th + 16) y = bottom + 12;
  else if (above >= th + 16) y = top - th - 12;
  else y = Math.max(12, innerHeight - th - 100);     // a tall element: sit near the bottom, over it
  tip.style.top = `${Math.round(y)}px`;
}

function endTour() {
  const o = $('#tour');
  if (o) o.remove();
  document.body.classList.remove('touring');
  document.removeEventListener('keydown', tourKey);
  window.removeEventListener('resize', placeTour);
  tourAt = -1;
  state.settings.tourDone = true;
  saveState();
  if (tourLastFocus && tourLastFocus.focus) tourLastFocus.focus();
  const cb = tourDoneCb;
  tourDoneCb = null;
  toast(t('tourDoneToast'));
  if (cb) cb();
}
