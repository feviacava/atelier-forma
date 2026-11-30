// Desenhos esquemáticos dos exercícios (bonequinhos) e mapa muscular.
// Cada exercício define suas poses por ângulos; o renderizador monta o SVG.

const C = {
  skin: '#E2BDA6',
  outfit: '#3B3335',
  outfit2: '#6E6366',
  equip: '#6B6466',
  equipLight: '#CFC6C0',
  accent: '#8E2C38',
  muscle: '#D2463C',
  ground: '#E2DAD4',
};

const L = { torso: 33, neck: 10, head: 7, thigh: 25, shin: 24, foot: 8, upper: 17, fore: 16 };

const rad = (a) => (a * Math.PI) / 180;
const dir = (a) => [Math.cos(rad(a)), -Math.sin(rad(a))];
const add = (p, a, len) => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len]; };
const r1 = (n) => Math.round(n * 10) / 10;

// Calcula as articulações a partir da pose
export function joints(p) {
  let hip;
  if (p.ankle) {
    const knee = add(p.ankle, p.shin + 180, p.ls ?? L.shin);
    hip = add(knee, p.thigh + 180, p.lt ?? L.thigh);
  } else {
    hip = p.hip;
  }
  const knee = add(hip, p.thigh, p.lt ?? L.thigh);
  const ankle = add(knee, p.shin, p.ls ?? L.shin);
  const toe = add(ankle, p.foot ?? 0, L.foot);
  const shoulder = add(hip, p.trunk, p.lto ?? L.torso);
  const head = add(shoulder, p.trunk + (p.headTilt ?? 0), L.neck);
  const elbow = add(shoulder, p.upper, L.upper);
  const hand = add(elbow, p.fore, L.fore);
  const j = { hip, knee, ankle, toe, shoulder, head, elbow, hand };
  if (p.leg2) {
    j.knee2 = add(hip, p.leg2.thigh, p.leg2.lt ?? p.lt ?? L.thigh);
    j.ankle2 = add(j.knee2, p.leg2.shin, p.leg2.ls ?? p.ls ?? L.shin);
    j.toe2 = add(j.ankle2, p.leg2.foot ?? 0, L.foot);
  }
  if (p.arm2) {
    j.elbow2 = add(shoulder, p.arm2.upper, L.upper);
    j.hand2 = add(j.elbow2, p.arm2.fore, L.fore);
  }
  return j;
}

const seg = (a, b, color, w, extra = '') =>
  `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;

function resolvePoint(j, v, dx = 0, dy = 0) {
  if (typeof v === 'string' && v.startsWith('@')) {
    const pt = j[v.slice(1)];
    return [pt[0] + dx, pt[1] + dy];
  }
  return null;
}

// Equipamentos: ['tipo', ...args]; pontos podem ser '@hand', '@hip' etc.
function drawEquip(e, j) {
  const [t, ...a] = e;
  const P = (i) => {
    const rp = resolvePoint(j, a[i], 0, 0);
    if (rp) return { pt: rp, used: 1 };
    return { pt: [a[i], a[i + 1]], used: 2 };
  };
  switch (t) {
    case 'bench': { const [x, y, w, h] = a; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${C.equipLight}"/>`; }
    case 'pad': { const [x, y, w, h, rot = 0] = a; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${C.equip}" transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"/>`; }
    case 'tower': { const [x, top = 14] = a; return `<rect x="${x}" y="${top}" width="7" height="${110 - top}" rx="2" fill="${C.equip}"/>`; }
    case 'plate': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0, r = a[used + 2] ?? 12; return `<circle cx="${r1(pt[0] + dx)}" cy="${r1(pt[1] + dy)}" r="${r}" fill="none" stroke="${C.equip}" stroke-width="4"/><circle cx="${r1(pt[0] + dx)}" cy="${r1(pt[1] + dy)}" r="2.5" fill="${C.accent}"/>`; }
    case 'db': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0; const x = pt[0] + dx, y = pt[1] + dy; return `<rect x="${r1(x - 7)}" y="${r1(y - 2)}" width="14" height="4" rx="1" fill="${C.equip}"/><rect x="${r1(x - 9)}" y="${r1(y - 5)}" width="5" height="10" rx="1.5" fill="${C.equip}"/><rect x="${r1(x + 4)}" y="${r1(y - 5)}" width="5" height="10" rx="1.5" fill="${C.equip}"/>`; }
    case 'dbv': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0; const x = pt[0] + dx, y = pt[1] + dy; return `<rect x="${r1(x - 2)}" y="${r1(y - 8)}" width="4" height="16" rx="1" fill="${C.equip}"/><rect x="${r1(x - 6)}" y="${r1(y - 11)}" width="12" height="5" rx="1.5" fill="${C.equip}"/><rect x="${r1(x - 6)}" y="${r1(y + 6)}" width="12" height="5" rx="1.5" fill="${C.equip}"/>`; }
    case 'kb': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0; const x = pt[0] + dx, y = pt[1] + dy; return `<circle cx="${r1(x)}" cy="${r1(y + 6)}" r="7" fill="${C.equip}"/><path d="M${r1(x - 4)} ${r1(y + 1)} Q${r1(x)} ${r1(y - 7)} ${r1(x + 4)} ${r1(y + 1)}" stroke="${C.equip}" stroke-width="2.5" fill="none"/>`; }
    case 'cable': { const p1 = P(0); const p2 = P(p1.used); const x1 = p1.pt, x2 = p2.pt; return `<circle cx="${r1(x1[0])}" cy="${r1(x1[1])}" r="3.5" fill="${C.equip}"/><line x1="${r1(x1[0])}" y1="${r1(x1[1])}" x2="${r1(x2[0])}" y2="${r1(x2[1])}" stroke="${C.accent}" stroke-width="1.6"/>`; }
    case 'band': { const p1 = P(0); const p2 = P(p1.used); const x1 = p1.pt, x2 = p2.pt; return `<line x1="${r1(x1[0])}" y1="${r1(x1[1])}" x2="${r1(x2[0])}" y2="${r1(x2[1])}" stroke="${C.accent}" stroke-width="3" stroke-dasharray="4 2" stroke-linecap="round"/>`; }
    case 'bar': { const p1 = P(0); const p2 = P(p1.used); const w = a[p1.used + p2.used] ?? 3; return seg(p1.pt, p2.pt, C.equip, w); }
    case 'ball': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0, r = a[used + 2] ?? 12; return `<circle cx="${r1(pt[0] + dx)}" cy="${r1(pt[1] + dy)}" r="${r}" fill="${C.equipLight}" stroke="${C.equip}" stroke-width="1.5"/>`; }
    case 'arrow': { const [x1, y1, x2, y2] = a; const ang = Math.atan2(y2 - y1, x2 - x1); const h1 = [x2 - 6 * Math.cos(ang - 0.5), y2 - 6 * Math.sin(ang - 0.5)], h2 = [x2 - 6 * Math.cos(ang + 0.5), y2 - 6 * Math.sin(ang + 0.5)]; return `<path d="M${x1} ${y1} L${x2} ${y2} M${r1(h1[0])} ${r1(h1[1])} L${x2} ${y2} L${r1(h2[0])} ${r1(h2[1])}" stroke="${C.accent}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; }
    case 'curve': { const [x1, y1, cx, cy, x2, y2] = a; return `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" stroke="${C.accent}" stroke-width="1.8" fill="none" stroke-dasharray="3 2"/>`; }
    case 'text': { const [x, y, s] = a; return `<text x="${x}" y="${y}" font-size="8.5" font-weight="700" fill="${C.accent}" font-family="Inter, sans-serif">${s}</text>`; }
    case 'line': { const [x1, y1, x2, y2, w = 3] = a; return seg([x1, y1], [x2, y2], C.equip, w); }
    case 'lineL': { const [x1, y1, x2, y2, w = 6] = a; return seg([x1, y1], [x2, y2], C.equipLight, w); }
    case 'rack': { const [x] = a; return `<rect x="${x}" y="20" width="4" height="90" fill="${C.equipLight}"/>`; }
    case 'handle': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0, kind = a[used + 2] ?? 'bar'; const x = pt[0] + dx, y = pt[1] + dy; if (kind === 'tri') return `<path d="M${r1(x - 5)} ${r1(y + 4)} L${r1(x)} ${r1(y - 4)} L${r1(x + 5)} ${r1(y + 4)} Z" fill="none" stroke="${C.equip}" stroke-width="2"/>`; if (kind === 'rope') return `<path d="M${r1(x)} ${r1(y - 3)} L${r1(x - 4)} ${r1(y + 6)} M${r1(x)} ${r1(y - 3)} L${r1(x + 4)} ${r1(y + 6)}" stroke="${C.accent}" stroke-width="2.5" stroke-linecap="round"/>`; if (kind === 'v') return `<path d="M${r1(x - 6)} ${r1(y - 2)} L${r1(x)} ${r1(y + 3)} L${r1(x + 6)} ${r1(y - 2)}" fill="none" stroke="${C.equip}" stroke-width="2.5" stroke-linecap="round"/>`; return `<line x1="${r1(x - 9)}" y1="${r1(y)}" x2="${r1(x + 9)}" y2="${r1(y)}" stroke="${C.equip}" stroke-width="3" stroke-linecap="round"/>`; }
    case 'knob': { const { pt, used } = P(0); const dx = a[used] ?? 0, dy = a[used + 1] ?? 0, w = a[used + 2] ?? 8, h = a[used + 3] ?? 8; return `<rect x="${r1(pt[0] + dx - w / 2)}" y="${r1(pt[1] + dy - h / 2)}" width="${w}" height="${h}" rx="3" fill="${C.equip}"/>`; }
    case 'box': { const [x, y, w, h] = a; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${C.equipLight}" stroke="${C.equip}" stroke-width="1"/>`; }
    default: return '';
  }
}

// Destaques musculares sobre o boneco
function drawHighlights(hl = [], j, p) {
  const out = [];
  const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const h of hl) {
    if (h === 'glute') { const g = add(j.hip, p.thigh - 90 * (p.mirror ? -1 : 1), 4); out.push(`<circle cx="${r1(g[0])}" cy="${r1(g[1])}" r="6.5" fill="${C.muscle}" opacity=".85"/>`); }
    if (h === 'glute2') { out.push(`<circle cx="${r1(j.hip[0])}" cy="${r1(j.hip[1])}" r="6.5" fill="${C.muscle}" opacity=".85"/>`); }
    if (h === 'quad') out.push(seg(mid(j.hip, j.knee, 0.2), mid(j.hip, j.knee, 0.85), C.muscle, 6, 'opacity=".85"'));
    if (h === 'ham') out.push(seg(mid(j.hip, j.knee, 0.25), mid(j.hip, j.knee, 0.9), '#E8823E', 6, 'opacity=".9"'));
    if (h === 'calf') out.push(seg(mid(j.knee, j.ankle, 0.15), mid(j.knee, j.ankle, 0.6), C.muscle, 5.5, 'opacity=".85"'));
    if (h === 'trunk') out.push(seg(mid(j.hip, j.shoulder, 0.3), mid(j.hip, j.shoulder, 0.85), C.muscle, 7, 'opacity=".8"'));
    if (h === 'abs') out.push(seg(mid(j.hip, j.shoulder, 0.1), mid(j.hip, j.shoulder, 0.6), C.muscle, 7, 'opacity=".8"'));
    if (h === 'shoulder') out.push(`<circle cx="${r1(j.shoulder[0])}" cy="${r1(j.shoulder[1])}" r="5.5" fill="${C.muscle}" opacity=".85"/>`);
    if (h === 'upperarm') out.push(seg(mid(j.shoulder, j.elbow, 0.2), mid(j.shoulder, j.elbow, 0.85), C.muscle, 5, 'opacity=".85"'));
    if (h === 'adductor') out.push(seg(mid(j.hip, j.knee, 0.15), mid(j.hip, j.knee, 0.7), '#B23A6B', 5, 'opacity=".8"'));
  }
  return out.join('');
}

export function drawFigure(frame) {
  const p = frame.p;
  const j = joints(p);
  const back = [];
  const front = [];
  for (const e of frame.e || []) (e[0] === 'bench' || e[0] === 'tower' || e[0] === 'rack' || e[0] === 'lineL' || e[0] === 'pad' || e[0] === 'box' ? back : front).push(drawEquip(e, j));
  const body = [];
  if (j.knee2) {
    body.push(seg(j.hip, j.knee2, C.outfit2, 9));
    body.push(seg(j.knee2, j.ankle2, '#CFA68E', 7));
    body.push(seg(j.ankle2, j.toe2, '#CFA68E', 5));
  }
  if (j.elbow2) {
    body.push(seg(j.shoulder, j.elbow2, '#CFA68E', 5.5));
    body.push(seg(j.elbow2, j.hand2, '#CFA68E', 5));
  }
  body.push(seg(j.hip, j.knee, C.outfit, 10));
  body.push(seg(j.knee, j.ankle, C.skin, 8));
  body.push(seg(j.ankle, j.toe, C.skin, 5.5));
  body.push(seg(j.hip, j.shoulder, C.outfit, 12));
  body.push(`<circle cx="${r1(j.head[0])}" cy="${r1(j.head[1])}" r="${L.head}" fill="${C.skin}"/>`);
  const hl = drawHighlights(frame.hl, j, p);
  const arm = [seg(j.shoulder, j.elbow, C.skin, 6), seg(j.elbow, j.hand, C.skin, 5.5)].join('');
  return `<svg viewBox="${frame.vb || '0 0 160 120'}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${(frame.l ? 'Desenho: ' + frame.l : 'Desenho do movimento').replace(/"/g, '')}"><line x1="6" y1="110" x2="154" y2="110" stroke="${C.ground}" stroke-width="2" stroke-linecap="round"/>${back.join('')}${body.join('')}${hl}${arm}${front.join('')}</svg>`;
}

// ---------- Mapa muscular (frente e costas) ----------
const REGIONS = {
  front: {
    chest: '<path d="M33 31 Q40 28 46 31 L46 38 Q40 40 33 38 Z"/><path d="M47 31 Q53 28 60 31 L60 38 Q53 40 47 38 Z"/>',
    frontDelt: '<circle cx="31" cy="31" r="3.6"/><circle cx="62" cy="31" r="3.6"/>',
    biceps: '<ellipse cx="28" cy="41" rx="2.6" ry="6"/><ellipse cx="65" cy="41" rx="2.6" ry="6"/>',
    abs: '<rect x="42" y="40" width="9" height="16" rx="3"/>',
    obliques: '<path d="M36 41 L41 41 L41 56 L37 54 Z"/><path d="M52 41 L57 41 L56 54 L52 56 Z"/>',
    quads: '<ellipse cx="40" cy="70" rx="4.4" ry="10"/><ellipse cx="53" cy="70" rx="4.4" ry="10"/>',
    adductors: '<path d="M44 61 L46.5 61 L46.5 74 L44.5 72 Z"/><path d="M47 61 L49.5 61 L48.5 72 L47 74 Z"/>',
    tibialis: '<ellipse cx="40" cy="92" rx="2.4" ry="7"/><ellipse cx="53" cy="92" rx="2.4" ry="7"/>',
  },
  back: {
    traps: '<path d="M140 25 L146 22 L152 25 L150 32 L142 32 Z"/>',
    rearDelt: '<circle cx="134" cy="31" r="3.6"/><circle cx="158" cy="31" r="3.6"/>',
    sideDelt: '<circle cx="132.5" cy="29.5" r="2.6"/><circle cx="159.5" cy="29.5" r="2.6"/>',
    triceps: '<ellipse cx="131" cy="41" rx="2.6" ry="6"/><ellipse cx="161" cy="41" rx="2.6" ry="6"/>',
    midback: '<rect x="140" y="31" width="12" height="9" rx="2"/>',
    lats: '<path d="M137 33 L141 41 L143 52 L138 49 Z"/><path d="M155 33 L151 41 L149 52 L154 49 Z"/>',
    lowerback: '<rect x="142" y="47" width="8" height="8" rx="2"/>',
    glutes: '<ellipse cx="141.5" cy="60" rx="5.5" ry="5"/><ellipse cx="150.5" cy="60" rx="5.5" ry="5"/>',
    gluteMed: '<ellipse cx="137" cy="55.5" rx="3" ry="2.6"/><ellipse cx="155" cy="55.5" rx="3" ry="2.6"/>',
    hams: '<ellipse cx="140" cy="74" rx="4.2" ry="9"/><ellipse cx="152" cy="74" rx="4.2" ry="9"/>',
    calves: '<ellipse cx="140" cy="92" rx="3.2" ry="7"/><ellipse cx="152" cy="92" rx="3.2" ry="7"/>',
  },
};

const MAP_ALIASES = {
  glutes: ['back', 'glutes'], gluteMed: ['back', 'gluteMed'], quads: ['front', 'quads'], hams: ['back', 'hams'],
  adductors: ['front', 'adductors'], calves: ['back', 'calves'], lats: ['back', 'lats'], midback: ['back', 'midback'],
  traps: ['back', 'traps'], rearDelt: ['back', 'rearDelt'], sideDelt: ['back', 'sideDelt'], frontDelt: ['front', 'frontDelt'],
  chest: ['front', 'chest'], biceps: ['front', 'biceps'], triceps: ['back', 'triceps'], abs: ['front', 'abs'],
  obliques: ['front', 'obliques'], lowerback: ['back', 'lowerback'], tibialis: ['front', 'tibialis'],
};

function silhouette(cx) {
  return `<g fill="#E6DFDA"><circle cx="${cx}" cy="15" r="6.5"/><path d="M${cx - 14} 26 Q${cx} 22 ${cx + 14} 26 L${cx + 11} 56 Q${cx} 60 ${cx - 11} 56 Z"/><path d="M${cx - 11} 55 L${cx + 11} 55 L${cx + 10} 102 L${cx + 2} 102 L${cx} 66 L${cx - 2} 102 L${cx - 10} 102 Z"/><path d="M${cx - 15} 28 L${cx - 20} 54 L${cx - 16} 55 L${cx - 11} 32 Z"/><path d="M${cx + 15} 28 L${cx + 20} 54 L${cx + 16} 55 L${cx + 11} 32 Z"/></g>`;
}

export function drawMuscleMap(primary = [], secondary = []) {
  const paint = (list, color, op) => list.map((m) => {
    const a = MAP_ALIASES[m]; if (!a) return '';
    return `<g fill="${color}" opacity="${op}">${REGIONS[a[0]][a[1]]}</g>`;
  }).join('');
  return `<svg viewBox="0 0 192 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa dos músculos trabalhados (em destaque)">
    ${silhouette(46.5)}${silhouette(146)}
    ${paint(secondary, '#E8A07A', 0.95)}${paint(primary, C.muscle, 0.92)}
    <text x="46.5" y="111" text-anchor="middle" font-size="7.5" fill="#8A7F7B" font-family="Inter, sans-serif">frente</text>
    <text x="146" y="111" text-anchor="middle" font-size="7.5" fill="#8A7F7B" font-family="Inter, sans-serif">costas</text>
    <circle cx="86" cy="40" r="3.2" fill="${C.muscle}"/><text x="91" y="42.5" font-size="7" fill="#5C5250" font-family="Inter, sans-serif">principal</text>
    <circle cx="86" cy="52" r="3.2" fill="#E8A07A"/><text x="91" y="54.5" font-size="7" fill="#5C5250" font-family="Inter, sans-serif">auxiliar</text>
  </svg>`;
}

export const FIGURE_COLORS = C;
