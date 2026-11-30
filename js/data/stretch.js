// Alongamento antes da musculação: simples, estático, sem máquinas e sem cardio.
// Alonga os músculos trabalhados no dia, na duração escolhida pela pessoa (5, 10 ou 15 min).
// Base: alongamento estático curto (até ~60 s por músculo) tem efeito pequeno ou nulo sobre a força
// (Behm et al., Appl Physiol Nutr Metab, 2016; Kay & Blazevich, Med Sci Sports Exerc, 2012).
import { EXERCISES } from './exercises.js';
import { analyzeProfile } from './templates.js';

export const STRETCH_OPTIONS = [5, 10, 15];

// Figuras desenhadas para as posições sem foto adequada no banco de domínio público
const FIG = {
  quad_stand: { p: { hip: [76, 57], thigh: 272, shin: 96, trunk: 90, upper: 268, fore: 272, leg2: { thigh: 270, shin: 270 }, arm2: { upper: 12, fore: 12 } }, e: [['line', 118, 18, 118, 110, 4]], hl: ['quad'] },
  glute_seat: { p: { hip: [66, 84], thigh: 18, shin: 300, ls: 10, trunk: 72, upper: 300, fore: 340, leg2: { thigh: 0, shin: 270 } }, e: [['bench', 44, 88, 40, 22]], hl: ['glute'] },
};

// Cada alongamento: músculo, posição, foto (ou figura), lados, segundos e cuidados.
// pos: 'pe' (em pé), 'sentado' (banco), 'chao-costas', 'chao-lado', 'ajoelhado', 'quatro'
const S = {
  quad_stand: { m: 'quad', name: 'Quadríceps em pé, segurando o pé', pos: 'pe', fig: 'quad_stand', sides: true, how: 'Apoie uma mão na parede, dobre o joelho e segure o pé atrás do corpo. Joelhos juntos e quadril encaixado, sem arquear as costas.', knee: true, oneLeg: true, wall: true },
  quad_side: { m: 'quad', name: 'Quadríceps deitado de lado', pos: 'chao-lado', img: 'quad_side', sides: true, how: 'Deitado(a) de lado, segure o pé de cima e leve o calcanhar em direção ao glúteo, sem arquear as costas.', knee: true },
  hipflex_stand: { m: 'flexores', name: 'Frente do quadril em pé (passo à frente)', pos: 'pe', img: 'hipflex_stand', sides: true, knee: true, how: 'Dê um passo grande à frente, dobre um pouco o joelho da frente e leve o quadril para a frente, com o tronco reto. Sinta a frente da coxa de trás.' },
  hipflex_kneel: { m: 'flexores', name: 'Frente do quadril ajoelhado(a)', pos: 'ajoelhado', img: 'hipflex_kneel', sides: true, how: 'Um joelho no chão (sobre um colchonete) e o outro pé à frente. Leve o quadril para a frente sem arquear as costas.' },
  ham_seat: { m: 'post', name: 'Posterior de coxa sentado(a) no banco', pos: 'sentado', img: 'ham_seat', sides: true, spineFlex: true, how: 'Sentado(a) na ponta do banco, estique uma perna à frente com o calcanhar no chão e incline o tronco à frente com a coluna reta.' },
  ham_lying: { m: 'post', name: 'Posterior de coxa deitado(a)', pos: 'chao-costas', img: 'ham_lying', sides: true, how: 'Deitado(a) de costas, segure atrás da coxa e estique a perna para cima até sentir a parte de trás, sem forçar.' },
  glute_lying: { m: 'glute', name: 'Glúteo deitado(a) (figura 4)', pos: 'chao-costas', img: 'glute_lying', sides: true, how: 'Deitado(a) de costas, cruze o tornozelo sobre o joelho oposto e puxe a coxa de baixo em direção ao peito.' },
  glute_seat: { m: 'glute', name: 'Glúteo sentado(a) no banco (figura 4)', pos: 'sentado', fig: 'glute_seat', sides: true, spineFlex: true, how: 'Sentado(a), apoie o tornozelo sobre o joelho oposto e incline o tronco à frente com a coluna reta.' },
  groin_seat: { m: 'adut', name: 'Parte interna da coxa sentado(a) no chão', pos: 'chao-sentado', img: 'groin_seat', sides: false, how: 'Sentado(a), junte as solas dos pés e deixe os joelhos caírem para os lados. Incline o tronco à frente devagar.' },
  calf_wall: { m: 'calf', name: 'Panturrilha na parede', pos: 'pe', img: 'calf_wall', sides: true, how: 'Mãos na parede, uma perna atrás esticada com o calcanhar no chão. Leve o quadril para a frente.' },
  soleus_stand: { m: 'soleo', name: 'Panturrilha com o joelho dobrado', pos: 'pe', img: 'soleus_stand', sides: true, how: 'Um pé atrás, calcanhar no chão, dobre os dois joelhos até sentir a parte baixa da panturrilha. Use a parede se precisar.' },
  chest_elbows: { m: 'chest', name: 'Peitoral em pé (cotovelos para trás)', pos: 'pe', img: 'chest_elbows', sides: false, how: 'Mãos na parte de trás da cintura, leve os cotovelos para trás e abra o peito, sem projetar a cabeça.' },
  shoulder_cross: { m: 'shoulder', name: 'Ombro cruzando o braço', pos: 'pe', img: 'shoulder_cross', sides: true, how: 'Leve um braço esticado na frente do peito e puxe-o com o outro braço, ombros baixos.' },
  lat_wall: { m: 'lat', name: 'Dorsal na parede', pos: 'pe', img: 'lat_wall', sides: true, how: 'De frente para a parede, apoie o antebraço acima da cabeça e leve o tronco em direção à parede até sentir a lateral das costas.', overhead: true },
  lat_seat: { m: 'lat', name: 'Lateral do tronco sentado(a)', pos: 'sentado', img: 'lat_seat', sides: true, spineFlex: true, how: 'Sentado(a), eleve um braço e incline o tronco para o lado oposto, sem girar.', overhead: true },
  upperback: { m: 'upper', name: 'Parte alta das costas', pos: 'pe', img: 'upperback', sides: false, how: 'Entrelace os dedos à frente, empurre as mãos para longe e arredonde a parte alta das costas.' },
  triceps_over: { m: 'triceps', name: 'Tríceps acima da cabeça', pos: 'pe', img: 'triceps_over', sides: true, how: 'Leve a mão às costas por cima da cabeça e empurre o cotovelo de leve com a outra mão.', overhead: true },
  triceps_cross: { m: 'triceps', name: 'Tríceps e ombro com o braço cruzado', pos: 'pe', img: 'triceps_cross', sides: true, how: 'Braço dobrado na frente do peito; com a outra mão, puxe o cotovelo em direção ao ombro oposto.' },
  biceps_back: { m: 'biceps', name: 'Bíceps com as mãos para trás', pos: 'pe', img: 'biceps_back', sides: false, wrist: true, how: 'Entrelace as mãos atrás do corpo, braços esticados, e afaste-as devagar das costas.' },
  wrist_pull: { m: 'forearm', name: 'Antebraço e punho', pos: 'pe', img: 'wrist_pull', sides: true, wrist: true, how: 'Braço esticado à frente, palma para baixo; com a outra mão puxe os dedos em sua direção, devagar.' },
  side_stand: { m: 'core', name: 'Lateral do tronco em pé', pos: 'pe', img: 'side_stand', sides: true, spineFlex: true, overhead: true, how: 'Em pé, eleve um braço e incline o tronco para o lado oposto, sem girar o quadril.' },
  childs: { m: 'lower', name: 'Lombar (postura da criança)', pos: 'ajoelhado', img: 'childs', sides: false, headDown: true, spineFlex: true, how: 'Ajoelhado(a), sente sobre os calcanhares e leve os braços à frente, soltando as costas.' },
  back_chair: { m: 'lower', name: 'Lombar sentado(a) no banco', pos: 'sentado', img: 'back_chair', sides: false, headDown: true, spineFlex: true, how: 'Sentado(a), pés afastados, incline o tronco à frente e deixe os braços e a cabeça soltos entre as pernas.' },
};

// Ordem de preferência por músculo: a primeira opção segura para a pessoa é escolhida
const BY_MUSCLE = {
  quad: ['quad_stand', 'quad_side'],
  flexores: ['hipflex_stand', 'hipflex_kneel'],
  post: ['ham_seat', 'ham_lying'],
  glute: ['glute_seat', 'glute_lying'],
  adut: ['groin_seat'],
  calf: ['calf_wall'],
  soleo: ['soleus_stand'],
  chest: ['chest_elbows'],
  shoulder: ['shoulder_cross'],
  lat: ['lat_wall', 'lat_seat'],
  upper: ['upperback'],
  triceps: ['triceps_over', 'triceps_cross'],
  biceps: ['biceps_back'],
  forearm: ['wrist_pull'],
  core: ['side_stand'],
  lower: ['back_chair', 'childs'],
};
const LABEL = { quad: 'quadríceps', flexores: 'frente do quadril', post: 'posterior de coxa', glute: 'glúteos', adut: 'parte interna da coxa', calf: 'panturrilha', soleo: 'panturrilha (sóleo)', chest: 'peitoral', shoulder: 'ombros', lat: 'dorsais', upper: 'parte alta das costas', triceps: 'tríceps', biceps: 'bíceps', forearm: 'antebraço', core: 'lateral do tronco', lower: 'lombar' };

// Músculos que cada grupo do exercício pede para alongar (principal pesa 3, complementar 1)
const GROUP_MUSCLES = {
  'Quadríceps': [['quad', 3], ['glute', 1], ['flexores', 1]], 'Glúteos': [['glute', 3], ['flexores', 1]], 'Posteriores': [['post', 3], ['lower', 1]],
  'Adutores': [['adut', 3]], 'Panturrilhas': [['calf', 3]], 'Costas': [['lat', 3], ['upper', 1], ['biceps', 1]], 'Peito': [['chest', 3], ['shoulder', 1], ['triceps', 1]],
  'Ombros': [['shoulder', 3], ['triceps', 1]], 'Bíceps': [['biceps', 3], ['forearm', 1]], 'Tríceps': [['triceps', 3]], 'Abdômen': [['core', 2], ['lower', 1]],
};
const EXTRA = { seated_calf_raise: [['soleo', 3]], rdl_db: [['post', 2], ['lower', 1]], rdl_barbell: [['post', 2], ['lower', 1]], stiff_smith: [['post', 2], ['lower', 1]], hip_thrust_bb: [['flexores', 1]], hip_thrust_machine: [['flexores', 1]], bulgarian_split_squat: [['flexores', 2]], reverse_lunge_db: [['flexores', 2]] };

// Regiões que NÃO são alongadas quando a pessoa tem dor ali: não basta mudar a posição.
// Sem alternativa realmente segura, o app não recomenda e explica o motivo.
const REGION_SKIP = {
  punho: ['forearm'],
  ombro: ['shoulder', 'chest', 'lat', 'triceps', 'biceps', 'upper'],
  lombar: ['lower', 'core'],
  quadril: ['glute', 'flexores', 'adut', 'quad', 'post'],
  joelho: ['quad', 'flexores'],
};
const LIMIT_NAME = { punho: 'no punho', ombro: 'no ombro', lombar: 'na lombar', quadril: 'no quadril', joelho: 'no joelho' };
function blockedBy(m, lim) { return Object.keys(REGION_SKIP).find((k) => lim.has(k) && REGION_SKIP[k].includes(m)) || null; }

// Uma posição é adequada para a pessoa?
function allowed(st, lim) {
  if (lim.has('chao') && /^chao|ajoelhado|quatro/.test(st.pos)) return false;          // dificuldade para ir ao chão
  if (lim.has('gestante') && st.pos === 'chao-costas') return false;                     // nada de barriga para cima
  if (lim.has('joelho') && (st.pos === 'ajoelhado' || st.knee)) return false;            // flexão do joelho ou apoio no joelho
  if (lim.has('equilibrio') && st.oneLeg && !st.wall) return false;                      // (o de quadríceps em pé usa a parede)
  if (lim.has('ombro') && (st.overhead || st.m === 'shoulder')) return false;            // braço acima da cabeça ou ombro
  if (lim.has('punho') && (st.pos === 'quatro' || st.wrist)) return false;               // carga ou extensão do punho
  if (lim.has('lombar') && st.spineFlex) return false;                                   // inclinar/flexionar a coluna
  if ((lim.has('hipertensao') || lim.has('cardiaco') || lim.has('gestante')) && st.headDown) return false; // cabeça abaixo do coração
  return true;
}

export function stretchFor(day, profile = {}) {
  const minutes = STRETCH_OPTIONS.includes(Number(profile.stretchMin)) ? Number(profile.stretchMin) : 10;
  const A = analyzeProfile(profile);
  const lim = new Set(A.limits);
  const exs = (day?.exercises || []).map((e) => EXERCISES[e.exId]).filter(Boolean);
  // Peso de cada músculo no treino do dia (exercícios do início pesam mais)
  const w = {};
  exs.forEach((ex, i) => {
    const k = i < 2 ? 1.5 : 1;
    for (const [m, v] of [...(GROUP_MUSCLES[ex.group] || []), ...(EXTRA[ex.id] || [])]) w[m] = (w[m] || 0) + v * k;
  });
  const order = Object.entries(w).sort((a, b) => b[1] - a[1]);
  const main = order.filter(([, v]) => v >= 3).map(([m]) => m);      // músculos trabalhados diretamente
  const related = order.filter(([, v]) => v < 3).map(([m]) => m);    // músculos que ajudam no treino do dia
  // Duração: 5 min → só os principais, 20 s; 10 min → principais e de apoio, 30 s; 15 min → todos, 30 s, e 2ª posição para os principais
  const hold = minutes === 5 ? 20 : 30;
  const pool = minutes === 5 ? main : [...main, ...related];
  const budget = minutes * 60;
  const items = []; let used = 0; const skipped = [];
  const cost = (st) => (st.sides ? hold * 2 : hold) + 15; // + troca de posição
  const pickFor = (m, n = 0) => (BY_MUSCLE[m] || []).map((id) => ({ id, ...S[id] })).filter((st) => allowed(st, lim))[n];
  const regionNotes = {};
  for (const m of pool) {
    const by = blockedBy(m, lim);
    if (by) { (regionNotes[by] ||= []).push(LABEL[m]); continue; }
    const st = pickFor(m);
    if (!st) { skipped.push(LABEL[m]); continue; }
    if (items.some((x) => x.id === st.id)) continue;
    if (used + cost(st) > budget + 20) break;
    items.push({ ...st, hold, muscle: LABEL[m] }); used += cost(st);
  }
  if (minutes === 15) for (const m of main) {
    if (blockedBy(m, lim)) continue;
    const st = pickFor(m, 1);
    if (!st || items.some((x) => x.id === st.id)) continue;
    if (used + cost(st) > budget) break;
    items.push({ ...st, hold, muscle: LABEL[m] }); used += cost(st); // posição diferente, mesmo músculo: no máximo ~60 s por músculo
  }
  const notes = [
    'Alongue até sentir uma tensão leve, nunca dor. Respire normalmente e não balance.',
    'O alongamento é uma preparação complementar: não substitui as séries leves no início da musculação, a técnica correta nem o acompanhamento de um profissional, e sozinho não evita lesões.',
  ];
  for (const [k, list] of Object.entries(regionNotes)) notes.push(`Sem alongamento de ${[...new Set(list)].join(', ')} hoje por causa da dor ${LIMIT_NAME[k]}: alongar perto da região dolorida pode piorar. Peça orientação a um profissional sobre o que fazer.`);
  if (skipped.length) notes.push(`Ficou de fora (nenhuma posição adequada para você): ${[...new Set(skipped)].join(', ')}.`);
  const est = items.length ? Math.max(1, Math.round(used / 60)) : 0;
  if (items.length && est < minutes - 1) notes.push(`Para os músculos do treino de hoje, ${est} minutos já cobrem tudo. Não acrescentamos alongamentos sem necessidade.`);
  return { minutes, estimate: est, items: items.map((x) => ({ id: x.id, name: x.name, muscle: x.muscle, how: x.how, dose: `${x.hold} s${x.sides ? ' cada lado' : ''}`, img: x.img ? `img/st/${x.img}.jpg` : null, fig: x.fig ? FIG[x.fig] : null })), notes };
}
