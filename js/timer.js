// Cronômetro de descanso: começa ao concluir uma série, avisa com som e vibração
import { icon } from './ui.js';
import { getState, setSingle } from './store.js';

let endAt = 0, total = 0, tick = null, audio = null, master = null, label = '', lastCount = 0;

// No iPhone o som só funciona depois de um toque do usuário. Cada toque (concluir série) "acorda" o áudio de novo,
// porque o iPhone suspende/interrompe o áudio quando a tela apaga ou o app vai para o fundo.
let bell = null, beepUrl = null; // reserva: elemento <audio> com o bipe pronto (toca mesmo se o Web Audio estiver interrompido)
function wavBeep() {
  if (beepUrl) return beepUrl;
  // gera um WAV curto (3 bipes) em memória, sem arquivo extra
  const rate = 22050, parts = [[880, .18], [0, .07], [880, .18], [0, .07], [1320, .35]];
  const n = parts.reduce((t, [, d]) => t + Math.round(d * rate), 0);
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  let o = 44;
  for (const [f, d] of parts) { const len = Math.round(d * rate); for (let i = 0; i < len; i++) { const env = Math.min(1, i / 300, (len - i) / 600); const x = f ? Math.sign(Math.sin(2 * Math.PI * f * i / rate)) * 0.55 * env : 0; v.setInt16(o, x * 32767, true); o += 2; } }
  beepUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return beepUrl;
}
function wavSilence() {
  const n = 2205, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf); // 0,1 s de silêncio
  const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
export function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* */ }
  try {
    if (!audio || audio.state === 'closed') {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) { audio = new Ctx(); master = null; }
    }
    if (audio) {
      if (audio.state !== 'running') audio.resume().catch(() => {});
      const b = audio.createBuffer(1, 1, 22050); const s = audio.createBufferSource(); s.buffer = b; s.connect(audio.destination); s.start(0);
    }
  } catch { audio = null; }
  try {
    // destrava o elemento <audio> dentro do toque tocando um trecho de SILÊNCIO; só depois ele recebe o bipe
    if (!bell) { bell = new Audio(wavSilence()); bell.preload = 'auto'; bell.setAttribute('playsinline', ''); }
    if (!bell.dataset.ok && !bell.dataset.trying) {
      bell.dataset.trying = '1';
      const p = bell.play();
      const done = () => { try { bell.pause(); } catch { /* */ } bell.src = wavBeep(); bell.load(); bell.dataset.ok = '1'; };
      if (p) p.then(done).catch(() => { delete bell.dataset.trying; }); else done();
    }
  } catch { bell = null; }
}
document.addEventListener('touchend', unlockAudio, { passive: true });
document.addEventListener('click', unlockAudio);

// Tom curto; volume alto, mas sem estourar (passa por um compressor)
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
function soundOn() { return (getState().settings || {}).sound !== false; }
function finalBeep() {
  if (!soundOn()) return;
  // 1º: Web Audio, se estiver ativo. 2º (iPhone com áudio interrompido): o <audio> já destravado.
  if (audio && audio.state === 'running') {
    try { [0, 0.9].forEach((base) => { tone(base, 880, 0.18); tone(base + 0.25, 880, 0.18); tone(base + 0.5, 1320, 0.32); }); return; } catch { /* tenta o reserva */ }
  }
  try { if (bell) { bell.muted = false; bell.currentTime = 0; bell.play().then(() => setTimeout(() => { try { bell.currentTime = 0; bell.play(); } catch { /* */ } }, 1000)).catch(() => {}); } } catch { /* sem som */ }
  try { if (audio && audio.state !== 'running') audio.resume().catch(() => {}); } catch { /* */ }
}
function countBeep() { if (!soundOn() || !audio || audio.state !== 'running') return; try { tone(0, 660, 0.09, 0.55, 'triangle'); } catch { /* */ } }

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
      <button class="rt-btn" data-rt="mute" aria-label="Ligar ou desligar o som do fim do descanso"></button>
      <button class="rt-btn close" data-rt="stop" aria-label="Encerrar descanso">${icon('x', 18)}</button>`;
    document.body.appendChild(e);
    e.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-rt]'); if (!b) return;
      const v = b.dataset.rt;
      if (v === 'stop') return stopRest();
      if (v === 'mute') { const set = { ...(getState().settings || {}) }; set.sound = set.sound === false; setSingle('settings', set); muteIcon(); return; }
      endAt += Number(v) * 1000; total = Math.max(total + Number(v), 5); render();
    });
  }
  return e;
}

function muteIcon() {
  const b = document.querySelector('#rest-timer [data-rt="mute"]'); if (!b) return;
  const on = soundOn(); b.innerHTML = icon(on ? 'sound' : 'soundOff', 18); b.classList.toggle('off', !on);
  b.setAttribute('aria-label', on ? 'Desligar o som do fim do descanso' : 'Ligar o som do fim do descanso');
}
function render() {
  muteIcon();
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
