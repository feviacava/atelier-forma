// Cronômetro de descanso: começa ao concluir uma série, avisa com som e vibração
import { icon } from './ui.js';
import { getState } from './store.js';

let endAt = 0, total = 0, tick = null, audio = null, label = '', lastCount = 0;

// No iPhone o som só funciona depois de um toque do usuário: destrava o áudio no primeiro toque
export function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* */ }
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio = new Ctx();
    const b = audio.createBuffer(1, 1, 22050); const s = audio.createBufferSource(); s.buffer = b; s.connect(audio.destination); s.start(0);
  } catch { audio = null; }
}
document.addEventListener('touchend', unlockAudio, { once: true, passive: true });
document.addEventListener('click', unlockAudio, { once: true });

// Tom curto; volume alto, mas sem estourar (passa por um compressor)
let master = null;
function out() {
  if (!master) {
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 10; comp.ratio.value = 8;
    master = audio.createGain(); master.gain.value = 1;
    master.connect(comp); comp.connect(audio.destination);
  }
  return master;
}
function tone(at, freq, dur, vol = 0.9, type = 'square') {
  const o = audio.createOscillator(); const g = audio.createGain();
  o.type = type; o.frequency.value = freq;
  const t = audio.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.setValueAtTime(vol, t + dur - 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + 0.02);
}
function soundOn() { return (getState().settings || {}).sound !== false && audio; }
function finalBeep() {
  if (!soundOn()) return;
  try {
    if (audio.state === 'suspended') audio.resume();
    // duas sequências de três bipes, a última mais aguda e longa
    [0, 0.9].forEach((base) => { tone(base, 880, 0.18); tone(base + 0.25, 880, 0.18); tone(base + 0.5, 1320, 0.32); });
  } catch { /* sem som */ }
}
function countBeep() { if (!soundOn()) return; try { if (audio.state === 'suspended') audio.resume(); tone(0, 660, 0.09, 0.55, 'triangle'); } catch { /* */ } }

// Vibração: Android usa navigator.vibrate. No iPhone (iOS 18 ou mais novo) o Safari não tem vibrate,
// mas um interruptor nativo (<input switch>) gera um toque de vibração ao ser acionado — usamos isso em sequência.
let hapticEl = null;
function hapticTick() {
  try {
    if (!hapticEl) {
      hapticEl = document.createElement('label');
      hapticEl.setAttribute('aria-hidden', 'true');
      hapticEl.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      hapticEl.innerHTML = '<input type="checkbox" switch tabindex="-1">';
      document.body.appendChild(hapticEl);
    }
    hapticEl.click();
  } catch { /* sem vibração */ }
}
export function vibrate(pattern = [250, 120, 250, 120, 400]) {
  if ((getState().settings || {}).vibrate === false) return;
  if (navigator.vibrate) { navigator.vibrate(pattern); return; }
  // iPhone: série de toques
  for (let i = 0; i < 6; i++) setTimeout(hapticTick, i * 160);
  setTimeout(() => { for (let i = 0; i < 6; i++) setTimeout(hapticTick, i * 160); }, 1100);
}
function beep() { finalBeep(); vibrate(); }

function el() {
  let e = document.getElementById('rest-timer');
  if (!e) {
    e = document.createElement('div');
    e.id = 'rest-timer';
    e.className = 'rest-timer';
    e.innerHTML = `<div class="rt-ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="rt-bg"/><circle cx="22" cy="22" r="19" class="rt-fg"/></svg><span class="rt-time">0:00</span></div>
      <div class="rt-info"><span class="rt-label">Descanso</span><span class="rt-sub"></span></div>
      <button class="rt-btn" data-rt="-15" aria-label="Menos 15 segundos">−15</button><button class="rt-btn" data-rt="15" aria-label="Mais 15 segundos">+15</button>
      <button class="rt-btn close" data-rt="stop" aria-label="Encerrar descanso">${icon('x', 18)}</button>`;
    document.body.appendChild(e);
    e.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-rt]'); if (!b) return;
      const v = b.dataset.rt;
      if (v === 'stop') return stopRest();
      endAt += Number(v) * 1000; total = Math.max(total + Number(v), 5); render();
    });
  }
  return e;
}

function render() {
  const e = el();
  const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
  if (left > 0 && left <= 3 && left !== lastCount) { lastCount = left; countBeep(); }
  e.querySelector('.rt-time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  e.querySelector('.rt-sub').textContent = label;
  const c = 2 * Math.PI * 19;
  const fg = e.querySelector('.rt-fg');
  fg.style.strokeDasharray = c;
  fg.style.strokeDashoffset = c * (1 - left / Math.max(total, 1));
  if (left <= 0) {
    clearInterval(tick); tick = null;
    e.classList.add('done');
    e.querySelector('.rt-label').textContent = 'Próxima série!';
    beep();
    setTimeout(() => { if (!tick) stopRest(); }, 6000);
  }
}

export function startRest(seconds, text = '') {
  unlockAudio();
  total = Number(seconds) || 60; endAt = Date.now() + total * 1000; label = text; lastCount = 0;
  const e = el();
  e.classList.remove('done'); e.classList.add('show'); document.body.classList.add('rest-on');
  e.querySelector('.rt-label').textContent = 'Descanso';
  clearInterval(tick); tick = setInterval(render, 250); render();
}
export function stopRest() {
  clearInterval(tick); tick = null;
  const e = document.getElementById('rest-timer'); if (e) e.classList.remove('show', 'done'); document.body.classList.remove('rest-on');
}
export const restRunning = () => !!tick;
// Ao voltar para o app (tela desbloqueada), atualiza na hora
document.addEventListener('visibilitychange', () => { if (!document.hidden && tick) render(); });
