// Guia de cardio por regras: tempo, velocidade/regulagem e intensidade para cada modalidade
import { goalsOf, analyzeProfile } from './templates.js';

export const CARDIO_MODALITIES = ['Caminhada ao ar livre', 'Corrida ao ar livre', 'Esteira plana', 'Esteira inclinada', 'Bicicleta', 'Elíptico', 'Escada', 'Remo', 'Pular corda'];

// Campos que fazem sentido em cada modalidade (pular corda e escada não têm distância em km)
const FIELDS = {
  'Caminhada ao ar livre': { km: true, speed: 'Ritmo (opcional)', ph: 'Ex.: 6 km/h ou 10 min/km' },
  'Corrida ao ar livre': { km: true, speed: 'Ritmo (opcional)', ph: 'Ex.: 6:30 min/km' },
  'Esteira plana': { km: true, speed: 'Velocidade (opcional)', ph: 'Ex.: 6 km/h' },
  'Esteira inclinada': { km: true, speed: 'Velocidade e inclinação (opcional)', ph: 'Ex.: 5 km/h, 12%' },
  'Bicicleta': { km: true, speed: 'Nível ou carga (opcional)', ph: 'Ex.: nível 8' },
  'Elíptico': { km: true, speed: 'Nível (opcional)', ph: 'Ex.: nível 6' },
  'Escada': { km: false, speed: 'Nível ou andares (opcional)', ph: 'Ex.: nível 5, 40 andares' },
  'Remo': { km: true, speed: 'Ritmo (opcional)', ph: 'Ex.: 2:30 por 500 m' },
  'Pular corda': { km: false, speed: 'Séries ou saltos (opcional)', ph: 'Ex.: 10 × 1 min, 800 saltos' },
};
export const cardioFields = (m) => FIELDS[m] || { km: true, speed: 'Velocidade ou nível (opcional)', ph: 'Ex.: 6 km/h, nível 8' };

// Minutos por sessão conforme os objetivos [mín, máx]
function minutesFor(goals, level) {
  const g = new Set(goals);
  let r = [20, 30];
  if (g.has('secar')) r = [30, 40];
  else if (g.has('saude')) r = [25, 35];
  else if (g.has('recomposicao')) r = [20, 30];
  else if (g.has('massa') || g.has('forca')) r = [15, 20];
  if (level === 'iniciante') r = [Math.max(15, r[0] - 5), Math.max(20, r[1] - 10)];
  return r;
}

// Por modalidade: velocidade/regulagem por nível
const GUIDE = {
  'Caminhada ao ar livre': {
    iniciante: 'Caminhada em ritmo firme, cerca de 5 a 5,5 km/h (1 km a cada 11–12 min).',
    intermediario: 'Caminhada rápida, cerca de 5,5 a 6,5 km/h. Inclua subidas se tiver.',
    avancado: 'Caminhada bem rápida, 6,5 km/h ou mais, ou trechos de trote leve.',
    tip: 'Passos curtos e rápidos, braços balançando. Tênis confortável e água.' },
  'Corrida ao ar livre': {
    iniciante: 'Intervalado: 1 min trotando (7–8 km/h) + 2 min caminhando. Repita até completar o tempo.',
    intermediario: 'Trote contínuo e leve, cerca de 8 a 9,5 km/h (1 km em 6:20–7:30).',
    avancado: 'Corrida contínua em ritmo confortável, 9,5 km/h ou mais; 1 vez por semana pode ser intervalada.',
    tip: 'Se faltar o ar a ponto de não conseguir falar, diminua. Comece pelo intervalado se não corre há tempo.' },
  'Esteira plana': {
    iniciante: 'Caminhada a 5,0–5,5 km/h, inclinação 0 a 1%.',
    intermediario: 'Caminhada rápida a 5,5–6,5 km/h, inclinação 1%. Ou alterne 2 min a 6,5 + 1 min a 8 km/h.',
    avancado: 'Trote a 8–9,5 km/h, inclinação 1%, ou intervalado 1 min rápido/2 min leve.',
    tip: 'Deixe a inclinação em 1% para simular a rua. Evite se segurar nas barras.' },
  'Esteira inclinada': {
    iniciante: 'Inclinação 5 a 8%, velocidade 4,0–4,8 km/h.',
    intermediario: 'Inclinação 8 a 12%, velocidade 4,8–5,5 km/h.',
    avancado: 'Inclinação 12 a 15%, velocidade 5,0–5,8 km/h.',
    tip: 'Sem se segurar na esteira: se precisar segurar, baixe a inclinação.' },
  'Bicicleta': {
    iniciante: 'Carga leve a moderada (nível 4–6 de 20), 70–80 pedaladas por minuto.',
    intermediario: 'Carga moderada (nível 6–9), 80–90 pedaladas por minuto.',
    avancado: 'Carga moderada a alta (nível 8–12), 80–95 rpm; pode intercalar 30 s forte / 90 s leve.',
    tip: 'Banco na altura do quadril: com o pedal embaixo, o joelho fica quase estendido.' },
  'Elíptico': {
    iniciante: 'Resistência 4–6 de 20, ritmo de 55–65 passadas por minuto.',
    intermediario: 'Resistência 6–9, 60–70 passadas por minuto.',
    avancado: 'Resistência 9–12, 65–75 passadas por minuto; use os braços.',
    tip: 'Apoie o pé inteiro e empurre também com os braços.' },
  'Escada': {
    iniciante: 'Nível 3–5 (cerca de 40–50 degraus por minuto).',
    intermediario: 'Nível 5–7 (50–65 degraus por minuto).',
    avancado: 'Nível 7–9 (65–80 degraus por minuto).',
    tip: 'Tronco ereto, sem apoiar o peso nos braços. É intenso: comece com menos tempo.' },
  'Remo': {
    iniciante: '20–22 remadas por minuto, resistência 3–5.',
    intermediario: '22–26 remadas por minuto, resistência 4–6.',
    avancado: '24–28 remadas por minuto, resistência 5–7; pode fazer blocos de 500 m.',
    tip: 'A força vem das pernas primeiro, depois tronco e braços.' },
  'Pular corda': {
    iniciante: 'Blocos de 30 s pulando + 30 s parada.',
    intermediario: 'Blocos de 1 min pulando + 30 s parada.',
    avancado: 'Blocos de 2 min pulando + 30 s parada.',
    tip: 'Pulos baixos, na ponta dos pés. Evite em dias de treino pesado de pernas.' },
};

const INTENSITY_TEXT = {
  leve: 'Leve: dá para conversar normalmente.',
  moderada: 'Moderada: dá para falar frases curtas, mas não cantar.',
  intensa: 'Intensa: só consegue falar poucas palavras.',
};

// FC máxima estimada (Tanaka): 208 − 0,7 × idade
export function heartRange(age, lo = 0.6, hi = 0.75) {
  if (!age) return null;
  const max = 208 - 0.7 * age;
  return [Math.round(max * lo), Math.round(max * hi)];
}

const LEVELS = ['iniciante', 'intermediario', 'avancado'];
const IMPACT = /Corrida|Pular corda|Escada/;
export function cardioSuggestion(modality, profile, age) {
  const A = analyzeProfile(profile || {});
  age = age ?? A.age;
  const goals = goalsOf(profile);
  const baseLevel = profile?.level || 'iniciante';
  // 60+, IMC alto, coração ou gestação: ritmo um nível mais leve
  const level = LEVELS[Math.max(0, LEVELS.indexOf(baseLevel) - A.paceDown)] || 'iniciante';
  const g = GUIDE[modality];
  let [mn, mx] = minutesFor(goals, level);
  if (A.bmi && A.bmi < 18.5) [mn, mx] = [15, 20];
  mn = Math.max(10, mn + A.minutesShift); mx = Math.max(mn + 5, mx + A.minutesShift);
  let pace = g ? g[level] || g.intermediario : 'Ritmo em que você consiga falar frases curtas.';
  // sem tiros/intervalos fortes para quem deve ficar no moderado
  if (A.cardioCap !== 'intensa' && /tiro|Intervalado|forte/i.test(pace)) pace = g?.iniciante || pace;
  const intervalado = /Intervalado|intercalar|Blocos/.test(pace);
  const intensity = A.cardioSug;
  const hr = heartRange(age, ...HR_PCT[intensity === 'leve' ? 'leveMod' : intensity]);
  const warns = [];
  if (IMPACT.test(modality || '')) {
    if (A.limits.includes('joelho') || A.limits.includes('quadril')) warns.push('Como você tem dor no joelho ou no quadril, prefira bicicleta, elíptico ou caminhada: têm menos impacto.');
    else if (A.limits.includes('gestante')) warns.push('Na gestação, prefira caminhada, bicicleta ou elíptico: sem impacto e sem risco de queda.');
    else if (A.limits.includes('equilibrio') && modality !== 'Corrida ao ar livre') warns.push('Como você marcou pouco equilíbrio, prefira modalidades com apoio, como bicicleta ou elíptico.');
    else if (A.impactTip) warns.push('Se sentir desconforto nas articulações, bicicleta, elíptico e caminhada têm menos impacto. Comece com pouco tempo e aumente aos poucos.');
  }
  if (A.limits.includes('cardiaco') || A.limits.includes('hipertensao')) warns.push('Pressão alta/coração: fique no leve a moderado, aqueça e desaqueça 5 min e pare se sentir dor no peito, tontura ou falta de ar. Siga a liberação do seu médico.');
  return {
    warn: warns.join(' '),
    minutes: Math.round((mn + mx) / 2 / 5) * 5,
    range: [mn, mx],
    pace,
    tip: g?.tip || '',
    intensity,
    intensityLabel: intensity === 'leve' ? 'Leve a moderada' : 'Moderada',
    feel: INTENSITY_TEXT[intensity === 'leve' ? 'leve' : 'moderada'],
    hr,
    intervalado,
    cap: A.cardioCap,
  };
}

// ---------------- Leve x moderada x intensa, por modalidade ----------------
// Faixas de batimento (% da frequência máxima estimada): leve 50–60%, moderada 60–75%, intensa 75–90%
const HR_PCT = { leve: [0.5, 0.6], moderada: [0.6, 0.75], intensa: [0.75, 0.9], leveMod: [0.5, 0.7] };
const TALK = {
  leve: 'Dá para conversar normalmente. Esforço 3–4 de 10.',
  moderada: 'Dá para falar frases curtas, mas não cantar. Esforço 5–6 de 10.',
  intensa: 'Só consegue falar poucas palavras. Esforço 7–8 de 10.',
};
const HOW = {
  'Caminhada ao ar livre': { leve: 'Passeio sem pressa, cerca de 4–5 km/h.', moderada: 'Caminhada firme, 5–6 km/h, braços balançando.', intensa: 'Caminhada muito rápida (6,5 km/h ou mais), subidas ou trechos de trote.' },
  'Corrida ao ar livre': { leve: 'Trote bem leve, quase caminhando. Pode alternar com caminhada.', moderada: 'Corrida confortável e contínua, respiração ritmada.', intensa: 'Corrida forte ou tiros curtos (ex.: 1 min forte + 2 min leve).' },
  'Esteira plana': { leve: '4–5 km/h, inclinação 0–1%.', moderada: '5,5–6,5 km/h caminhando rápido ou 7–8 km/h em trote, inclinação 1%.', intensa: 'Corrida a 8,5 km/h ou mais, ou tiros (1 min rápido + 2 min leve).' },
  'Esteira inclinada': { leve: '4–4,5 km/h, inclinação 3–6%.', moderada: '4,5–5,5 km/h, inclinação 8–12%, sem segurar no apoio.', intensa: '5–6 km/h, inclinação 12–15%, sem segurar no apoio.' },
  'Bicicleta': { leve: 'Carga leve, pedalada solta (cerca de 60–70 giros por minuto).', moderada: 'Carga média, 70–90 giros por minuto: as pernas trabalham, mas dá para manter.', intensa: 'Carga alta ou tiros (30 s forte + 1 min leve).' },
  'Elíptico': { leve: 'Nível baixo, movimento solto.', moderada: 'Nível médio, ritmo constante usando os braços.', intensa: 'Nível alto, ou tiros de 1 min mais rápidos.' },
  'Escada': { leve: 'Nível baixo, subindo devagar sem se apoiar.', moderada: 'Nível médio, ritmo constante, mãos só de leve no apoio.', intensa: 'Nível alto: difícil manter por mais de alguns minutos.' },
  'Remo': { leve: 'Remada solta, cerca de 18–20 remadas por minuto.', moderada: '22–26 remadas por minuto, empurrando com as pernas.', intensa: '28 ou mais remadas por minuto, ou tiros de 250–500 m.' },
  'Pular corda': { leve: 'Pulos baixos e lentos, com pausas longas (30 s pulando + 30 s parada).', moderada: 'Blocos de 1 min pulando + 30 s parada.', intensa: 'Ritmo rápido ou blocos de 2 min com pausas curtas.' },
};
const HOW_GENERIC = { leve: 'Ritmo tranquilo, sem pressa.', moderada: 'Ritmo constante, você sente que está trabalhando.', intensa: 'Ritmo forte, difícil de manter por muito tempo.' };
export function intensityGuide(modality, age, profile) {
  const how = HOW[modality] || HOW_GENERIC;
  const cap = profile ? analyzeProfile(profile).cardioCap : 'intensa';
  return ['leve', 'moderada', 'intensa'].map((k) => ({ key: k, how: how[k], talk: TALK[k], hr: heartRange(age, ...HR_PCT[k]), blocked: cap === 'moderada' && k === 'intensa' }));
}
