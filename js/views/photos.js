// Fotos de evolução: adicionar por data e pose, galeria e comparação lado a lado
import { esc, icon, openSheet, toast, confirmSheet, chipGroup, bindChips, readChips } from '../ui.js';
import { getState, upsert, savePhotoBlob, photoURL, deletePhoto, isCloud } from '../store.js';
import { todayISO, fmtDate, pastOrToday } from '../logic.js';
import { uid } from '../data/templates.js';

const POSES = [['frente', 'Frente'], ['lado', 'Lado'], ['costas', 'Costas']];
const poseLabel = (k) => POSES.find((p) => p[0] === k)?.[1] || k;

// Reduz a foto (até 1400 px, JPEG) para ocupar pouco espaço e enviar rápido
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não foi possível abrir esta imagem.')); i.src = url; });
    const max = 1400; const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao processar a foto.'))), 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}

async function fillImages(root) {
  for (const img of root.querySelectorAll('img[data-photo]')) {
    const u = await photoURL(img.dataset.photo);
    if (u) img.src = u; else img.closest('.ph')?.classList.add('missing');
  }
}

export function renderPhotos(host) {
  let pose = 'frente', a = null, b = null;

  function draw() {
    const photos = getState().photos;
    const ofPose = photos.filter((p) => p.pose === pose);
    const dates = [...new Set(ofPose.map((p) => p.date))].sort();
    if (!a || !dates.includes(a)) a = dates[0] || null;
    if (!b || !dates.includes(b)) b = dates[dates.length - 1] || null;
    const pick = (d) => ofPose.filter((p) => p.date === d).slice(-1)[0];
    const byDate = {};
    for (const p of photos) (byDate[p.date] ||= []).push(p);
    const days = Object.keys(byDate).sort().reverse();
    host.innerHTML = `<section class="card"><div class="row between"><h3 class="h3">Fotos de evolução</h3><button class="btn small primary" data-addph>${icon('plus', 16)} Adicionar</button></div>
      <p class="small muted">${icon('lock', 14)} Só você vê. ${isCloud() ? 'Ficam guardadas na sua conta, em uma pasta privada.' : 'Nesta prévia ficam guardadas só neste aparelho.'}</p>
      ${photos.length ? `
        <div class="field"><span>Comparar</span>${chipGroup('phpose', POSES, pose)}</div>
        ${dates.length ? `<div class="compare">
          ${[['a', a], ['b', b]].map(([k, d]) => `<div class="cmp-col"><select data-cmp="${k}">${dates.map((x) => `<option value="${x}" ${x === d ? 'selected' : ''}>${fmtDate(x)}</option>`).join('')}</select>
            ${d && pick(d) ? `<button class="ph big" data-view="${pick(d).id}"><img data-photo="${pick(d).id}" alt="${esc(poseLabel(pose))} em ${fmtDate(d)}"></button>` : ''}</div>`).join('')}
        </div>${dates.length === 1 ? '<p class="small muted">Adicione fotos em outra data para comparar.</p>' : ''}` : `<p class="small muted">Nenhuma foto de ${poseLabel(pose).toLowerCase()} ainda.</p>`}
        <details class="details"><summary>Todas as fotos (${photos.length})</summary>
          ${days.map((d) => `<div class="ph-day"><div class="small"><b>${fmtDate(d)}</b></div><div class="ph-row">${byDate[d].map((p) => `<button class="ph" data-view="${p.id}"><img data-photo="${p.id}" alt="${esc(poseLabel(p.pose))}"><span>${esc(poseLabel(p.pose))}</span></button>`).join('')}</div></div>`).join('')}
        </details>`
      : '<p class="small muted">Tire fotos de frente, de lado e de costas a cada 3 ou 4 semanas para comparar.</p>'}
    </section>`;
    fillImages(host);
  }

  function addSheet() {
    const s = openSheet(`<form id="phf" class="stack">
      <label class="field"><span>Data</span><input type="date" name="date" value="${todayISO()}" max="${todayISO()}"></label>
      ${POSES.map(([k, l]) => `<label class="ph-input"><span><b>${l}</b><small data-name="${k}">Nenhuma foto escolhida</small></span><span class="btn small ghost">${icon('upload', 16)} Escolher</span><input type="file" accept="image/*" name="${k}" hidden></label>`).join('')}
      <label class="field"><span>Observação (opcional)</span><input name="notes" placeholder="Ex.: 8 semanas de treino"></label>
      <div class="tip">${icon('info', 16)} <span>Para comparar bem: mesmo lugar, mesma luz, mesma roupa e mesma distância. De manhã, antes de comer, é o ideal.</span></div>
      <p class="form-error" role="alert"></p>
      <button class="btn primary block" type="submit">Salvar fotos</button></form>`, { title: 'Adicionar fotos' });
    s.el.addEventListener('change', (e) => {
      if (e.target.type === 'file') s.el.querySelector(`[data-name="${e.target.name}"]`).textContent = e.target.files[0]?.name || 'Nenhuma foto escolhida';
    });
    s.el.querySelector('#phf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const files = POSES.map(([k]) => [k, e.target.querySelector(`input[name="${k}"]`).files[0]]).filter(([, f]) => f);
      const err = s.el.querySelector('.form-error');
      if (!files.length) { err.textContent = 'Escolha pelo menos uma foto.'; return; }
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Salvando…';
      try {
        for (const [k, f] of files) {
          const blob = await compress(f);
          const id = uid();
          await savePhotoBlob(id, blob);
          upsert('photo', { id, date: pastOrToday(fd.get('date')), pose: k, notes: (fd.get('notes') || '').trim(), createdAt: new Date().toISOString() }, { silent: true });
        }
        s.close(); toast(files.length > 1 ? 'Fotos salvas.' : 'Foto salva.');
        const last = files[files.length - 1][0]; pose = last; a = null; b = null; draw();
      } catch (ex) { err.textContent = ex.message || 'Não foi possível salvar.'; btn.disabled = false; btn.textContent = 'Salvar fotos'; }
    });
  }

  function viewSheet(id) {
    const p = getState().photos.find((x) => x.id === id); if (!p) return;
    const s = openSheet(`<div class="ph-full"><img data-photo="${p.id}" alt="${esc(poseLabel(p.pose))}"></div><p class="small"><b>${esc(poseLabel(p.pose))}</b> · ${fmtDate(p.date)}${p.notes ? ' · ' + esc(p.notes) : ''}</p>
      <button class="btn ghost block danger" data-delph>${icon('trash', 18)} Excluir foto</button>`, { full: true, title: 'Foto' });
    fillImages(s.el);
    s.el.querySelector('[data-delph]').addEventListener('click', async () => {
      if (await confirmSheet('Excluir esta foto? Não dá para desfazer.', { ok: 'Excluir', danger: true })) {
        try { await deletePhoto(id); s.close(); draw(); toast('Foto excluída.'); } catch (err) { toast(err.message || 'Não foi possível excluir a foto.'); }
      }
    });
  }

  bindChips(host, (name, v) => { if (name === 'phpose') { pose = v; a = null; b = null; draw(); } });
  host.addEventListener('click', (e) => {
    if (e.target.closest('[data-addph]')) return addSheet();
    const v = e.target.closest('[data-view]'); if (v) return viewSheet(v.dataset.view);
  });
  host.addEventListener('change', (e) => { const c = e.target.closest('[data-cmp]'); if (c) { if (c.dataset.cmp === 'a') a = c.value; else b = c.value; draw(); } });
  draw();
}
