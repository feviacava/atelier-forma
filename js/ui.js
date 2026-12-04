// Utilidades de interface: escape, ícones, avisos, folhas modais
import { drawFigure, drawMuscleMap } from './figures.js';
import { PHOTO_IDS, photoSrc } from './data/photos.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const P = {
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>',
  dumbbell: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',
  book: '<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10"/>',
  heart: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  chart: '<path d="M4 19h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  swap: '<path d="M7 4L4 7l3 3"/><path d="M4 7h13"/><path d="M17 20l3-3-3-3"/><path d="M20 17H7"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  trash: '<path d="M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  chevronL: '<path d="M15 6l-6 6 6 6"/>',
  chevronR: '<path d="M9 6l6 6-6 6"/>',
  chevronD: '<path d="M6 9l6 6 6-6"/>',
  focus: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
  logout: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  history: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7"/><path d="M4 4v4h4M12 8v4l3 2"/>',
  ruler: '<path d="M4 15L15 4l5 5L9 20z"/><path d="M8 11l2 2M11 8l2 2"/>',
  refresh: '<path d="M20 11a8 8 0 00-14-4l-2 2M4 13a8 8 0 0014 4l2-2"/><path d="M4 5v4h4M20 19v-4h-4"/>',
  flame: '<path d="M12 21c4 0 6-3 6-6 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-3 5-3 8 0 3 2 6 6 6z"/>',
  timer: '<circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 2M9 3h6"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 010 6"/>',
  soundOff: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9l5 6M21 9l-5 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  grip: '<circle cx="9" cy="7" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="15" cy="17" r="1"/>',
};
export const icon = (name, size = 20, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

export function logo(size = 36) {
  return `<span class="logo" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">AF</span>`;
}

// ---------------- Avisos ----------------
let toastTimer;
export function toast(msg, kind = '') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = `toast show ${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------- Folha modal (bottom sheet) ----------------
let sheetStack = [];
export function openSheet(html, { onMount, onClose, full = false, title = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-backdrop" data-close></div><div class="sheet ${full ? 'full' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-head"><div class="sheet-grab"></div>${title ? `<h2 class="sheet-title">${esc(title)}</h2>` : ''}<button class="icon-btn sheet-x" data-close aria-label="Fechar">${icon('x')}</button></div>
    <div class="sheet-body">${html}</div></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => wrap.classList.add('open'));
  // Botão "voltar" do Android (e gesto de voltar) fecha a folha em vez de sair da tela
  armBack();
  const api = {
    el: wrap.querySelector('.sheet-body'),
    close: () => {
      if (api.closed) return; api.closed = true;
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 220);
      sheetStack = sheetStack.filter((s) => s !== api);
      if (!sheetStack.length && armed) { stale = true; staleHash = location.hash; } // ficou uma entrada extra no histórico
      if (!sheetStack.length) document.body.classList.remove('no-scroll');
      onClose && onClose();
    },
    setBody: (h) => { api.el.innerHTML = h; onMount && onMount(api); },
  };
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) api.close(); });
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.close(); });
  sheetStack.push(api);
  onMount && onMount(api);
  return api;
}
export const closeAllSheets = () => [...sheetStack].reverse().forEach((s) => s.close());
// Uma única entrada extra no histórico enquanto houver folha aberta: "voltar" fecha a folha de cima
let armed = false, stale = false, staleHash = '';
function armBack() { stale = false; if (armed) return; try { history.pushState({ afSheet: true }, ''); armed = true; } catch { /* prévia sem histórico */ } }
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const top = sheetStack[sheetStack.length - 1];
    armed = false;
    if (top) { top.close(); stale = false; if (sheetStack.length) armBack(); return; }
    // (o navegador também dispara popstate ao trocar de aba pelo link: só volta se continuamos na mesma tela)
    if (stale && location.hash === staleHash && !history.state?.afSheet) { stale = false; history.back(); return; }
    stale = false; // a folha já tinha sido fechada no X: faz o "voltar" de verdade
  });
  window.addEventListener('hashchange', () => { armed = false; stale = false; });
}

export function confirmSheet(message, { ok = 'Confirmar', cancel = 'Cancelar', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const s = openSheet(`<p class="confirm-msg">${esc(message)}</p><div class="row gap end"><button class="btn ghost" data-act="no">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="yes">${esc(ok)}</button></div>`, {
      onClose: () => { if (!done) resolve(false); },
    });
    s.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      done = true; resolve(b.dataset.act === 'yes'); s.close();
    });
  });
}

// ---------------- Desenhos ----------------
// Foto real (Free Exercise DB, domínio público): toque alterna entre início e fim do movimento
function photoFig(ex, compact) {
  if (!PHOTO_IDS.has(ex.id)) return '';
  return `<figure class="frame photo" data-exphoto="${esc(ex.id)}" data-i="0"><div class="frame-img"><img src="${photoSrc(ex.id, 0)}" alt="Foto real: ${esc(ex.name)}" loading="lazy" decoding="async" onerror="this.closest('.frame').remove()"><span class="photo-tag">Início</span></div>
    <figcaption class="frame-cap"><b>Foto real</b>${compact ? '' : '<br>Toque na foto para ver o início e o fim.'}</figcaption></figure>`;
}
export function photoCredit(ex) {
  return PHOTO_IDS.has(ex.id)
    ? '<p class="photo-credit">Fotos: Free Exercise DB (domínio público). O modelo pode variar um pouco do aparelho da sua academia.</p>'
    : `<p class="photo-credit">Foto real indisponível para este exercício — ${ex.frames?.length ? 'use os desenhos e' : ''} veja o vídeo de referência abaixo.</p>`;
}
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const f = e.target.closest("[data-exphoto]"); if (!f) return;
  const i = f.dataset.i === '0' ? 1 : 0; f.dataset.i = i;
  f.querySelector('img').src = photoSrc(f.dataset.exphoto, i);
  f.querySelector('.photo-tag').textContent = i ? 'Fim' : 'Início';
});

export function framesHTML(ex, { compact = false } = {}) {
  if (!ex.frames?.length) {
    return `<div class="frames"><div class="frame unavailable"><div class="frame-img">${drawMuscleMap(ex.mp || [], ex.ms || [])}</div><div class="frame-cap"><b>Imagem indisponível</b><br>Este exercício não tem desenho. Adicione um vídeo na ficha.</div></div></div>`;
  }
  return `<div class="frames ${compact ? 'compact' : ''}" tabindex="0" role="group" aria-label="Fotos e desenhos do exercício (deslize para o lado)">${photoFig(ex, compact)}${ex.frames.map((f, i) => `
    <figure class="frame"><div class="frame-img">${drawFigure(f)}</div>
    <figcaption class="frame-cap"><b>${i + 1}. ${esc(f.l)}</b>${compact ? '' : `<br>${esc(f.c)}`}</figcaption></figure>`).join('')}
    <figure class="frame map"><div class="frame-img">${drawMuscleMap(ex.mp || [], ex.ms || [])}</div><figcaption class="frame-cap"><b>Músculos</b>${compact ? '' : `<br>${esc(ex.primary)}`}</figcaption></figure></div>`;
}

export function thumbHTML(ex) {
  const f = ex.frames?.[ex.frames.length - 1];
  return `<div class="thumb">${f ? drawFigure(f) : drawMuscleMap(ex.mp || [], ex.ms || [])}</div>`;
}

export function chipGroup(name, options, selected, { multi = false } = {}) {
  const sel = multi ? new Set(selected || []) : new Set([selected]);
  return `<div class="chips" data-chips="${name}" data-multi="${multi ? 1 : 0}">${options.map(([v, l]) => `<button type="button" class="chip ${sel.has(v) ? 'on' : ''}" data-value="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
export function readChips(root, name) {
  const g = root.querySelector(`[data-chips="${name}"]`);
  const on = [...g.querySelectorAll('.chip.on')].map((b) => b.dataset.value);
  return g.dataset.multi === '1' ? on : on[0] ?? null;
}
// Liga cliques dos grupos de chips dentro de um elemento
export function bindChips(root, onChange) {
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-chips] .chip'); if (!c) return;
    const g = c.parentElement;
    if (g.dataset.multi === '1') c.classList.toggle('on');
    else { g.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); }
    onChange && onChange(g.dataset.chips, readChips(root, g.dataset.chips));
  });
}

export function downloadFile(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// Confere a data de nascimento assim que ela é escolhida e mostra o aviso embaixo do campo
export function liveBirthCheck(root, check) {
  root.addEventListener('change', (e) => {
    const inp = e.target.closest('input[type="date"][data-birth]'); if (!inp) return;
    const field = inp.closest('.field');
    field.querySelector('.field-error')?.remove();
    const err = inp.value ? check({ birthDate: inp.value }).error : '';
    field.classList.toggle('invalid', !!err);
    if (err) field.insertAdjacentHTML('beforeend', `<small class="field-error" role="alert">${esc(err)}</small>`);
  });
}

// Aviso de segurança conforme a triagem (adaptar / recomendar avaliação / pausar até liberação)
export function medicalBannerHTML(tri, { compact = false } = {}) {
  if (!tri) return '';
  if (Array.isArray(tri)) tri = { level: tri.length ? 'recomendar' : 'ok', reasons: tri, items: [], cleared: false };
  const join = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0]);
  const stop = '<p><b>Pare na hora</b> se sentir dor no peito, falta de ar fora do normal, tontura, desmaio, palpitação, dor forte ou sangramento, e procure atendimento.</p>';
  if (tri.level === 'pausar' && tri.cleared) {
    return `<div class="med-alert ok" role="note"><b>${icon('check', 16)} Treinando com liberação profissional</b>
      <p>Você confirmou liberação${tri.clearance?.at ? ` em ${esc(tri.clearance.at.split('-').reverse().join('/'))}` : ''} para: ${esc(join(tri.reasons))}. Siga as orientações do seu profissional; elas valem mais do que as sugestões do app.</p>
      ${tri.clearance?.notes ? `<p><b>Orientações:</b> ${esc(tri.clearance.notes)}</p>` : ''}${compact ? '' : stop}</div>`;
  }
  if (tri.level === 'pausar') {
    return `<div class="med-alert" role="alert"><b>${icon('info', 16)} Antes de treinar, procure avaliação profissional</b>
      <p>Pelo que você informou (${esc(join(tri.reasons))}), um treino automático não é seguro sem antes passar por um médico e, se possível, ter acompanhamento de um profissional de educação física.</p>
      ${compact ? '' : '<p>Quando tiver a liberação, é só confirmar aqui que o app monta o plano respeitando as orientações recebidas.</p>'}${stop}</div>`;
  }
  if (tri.level === 'recomendar') {
    return `<div class="med-alert" role="note"><b>${icon('info', 16)} Avaliação profissional recomendada</b>
      <p>Pelo que você informou (${esc(join(tri.reasons))}), procure um médico${compact ? '' : ' e, se possível, treine com acompanhamento de um profissional de educação física'}. O plano já vem adaptado, mas não substitui essa avaliação.</p>
      ${compact ? '' : stop}</div>`;
  }
  return '';
}

// Instalação no Android/Chrome: o navegador oferece o pedido de instalação; guardamos para um botão
let installEvt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
  window.addEventListener('appinstalled', () => { installEvt = null; });
}
export const canInstall = () => !!installEvt;
export async function promptInstall() { if (!installEvt) return false; installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); installEvt = null; return r?.outcome === 'accepted'; }
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = () => /Android/i.test(navigator.userAgent);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
