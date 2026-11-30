// Gráficos simples em SVG (sem bibliotecas)
import { esc } from './ui.js';

const COLORS = { wine: '#8E2C38', dark: '#4E1820', stone: '#A89B93', rose: '#D9A3A8', line: '#E7E0DB', text: '#6F6563' };
export const CHART_COLORS = COLORS;
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

// series: [{name, color, points:[{label, y}] }] — todas com os mesmos rótulos
export function lineChart(series, { height = 170, unit = '', zero = false, pct = false } = {}) {
  const W = 340, H = height, L = 34, R = 10, T = 14, B = 24;
  const labels = series[0]?.points.map((p) => p.label) || [];
  const ys = series.flatMap((s) => s.points.map((p) => p.y)).filter((v) => v !== null && v !== undefined);
  if (!ys.length) return `<div class="chart-empty">Sem dados suficientes ainda.</div>`;
  let min = Math.min(...ys), max = Math.max(...ys);
  if (zero) min = Math.min(0, min);
  if (min === max) { min -= 1; max += 1; }
  const padv = (max - min) * 0.12; min -= padv; max += padv;
  const n = labels.length;
  const x = (i) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + ((max - v) / (max - min)) * (H - T - B);
  const ticks = [min + padv, (min + max) / 2, max - padv];
  const grid = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${COLORS.line}" stroke-width="1"/><text x="${L - 5}" y="${y(t) + 3.5}" text-anchor="end" font-size="9.5" fill="${COLORS.text}">${fmt(t)}${pct ? '%' : ''}</text>`).join('');
  const zeroLine = pct && min < 0 && max > 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="${COLORS.stone}" stroke-dasharray="3 3"/>` : '';
  const step = Math.ceil(n / 6);
  const xl = labels.map((l, i) => (i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="${COLORS.text}">${esc(l)}</text>` : '')).join('');
  const lines = series.map((s) => {
    const pts = s.points.map((p, i) => (p.y === null || p.y === undefined ? null : [x(i), y(p.y), p.y])).filter(Boolean);
    if (!pts.length) return '';
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="${s.color}"/>`).join('')}<text x="${Math.min(last[0], W - R - 2)}" y="${last[1] - 7}" text-anchor="end" font-size="10" font-weight="700" fill="${s.color}">${fmt(last[2])}${pct ? '%' : unit}</text>`;
  }).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução">${grid}${zeroLine}${xl}${lines}</svg>${legend}`;
}

// barras empilhadas: [{label, a, b}] com linha de meta
export function stackedBars(data, { goal = null, aName = 'Musculação', bName = 'Só cardio', height = 150 } = {}) {
  const W = 340, H = height, L = 22, R = 8, T = 12, B = 22;
  const max = Math.max(goal || 0, ...data.map((d) => d.a + d.b), 1) + 0.5;
  const bw = (W - L - R) / data.length;
  const y = (v) => T + ((max - v) / max) * (H - T - B);
  const bars = data.map((d, i) => {
    const x0 = L + i * bw + bw * 0.18, w = bw * 0.64;
    const ya = y(d.a), yb = y(d.a + d.b);
    return `${d.a ? `<rect x="${x0}" y="${ya}" width="${w}" height="${y(0) - ya}" rx="3" fill="${COLORS.dark}"/>` : ''}${d.b ? `<rect x="${x0}" y="${yb}" width="${w}" height="${ya - yb}" rx="3" fill="${COLORS.rose}"/>` : ''}<text x="${x0 + w / 2}" y="${(d.a + d.b ? yb : y(0)) - 4}" text-anchor="middle" font-size="10" font-weight="700" fill="${COLORS.text}">${d.a + d.b || ''}</text><text x="${x0 + w / 2}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="${COLORS.text}">${esc(d.label)}</text>`;
  }).join('');
  const g = goal ? `<line x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" stroke="${COLORS.wine}" stroke-dasharray="4 3" stroke-width="1.5"/><text x="${W - R}" y="${y(goal) - 4}" text-anchor="end" font-size="9.5" fill="${COLORS.wine}" font-weight="700">meta ${goal}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras por semana"><line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="${COLORS.line}"/>${bars}${g}</svg>
  <div class="legend"><span><i style="background:${COLORS.dark}"></i>${esc(aName)}</span><span><i style="background:${COLORS.rose}"></i>${esc(bName)}</span></div>`;
}
