// Banco de exercícios do Atelier Forma
import { LOWER } from './ex-lower.js';
import { UPPER } from './ex-upper.js';

export const EXERCISE_LIST = [...LOWER, ...UPPER];
export const EXERCISES = Object.fromEntries(EXERCISE_LIST.map((e) => [e.id, e]));

export const GROUPS = ['Glúteos', 'Quadríceps', 'Posteriores', 'Adutores', 'Panturrilhas', 'Costas', 'Peito', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen'];
export const REGION_OF_GROUP = {
  'Glúteos': 'Inferiores', 'Quadríceps': 'Inferiores', 'Posteriores': 'Inferiores', 'Adutores': 'Inferiores', 'Panturrilhas': 'Inferiores',
  'Costas': 'Superiores', 'Peito': 'Superiores', 'Ombros': 'Superiores', 'Bíceps': 'Superiores', 'Tríceps': 'Superiores',
  'Abdômen': 'Core',
};
export const EQUIPMENTS = ['Barra', 'Halteres', 'Máquina', 'Polia', 'Peso corporal', 'Elástico'];
export const LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];
export const PATTERNS = [...new Set(EXERCISE_LIST.map((e) => e.pattern))];

export const SUB_TYPES = {
  eq: { label: 'Equivalente', hint: 'Mesmo músculo e mesma função' },
  var: { label: 'Variação', hint: 'Mesmo padrão, com diferença de estímulo' },
  comp: { label: 'Complementar', hint: 'Mesma região, função diferente — não é troca direta' },
};

// Lê a faixa de repetições de um texto como "8–12", "10 cada lado", "30–45s"
export function parseReps(text = '') {
  const t = String(text);
  const isMin = /\d\s*min/i.test(t); // "1 min" ou "1–2 min" vira segundos
  const nums = (t.match(/\d+/g) || []).map(Number).map((n) => (isMin ? n * 60 : n));
  const timed = isMin || /\d\s*s\b|seg/i.test(t);
  if (!nums.length) return { min: null, max: null, timed };
  const a = nums[0], b = nums.length > 1 ? nums[1] : nums[0];
  return { min: Math.min(a, b), max: Math.max(a, b), timed };
}
