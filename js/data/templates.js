// Modelos de treino e gerador de sugestões por regras (sem IA)
import { EXERCISES } from './exercises.js';

export const GOALS = {
  recomposicao: { label: 'Recomposição corporal', hint: 'Perder gordura e ganhar/manter músculo ao mesmo tempo' },
  secar: { label: 'Secar / perder gordura', hint: 'Prioridade na redução de gordura, mantendo a massa muscular' },
  massa: { label: 'Ganhar massa muscular', hint: 'Hipertrofia, aumento de músculo' },
  forca: { label: 'Ganhar força', hint: 'Levantar mais peso nos exercícios principais' },
  saude: { label: 'Saúde e condicionamento', hint: 'Treinar com regularidade, sem meta estética específica' },
};

// Combina vários objetivos em um só para definir séries, repetições e cardio
export function effectiveGoal(goals) {
  const g = new Set((goals || []).filter(Boolean));
  if (!g.size) return 'recomposicao';
  if (g.size === 1) return [...g][0];
  if (g.has('recomposicao')) return 'recomposicao';
  if (g.has('secar') && (g.has('massa') || g.has('forca'))) return 'recomposicao';
  if (g.has('massa')) return 'massa';
  if (g.has('forca')) return 'forca';
  if (g.has('secar')) return 'secar';
  return 'saude';
}
export function goalsOf(profile) { return profile?.goals?.length ? profile.goals : profile?.goal ? [profile.goal] : []; }
export function goalsLabel(profile) { return goalsOf(profile).map((k) => GOALS[k]?.label).filter(Boolean).join(' + '); }
export function cardioFor(profile) {
  const gs = goalsOf(profile);
  const A = analyzeProfile(profile || {});
  if (A.bmi && A.bmi < 18.5) return { perWeek: 1, text: '1 a 2 sessões leves de 15–20 min, só para a saúde do coração: com o IMC baixo, o foco é ganhar massa.' };
  const per = Math.max(...gs.map((k) => CARDIO_SUGGESTION[k]?.perWeek ?? 2), 2);
  const key = gs.includes('secar') ? 'secar' : effectiveGoal(gs);
  let text = CARDIO_SUGGESTION[key]?.text || CARDIO_SUGGESTION.recomposicao.text;
  if (A.cardioCap !== 'intensa') text = text.replace(/ Uma delas pode ser intervalada[^.]*\./, '') + (A.cardioSug === 'leve' ? ' Para você: leve a moderado, sem tiros.' : ' Para você: até moderado, sem tiros.');
  if (A.lowImpact) text += ' Prefira bicicleta, elíptico ou caminhada (menos impacto).';
  else if (A.impactTip || A.limits.includes('joelho') || A.limits.includes('quadril')) text += ' Se sentir desconforto nas articulações, bicicleta, elíptico e caminhada têm menos impacto.';
  return { perWeek: per, text };
}

export const LEVEL_OPTIONS = {
  iniciante: { label: 'Iniciante', hint: 'Menos de 6 meses de treino ou voltando agora' },
  intermediario: { label: 'Intermediário', hint: '6 meses a 2 anos treinando com regularidade' },
  avancado: { label: 'Avançado', hint: 'Mais de 2 anos, conhece bem a técnica' },
};

export const FOCUS_OPTIONS = ['Glúteos', 'Pernas', 'Costas', 'Peito', 'Ombros', 'Braços', 'Abdômen'];
const FOCUS_GROUPS = { 'Glúteos': ['Glúteos'], 'Pernas': ['Quadríceps', 'Posteriores', 'Adutores', 'Panturrilhas'], 'Costas': ['Costas'], 'Peito': ['Peito'], 'Ombros': ['Ombros'], 'Braços': ['Bíceps', 'Tríceps'], 'Abdômen': ['Abdômen'] };

// Dores, limitações, mobilidade e condições de saúde.
// Cada item muda o plano por um motivo próprio (exercícios que saem, dose, cardio) e alguns pedem avaliação profissional.
export const LIMIT_GROUPS = {
  'Dor ou limitação': { joelho: 'Joelho', lombar: 'Lombar / coluna', ombro: 'Ombro', punho: 'Punho / cotovelo', quadril: 'Quadril' },
  'Mobilidade e equilíbrio': { chao: 'Dificuldade para deitar e levantar do chão', equilibrio: 'Pouco equilíbrio ou medo de cair' },
  'Saúde': { hipertensao: 'Pressão alta', cardiaco: 'Doença do coração', diabetes: 'Diabetes', gestante: 'Gestante', sintomas: 'Dor no peito, desmaio ou falta de ar fora do normal ao fazer esforço' },
};
export const LIMIT_OPTIONS = Object.assign({}, ...Object.values(LIMIT_GROUPS));
// Exercícios que exigem equilíbrio ou deitar e levantar do chão
const BALANCE = ['bulgarian_split_squat', 'reverse_lunge_db', 'rdl_unilateral', 'single_leg_hip_thrust', 'copenhagen_plank', 'nordic_assisted', 'step_up_glute', 'single_leg_calf_raise'];
const FLOOR = ['push_up', 'glute_bridge_floor', 'swiss_ball_leg_curl', 'side_lying_abduction', 'dead_bug', 'side_plank', 'plank', 'bench_dip', 'hanging_knee_raise', 'copenhagen_plank', 'single_leg_hip_thrust'];
const LIMIT_AVOID = {
  joelho: ['squat_free_bb', 'smith_squat', 'hack_squat', 'bulgarian_split_squat', 'reverse_lunge_db', 'step_up_glute', 'sumo_squat_db', 'leg_extension', 'nordic_assisted', 'leg_press_unilateral'],
  lombar: ['squat_free_bb', 'smith_squat', 'rdl_barbell', 'stiff_smith', 'rdl_unilateral', 'bench_press_bb', 'hanging_knee_raise'],
  ombro: ['bench_press_bb', 'db_shoulder_press', 'machine_shoulder_press', 'bench_dip', 'db_fly', 'triceps_overhead_cable', 'lat_pulldown_front', 'assisted_pullup', 'skull_crusher'],
  punho: ['barbell_curl', 'skull_crusher', 'push_up', 'bench_dip', 'bench_press_bb', 'side_plank'],
  quadril: ['squat_free_bb', 'bulgarian_split_squat', 'sumo_squat_db', 'copenhagen_plank', 'rdl_unilateral', 'reverse_lunge_db'],
  chao: FLOOR,
  equilibrio: BALANCE,
  // pressão alta e coração: evita cargas máximas com prender a respiração e cabeça abaixo do corpo
  hipertensao: ['squat_free_bb', 'rdl_barbell', 'nordic_assisted', 'hanging_knee_raise'],
  cardiaco: ['squat_free_bb', 'rdl_barbell', 'nordic_assisted', 'hanging_knee_raise', 'copenhagen_plank'],
  diabetes: [],
  // gestação: nada deitada de barriga para cima ou para baixo, abdominais, carga sobre a barriga, impacto ou risco de queda
  gestante: ['bench_press_bb', 'skull_crusher', 'db_fly', 'hip_thrust_bb', 'hip_thrust_machine', 'glute_bridge_floor', 'single_leg_hip_thrust', 'swiss_ball_leg_curl', 'dead_bug', 'cable_crunch', 'machine_ab_crunch', 'reverse_crunch_bench', 'hanging_knee_raise', 'plank', 'side_plank', 'copenhagen_plank', 'lying_leg_curl', 'squat_free_bb', 'rdl_barbell', 'nordic_assisted', 'push_up', 'bench_dip', 'bulgarian_split_squat', 'reverse_lunge_db', 'step_up_glute', 'rdl_unilateral'],
  sintomas: [],
};

// Entende o texto livre ("tenho problema no joelho", "hérnia de disco", "não tenho dor no ombro"...)
const LIMIT_WORDS = {
  joelho: /joelh|menisc|patel|condromal|ligamento cruzado|\blca\b|artrose no joelho/gi,
  lombar: /lombar|coluna|h[ée]rnia|ci[áa]tic|costas baixa|bico de papagaio|escoliose|protus[ãa]o|dor nas costas/gi,
  ombro: /ombro|manguito|bursite no ombro|luxa[çc][ãa]o do ombro|clav[íi]cula/gi,
  punho: /punho|cotovelo|t[úu]nel do carpo|epicondil|tenista|m[ãa]o(s)? dormente/gi,
  quadril: /quadril|bacia|pr[óo]tese de quadril|bursite no quadril|trocant/gi,
  chao: /levantar do ch[ãa]o|deitar no ch[ãa]o|descer ao ch[ãa]o/gi,
  equilibrio: /equil[íi]brio|medo de cair|quedas?\b|caio com facilidade|labirint|vertigem/gi,
  hipertensao: /press[ãa]o alta|hipertens/gi,
  cardiaco: /cora[çc][ãa]o|card[íi]ac|arritmia|infarto|marca-?passo|angina|insufici[êe]ncia card/gi,
  diabetes: /diabet/gi,
  gestante: /gr[áa]vida|gestante|gesta[çc][ãa]o|gravidez/gi,
  sintomas: /dor no peito|desmai|falta de ar (ao|quando|com|fora)|aperto no peito|palpita[çc]/gi,
};
const NEGATION = /\b(n[ãa]o|sem|nunca|nenhum[a]?|zero)\b[^.,;!?]{0,25}$/i;
const notNegated = (text, idx) => !NEGATION.test(text.slice(Math.max(0, idx - 40), idx));
export function limitsFromText(text = '') {
  const out = new Set();
  for (const [k, re] of Object.entries(LIMIT_WORDS)) {
    for (const m of String(text).matchAll(re)) if (notNegated(text, m.index)) { out.add(k); break; }
  }
  return [...out];
}
export function limitsOf(p) {
  const set = new Set([...(p?.limits || []), ...limitsFromText(p?.notes || '')]);
  return [...set].filter((k) => LIMIT_OPTIONS[k]);
}
function ageOf(p) {
  if (!p?.birthDate) return null;
  const [y, m, d] = p.birthDate.split('-').map(Number); const n = new Date();
  return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0);
}
const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };

// Lê os dados da pessoa e decide os ajustes do treino e do cardio.
// Princípio: idade e IMC mudam a DOSE (repetições, descanso, ritmo), mas não proíbem movimentos sozinhos;
// quem tira exercícios são dores, mobilidade, equilíbrio e condições de saúde informadas.
export function analyzeProfile(p = {}) {
  const age = ageOf(p);
  const h = num(p.height), w = num(p.weight);
  const bmi = h && w ? Math.round((w / ((h / 100) ** 2)) * 10) / 10 : null;
  const limits = limitsOf(p);
  const has = (k) => limits.includes(k);
  const beginner = p.level === 'iniciante';
  const a = { age, bmi, limits, avoid: new Set(limits.flatMap((k) => LIMIT_AVOID[k] || [])), noAdvanced: beginner,
    machinesFirst: false, minReps: 0, maxSets: 5, maxAccSets: 5, restPlus: 0, rir: '1–2', lowImpact: false, impactTip: false, cardioCap: 'intensa', cardioSug: 'moderada', paceDown: 0, minutesShift: 0,
    longWarm: false, notes: [] };
  if (age !== null && age < 18) { a.noAdvanced = true; a.minReps = 8; a.notes.push('Por ter menos de 18 anos, as repetições ficam a partir de 8 (sem cargas máximas) e os exercícios mais técnicos ficam para depois.'); }
  if (age !== null && age >= 50 && age < 60) { a.restPlus = 15; a.minReps = Math.max(a.minReps, 6); a.notes.push('Aos 50+, o descanso é um pouco maior e o aquecimento um pouco mais longo.'); }
  if (age !== null && age >= 60) {
    // Diretrizes para 60+ (ACSM): 8–12 repetições, intensidade moderada, 1–3 séries; posição e equilíbrio dependem de cada pessoa
    a.minReps = Math.max(a.minReps, age >= 70 ? 10 : 8); a.maxSets = 3; a.restPlus = 30; a.rir = '2–3'; a.longWarm = true;
    if (age >= 70) a.maxAccSets = 2;
    if (beginner) { a.machinesFirst = true; a.paceDown = 1; a.minutesShift = -5; }
    a.notes.push(`Aos ${age} anos: no máximo 3 séries, repetições a partir de ${a.minReps}, descanso maior, terminar cada série com 2–3 repetições sobrando e aquecimento mais longo${beginner ? '; por estar começando, máquinas primeiro' : ''}.`);
  }
  if (has('chao')) a.notes.push('Sem exercícios que exigem deitar e levantar do chão: entram versões em máquina, banco ou em pé.');
  if (has('equilibrio')) { a.machinesFirst = true; a.notes.push('Sem exercícios de equilíbrio em uma perna só; mais máquinas e apoio onde precisar.'); }
  // IMC: não define capacidade. Serve só para sugerir opções de cardio com menos impacto, se houver desconforto.
  if (bmi && bmi >= 30) a.impactTip = true;
  if (bmi && bmi < 18.5) a.notes.push(`Seu IMC (${String(bmi).replace('.', ',')}) está abaixo da faixa de referência: o plano evita excesso de cardio e prioriza força. O IMC é só uma referência; vale conversar com um profissional.`);
  if (has('hipertensao')) { a.minReps = Math.max(a.minReps, 10); a.restPlus = Math.max(a.restPlus, 30); a.rir = '2–3'; a.cardioCap = 'moderada'; a.longWarm = true; a.notes.push('Pressão alta: repetições de 10+, sem cargas máximas, sem prender a respiração e cardio até moderado.'); }
  if (has('cardiaco')) { a.paceDown = Math.max(a.paceDown, 1); a.cardioCap = 'moderada'; a.minReps = Math.max(a.minReps, 10); a.restPlus = Math.max(a.restPlus, 30); a.rir = '2–3'; a.longWarm = true; a.notes.push('Doença do coração: repetições de 10+, sem cargas máximas, não prender a respiração, cardio até moderado e seguir as orientações do seu médico.'); }
  if (has('diabetes')) a.notes.push('Diabetes: tenha um lanche à mão e confira a glicemia antes e depois, como o seu médico orientar.');
  if (has('gestante')) { a.paceDown = Math.max(a.paceDown, 1); a.cardioCap = 'moderada'; a.lowImpact = true; a.minReps = Math.max(a.minReps, 10); a.rir = '3'; a.machinesFirst = true; a.longWarm = true; a.notes.push('Gestação: nada deitada de barriga para cima ou para baixo, sem abdominais, sem impacto e sem risco de queda; cargas moderadas, seguindo a orientação do seu obstetra.'); }
  return a;
}

// ---------------- Triagem de segurança ----------------
// Três níveis (inspirados na triagem pré-participação do ACSM, Riebe et al., 2015):
//  "adaptar"    → o plano é ajustado e o treino segue normalmente
//  "recomendar" → o plano é gerado com ajustes, com aviso forte para avaliação profissional
//  "pausar"     → o app NÃO gera treino automático até a pessoa confirmar liberação profissional
const TEXT_RULES = [
  // [regex, rótulo, nível]
  [/h[ée]rnia[^.]{0,60}(formig|irradi|desce para a perna|ci[áa]tic|crise|dor forte|travad)|(formig|irradi|ci[áa]tic)[^.]{0,60}h[ée]rnia/i, 'hérnia de disco com sintomas (dor que desce para a perna ou formigamento)', 'pausar'],
  [/h[ée]rnia/i, 'hérnia de disco', 'recomendar'],
  [/cirurgia|operei|operad[oa]|p[óo]s-?operat/i, 'cirurgia', 'pausar'],
  [/fratur|quebrei/i, 'fratura', 'pausar'],
  [/les[ãa]o recente|rompi|ruptura|estirament/i, 'lesão recente', 'pausar'],
  [/\bavc\b|derrame/i, 'AVC', 'pausar'],
  [/c[âa]ncer|quimio|radioterapia/i, 'tratamento de câncer', 'pausar'],
  [/trombos|embolia/i, 'trombose', 'pausar'],
  [/(press[ãa]o|hipertens)[^.]{0,30}(descontrol|n[ãa]o controlad|muito alta)/i, 'pressão alta não controlada', 'pausar'],
  [/dor (forte|intensa|muito forte)|muita dor/i, 'dor forte', 'pausar'],
  [/epilep|convuls/i, 'epilepsia', 'recomendar'],
  [/pr[óo]tese/i, 'prótese', 'recomendar'],
  [/osteopor/i, 'osteoporose', 'recomendar'],
  [/labirint|vertigem|tontura/i, 'tontura ou labirintite', 'recomendar'],
  [/asma|bronquite|dpoc/i, 'doença respiratória', 'recomendar'],
  [/fibromialg/i, 'fibromialgia', 'recomendar'],
  [/artrose|artrite|reumat/i, 'artrose ou artrite', 'adaptar'],
];
const RANK = { ok: 0, adaptar: 1, recomendar: 2, pausar: 3 };
export function triage(p = {}) {
  const A = analyzeProfile(p);
  const has = (k) => A.limits.includes(k);
  const inactive = (p.level || 'iniciante') === 'iniciante';
  const items = [];
  const push = (label, level) => { if (!items.some((x) => x.label === label)) items.push({ label, level }); };
  if (has('sintomas')) push('sintomas ao fazer esforço (dor no peito, desmaio ou falta de ar fora do normal)', 'pausar');
  if (has('gestante')) push('gestação', 'pausar');
  // Doença cardiovascular ou metabólica conhecida: quem está parado(a) precisa de liberação; quem já treina, recomendação
  if (has('cardiaco')) push('doença do coração', inactive ? 'pausar' : 'recomendar');
  if (has('diabetes')) push('diabetes', inactive ? 'pausar' : 'recomendar');
  if (has('hipertensao')) push('pressão alta', 'adaptar');
  const text = p.notes || '';
  for (const [re, label, level] of TEXT_RULES) {
    const m = text.match(re);
    if (m && notNegated(text, m.index)) {
      if (label === 'hérnia de disco' && items.some((x) => x.label.startsWith('hérnia'))) continue;
      push(label, level);
    }
  }
  for (const k of ['joelho', 'lombar', 'ombro', 'punho', 'quadril', 'chao', 'equilibrio']) if (has(k)) push(LIMIT_OPTIONS[k].toLowerCase(), 'adaptar');
  if (A.age !== null && A.age < 16) push('idade (menos de 16 anos)', 'recomendar');
  const level = items.reduce((lv, x) => (RANK[x.level] > RANK[lv] ? x.level : lv), 'ok');
  // A liberação vale para as condições que existiam quando foi confirmada; condição nova pede nova liberação
  const pausing = items.filter((x) => x.level === 'pausar').map((x) => x.label);
  const cleared = !!p.clearance?.ok && pausing.every((r) => !p.clearance.reasons || p.clearance.reasons.includes(r));
  return { level, items, cleared, blocked: level === 'pausar' && !cleared,
    reasons: items.filter((x) => RANK[x.level] >= 2).map((x) => x.label) };
}
// Compatibilidade: quem chamava medicalAlerts recebe os motivos que pedem avaliação
export function medicalAlerts(p = {}) { return triage(p).reasons; }
export function triageFull(p = {}) { const t = triage(p); t.clearance = p.clearance || null; return t; }

// Garante repetições mínimas ("4–6" vira "8–12" para quem precisa de cargas mais leves)
function raiseReps(reps, minReps) {
  if (!minReps || /s\b/.test(reps)) return reps;
  const n = (String(reps).match(/\d+/g) || []).map(Number);
  if (!n.length || n[0] >= minReps) return reps;
  return `${minReps}–${minReps + 4}`;
}
// Exercícios extras para o foco escolhido (entram nos dias que já trabalham aquela região)
const FOCUS_EXTRA = {
  'Glúteos': ['abduction_machine', 'glute_kickback_cable', 'cable_hip_abduction', 'band_monster_walk', 'cable_pull_through', 'glute_bridge_floor', 'side_lying_abduction'],
  'Pernas': ['leg_extension', 'seated_leg_curl', 'leg_press_45', 'goblet_squat_db', 'seated_calf_raise', 'standing_calf_raise'],
  'Costas': ['straight_arm_pulldown', 'one_arm_db_row', 'lat_pulldown_neutral', 'seated_cable_row', 'chest_supported_row'],
  'Peito': ['pec_deck', 'db_fly', 'incline_db_press', 'machine_chest_press', 'push_up'],
  'Ombros': ['db_lateral_raise', 'cable_lateral_raise', 'reverse_pec_deck', 'face_pull'],
  'Braços': ['cable_curl', 'hammer_curl_db', 'alternating_db_curl', 'triceps_overhead_cable', 'triceps_rope'],
  'Abdômen': ['cable_crunch', 'pallof_press', 'plank', 'dead_bug', 'machine_ab_crunch', 'reverse_crunch_bench'],
};
// Preferência de aparelho por objetivo: força gosta de barra, saúde gosta de máquina
const GOAL_PREF = { forca: 'Barra', saude: 'Máquina' };

export const EQUIP_OPTIONS = {
  academia: { label: 'Academia completa', allowed: ['Barra', 'Halteres', 'Máquina', 'Polia', 'Peso corporal', 'Elástico'] },
  basica: { label: 'Academia básica (halteres, barra e banco)', allowed: ['Barra', 'Halteres', 'Peso corporal', 'Elástico'] },
  casa: { label: 'Em casa (halteres e elásticos)', allowed: ['Halteres', 'Peso corporal', 'Elástico'] },
};

// Faixas por objetivo: [séries, repetições, descanso] para exercício principal e acessório
const DOSE = {
  forca: { main: [4, '4–6', 180], acc: [3, '8–10', 90] },
  massa: { main: [4, '6–10', 120], acc: [3, '10–12', 75] },
  recomposicao: { main: [4, '8–12', 120], acc: [3, '10–15', 60] },
  secar: { main: [3, '10–12', 90], acc: [3, '12–15', 60] },
  saude: { main: [3, '10–12', 90], acc: [2, '12–15', 60] },
};

export const CARDIO_SUGGESTION = {
  recomposicao: { perWeek: 3, text: '2 a 3 sessões de 20–30 min em intensidade moderada (dá para conversar com algum esforço). Evite cardio intenso logo antes do treino de pernas.' },
  secar: { perWeek: 4, text: '3 a 4 sessões de 25–40 min, a maior parte moderada. Uma delas pode ser intervalada, longe dos dias de pernas.' },
  massa: { perWeek: 2, text: '1 a 2 sessões de 20 min, leves a moderadas, para saúde cardiovascular sem atrapalhar a recuperação.' },
  forca: { perWeek: 2, text: '1 a 2 sessões leves de 20 min em dias separados dos treinos pesados de pernas.' },
  saude: { perWeek: 3, text: '3 sessões de 30 min em intensidade moderada.' },
};

export const CARDIO_MODALITIES = ['Caminhada ao ar livre', 'Corrida ao ar livre', 'Esteira plana', 'Esteira inclinada', 'Bicicleta', 'Elíptico', 'Escada', 'Remo', 'Pular corda'];

// Slots: cada um tem candidatos em ordem de preferência. f = grupo de foco opcional (só entra se for foco ou se sobrar tempo)
const DAY_TEMPLATES = {
  fullA: { name: 'Corpo inteiro A', focus: 'Pernas, costas, peito e core', slots: [
    { c: ['goblet_squat_db', 'leg_press_45', 'squat_free_bb'], m: 1 }, { c: ['lat_pulldown_front', 'assisted_pullup', 'one_arm_db_row'], m: 1 },
    { c: ['hip_thrust_bb', 'hip_thrust_machine', 'glute_bridge_floor'] }, { c: ['machine_chest_press', 'push_up', 'incline_db_press'] },
    { c: ['lying_leg_curl', 'seated_leg_curl', 'swiss_ball_leg_curl'] }, { c: ['db_lateral_raise'], f: 'Ombros' }, { c: ['plank', 'dead_bug'] } ] },
  fullB: { name: 'Corpo inteiro B', focus: 'Glúteos, posteriores, costas e core', slots: [
    { c: ['rdl_db', 'rdl_barbell', 'stiff_smith'], m: 1 }, { c: ['seated_cable_row', 'chest_supported_row', 'one_arm_db_row'], m: 1 },
    { c: ['reverse_lunge_db', 'bulgarian_split_squat', 'step_up_glute'] }, { c: ['db_shoulder_press', 'machine_shoulder_press'] },
    { c: ['abduction_machine', 'band_monster_walk', 'side_lying_abduction'], f: 'Glúteos' }, { c: ['triceps_rope', 'bench_dip'], f: 'Braços' }, { c: ['cable_crunch', 'reverse_crunch_bench'] } ] },
  fullC: { name: 'Corpo inteiro C', focus: 'Pernas unilaterais, peito, costas e core', slots: [
    { c: ['leg_press_45', 'goblet_squat_db', 'hack_squat'], m: 1 }, { c: ['incline_db_press', 'push_up', 'machine_chest_press'], m: 1 },
    { c: ['lat_pulldown_neutral', 'one_arm_db_row'] }, { c: ['hip_thrust_machine', 'single_leg_hip_thrust', 'glute_bridge_floor'] },
    { c: ['seated_leg_curl', 'lying_leg_curl', 'swiss_ball_leg_curl'] }, { c: ['hammer_curl_db', 'barbell_curl'], f: 'Braços' }, { c: ['pallof_press', 'side_plank'] } ] },
  push: { name: 'Peito, ombros e tríceps', focus: 'Peito, ombros e tríceps', slots: [
    { c: ['bench_press_bb', 'machine_chest_press', 'push_up'], m: 1 }, { c: ['db_shoulder_press', 'machine_shoulder_press'], m: 1 },
    { c: ['incline_db_press', 'machine_chest_press', 'push_up'] }, { c: ['db_lateral_raise', 'cable_lateral_raise'] },
    { c: ['pec_deck'], f: 'Peito' }, { c: ['triceps_rope', 'skull_crusher', 'bench_dip'] }, { c: ['triceps_overhead_cable'], f: 'Braços' } ] },
  pull: { name: 'Costas e bíceps', focus: 'Costas, ombro posterior, bíceps e core', slots: [
    { c: ['lat_pulldown_front', 'assisted_pullup', 'one_arm_db_row'], m: 1 }, { c: ['seated_cable_row', 'chest_supported_row', 'one_arm_db_row'], m: 1 },
    { c: ['lat_pulldown_neutral', 'straight_arm_pulldown'], f: 'Costas' }, { c: ['face_pull', 'reverse_pec_deck'] },
    { c: ['barbell_curl', 'cable_curl', 'hammer_curl_db'] }, { c: ['hammer_curl_db'], f: 'Braços' }, { c: ['cable_crunch', 'reverse_crunch_bench', 'dead_bug'] } ] },
  legs: { name: 'Pernas e glúteos', focus: 'Quadríceps, glúteos, posteriores e panturrilhas', slots: [
    { c: ['squat_free_bb', 'hack_squat', 'smith_squat', 'goblet_squat_db'], m: 1 }, { c: ['rdl_barbell', 'rdl_db', 'stiff_smith'], m: 1 },
    { c: ['leg_press_45', 'bulgarian_split_squat', 'reverse_lunge_db'] }, { c: ['lying_leg_curl', 'seated_leg_curl', 'swiss_ball_leg_curl'] },
    { c: ['hip_thrust_bb', 'hip_thrust_machine', 'glute_bridge_floor'], f: 'Glúteos' }, { c: ['leg_extension'], f: 'Pernas' }, { c: ['standing_calf_raise', 'seated_calf_raise'] } ] },
  upperA: { name: 'Superiores A', focus: 'Costas, peito, ombros e braços', slots: [
    { c: ['lat_pulldown_front', 'assisted_pullup', 'one_arm_db_row'], m: 1 }, { c: ['bench_press_bb', 'machine_chest_press', 'push_up'], m: 1 },
    { c: ['seated_cable_row', 'chest_supported_row', 'one_arm_db_row'] }, { c: ['db_shoulder_press', 'machine_shoulder_press'] },
    { c: ['db_lateral_raise', 'cable_lateral_raise'], f: 'Ombros' }, { c: ['triceps_rope', 'bench_dip'] }, { c: ['barbell_curl', 'hammer_curl_db'] } ] },
  upperB: { name: 'Superiores B', focus: 'Costas, ombros, peito e core', slots: [
    { c: ['seated_cable_row', 'chest_supported_row', 'one_arm_db_row'], m: 1 }, { c: ['incline_db_press', 'machine_chest_press', 'push_up'], m: 1 },
    { c: ['lat_pulldown_neutral', 'straight_arm_pulldown', 'one_arm_db_row'] }, { c: ['face_pull', 'reverse_pec_deck'] },
    { c: ['pec_deck'], f: 'Peito' }, { c: ['hammer_curl_db', 'cable_curl'], f: 'Braços' }, { c: ['cable_crunch', 'reverse_crunch_bench', 'plank'] } ] },
  arms: { name: 'Ombros e braços', focus: 'Ombros, bíceps, tríceps e core', slots: [
    { c: ['db_shoulder_press', 'machine_shoulder_press'], m: 1 }, { c: ['db_lateral_raise', 'cable_lateral_raise'], m: 1 },
    { c: ['face_pull', 'reverse_pec_deck'] }, { c: ['barbell_curl', 'cable_curl', 'hammer_curl_db'] },
    { c: ['triceps_rope', 'skull_crusher', 'bench_dip'] }, { c: ['hammer_curl_db'], f: 'Braços' }, { c: ['triceps_overhead_cable'], f: 'Braços' }, { c: ['cable_crunch', 'plank'] } ] },
  lowerA: { name: 'Inferiores A', focus: 'Quadríceps e glúteos', slots: [
    { c: ['squat_free_bb', 'hack_squat', 'smith_squat', 'goblet_squat_db'], m: 1 }, { c: ['bulgarian_split_squat', 'reverse_lunge_db', 'leg_press_unilateral'], m: 1 },
    { c: ['leg_press_45', 'goblet_squat_db'] }, { c: ['leg_extension'], f: 'Pernas' }, { c: ['lying_leg_curl', 'seated_leg_curl', 'swiss_ball_leg_curl'] },
    { c: ['abduction_machine', 'band_monster_walk', 'side_lying_abduction'], f: 'Glúteos' }, { c: ['standing_calf_raise', 'seated_calf_raise'] } ] },
  lowerB: { name: 'Inferiores B', focus: 'Glúteos, posteriores e core', slots: [
    { c: ['hip_thrust_bb', 'hip_thrust_machine', 'glute_bridge_floor'], m: 1 }, { c: ['rdl_barbell', 'rdl_db', 'stiff_smith'], m: 1 },
    { c: ['seated_leg_curl', 'lying_leg_curl', 'nordic_assisted', 'swiss_ball_leg_curl'] }, { c: ['step_up_glute', 'reverse_lunge_db'], f: 'Glúteos' },
    { c: ['cable_hip_abduction', 'abduction_machine', 'band_monster_walk'] }, { c: ['adductor_machine', 'sumo_squat_db', 'cable_adduction'], f: 'Pernas' }, { c: ['plank', 'pallof_press', 'dead_bug'] } ] },
};

// Modelo "glúteos e recomposição — 4 dias" (o treino original da Fernanda)
export const GLUTE_4D = {
  name: 'Glúteos e recomposição — 4 dias',
  days: [
    { name: 'Glúteos e posteriores', focus: 'Glúteo máximo, posteriores e glúteo médio', items: [
      ['hip_thrust_bb', 4, '8–12', 120], ['rdl_db', 4, '8–10', 120], ['lying_leg_curl', 4, '10–12', 75],
      ['cable_hip_abduction', 3, '12–15 cada lado', 60], ['adductor_machine', 3, '12–15', 60, 'Bi-set com a panturrilha'], ['standing_calf_raise', 3, '15', 45] ] },
    { name: 'Costas, superiores e abdômen', focus: 'Costas e postura, ombros, braços com volume moderado e abdômen', items: [
      ['lat_pulldown_front', 4, '10–12', 90], ['seated_cable_row', 3, '10–12', 75], ['face_pull', 3, '12–15', 60, 'Bi-set com a elevação lateral'],
      ['db_lateral_raise', 3, '12', 60], ['triceps_rope', 2, '12–15', 60, 'Bi-set com a rosca'], ['hammer_curl_db', 2, '12', 60],
      ['cable_crunch', 3, '12–15', 60], ['reverse_crunch_bench', 3, '12–15', 60] ] },
    { name: 'Quadríceps e glúteos', focus: 'Agachamentos, unilaterais e glúteo médio', items: [
      ['squat_free_bb', 4, '8–10', 120], ['bulgarian_split_squat', 4, '8–10 cada lado', 90], ['leg_press_45', 3, '10–12', 90],
      ['leg_extension', 3, '12–15', 60], ['abduction_machine', 3, '15–20', 60] ] },
    { name: 'Glúteos, posteriores e core', focus: 'Segundo estímulo forte de glúteos, posteriores e core', items: [
      ['hip_thrust_machine', 4, '10–12', 90], ['rdl_unilateral', 3, '10 cada lado', 75], ['seated_leg_curl', 3, '10–12', 75],
      ['band_monster_walk', 3, '15 passos cada lado', 45], ['plank', 3, '30–45s', 60], ['pallof_press', 3, '10–12 cada lado', 60] ] },
  ],
  schedule: { 1: 0, 2: 1, 3: 'cardio', 4: 2, 5: 'cardio', 6: 3, 0: 'rest' },
};

// Modelos de dia que a pessoa pode pôr na agenda e depois editar (montar o plano sozinha)
export const DAY_MODELS = Object.fromEntries(Object.entries(DAY_TEMPLATES).map(([k, t]) => [k, t.name]));
DAY_MODELS.gluteA = 'Glúteos e posteriores'; DAY_MODELS.gluteB = 'Glúteos, posteriores e core';
// Cria um dia de treino a partir de um modelo, já ajustado ao perfil (nível, dores, tempo, foco)
export function dayFromModel(key, profile = {}) {
  if (key === 'gluteA' || key === 'gluteB') {
    const d = GLUTE_4D.days[key === 'gluteA' ? 0 : 3];
    return { id: uid(), name: d.name, focus: d.focus, exercises: d.items.map(([id, s, r, rest, note]) => makeItem(id, s, r, rest, note)) };
  }
  if (!DAY_TEMPLATES[key]) return null;
  return suggestProgram({ ...profile, _keys: [key] }).days[0];
}

export const SPLIT_STYLES = {
  grupos: { label: 'Um foco por dia', hint: 'Cada dia treina regiões diferentes, ex.: pernas num dia, costas no outro' },
  corpo: { label: 'Corpo inteiro em todos os dias', hint: 'Todo treino tem pernas, costas, peito e core; treinos mais variados' },
  supinf: { label: 'Superiores e inferiores alternados', hint: 'Um dia parte de cima, outro dia parte de baixo' },
  auto: { label: 'Deixar o app escolher', hint: 'Escolhe a melhor divisão para os seus dias e experiência' },
};

const FULL = (n) => ({ name: `Corpo inteiro ${n}x`, keys: ['fullA', 'fullB', 'fullC', 'fullA', 'fullB', 'fullC'].slice(0, n) });
const UPLOW = (n) => ({ name: 'Superiores e inferiores', keys: ['lowerA', 'upperA', 'lowerB', 'upperB', 'legs', 'upperA'].slice(0, n) });
// "Um foco por dia": divide por regiões, com mais dias de inferiores quando o foco é glúteos/pernas
const BYGROUP = {
  2: (p) => ({ name: 'Inferiores e superiores', keys: ['legs', 'upperA'] }),
  3: (p) => (lowerFocus(p) ? { name: 'Pernas, superiores, glúteos', keys: ['lowerA', 'upperA', 'lowerB'] } : { name: 'Pernas, costas, peito e ombros', keys: ['legs', 'pull', 'push'] }),
  4: (p) => (lowerFocus(p) ? { name: 'Quadríceps, costas, glúteos, peito e ombros', keys: ['lowerA', 'pull', 'lowerB', 'push'] } : { name: 'Pernas, costas, peito, ombros e braços', keys: ['legs', 'pull', 'push', 'arms'] }),
  5: (p) => (lowerFocus(p) ? { name: 'Foco em inferiores — 5 dias', keys: ['lowerA', 'pull', 'lowerB', 'push', 'legs'] } : { name: 'Um grupo por dia — 5 dias', keys: ['legs', 'pull', 'push', 'arms', 'lowerB'] }),
  6: (p) => ({ name: 'Peito, costas e pernas 2x', keys: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }),
};

const SPLITS = {
  2: (p) => ({ name: 'Corpo inteiro 2x', keys: ['fullA', 'fullB'] }),
  3: (p) => (p.level === 'iniciante' ? { name: 'Corpo inteiro 3x', keys: ['fullA', 'fullB', 'fullC'] }
    : lowerFocus(p) ? { name: 'Inferiores, superiores, inferiores', keys: ['lowerA', 'upperA', 'lowerB'] }
      : { name: 'Peito, costas e pernas', keys: ['push', 'pull', 'legs'] }),
  4: (p) => ({ name: 'Superiores e inferiores', keys: ['lowerA', 'upperA', 'lowerB', 'upperB'] }),
  5: (p) => (lowerFocus(p) ? { name: 'Foco em inferiores — 5 dias', keys: ['lowerA', 'upperA', 'lowerB', 'upperB', 'legs'] }
    : { name: 'Superiores, inferiores, peito, costas e pernas', keys: ['upperA', 'lowerA', 'push', 'pull', 'legs'] }),
  6: (p) => ({ name: 'Peito, costas e pernas 2x', keys: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }),
};

const SCHEDULES = {
  2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6],
};

function lowerFocus(p) { return (p.focus || []).some((f) => f === 'Glúteos' || f === 'Pernas'); }

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function makeItem(exId, sets, reps, rest, note) {
  return { uid: uid(), exId, origExId: exId, sets, reps, rest, note: note || '' };
}

// Tempo da musculação: ~40 s por série, descanso só ENTRE as séries (não depois da última)
// e ~1 min de transição entre exercícios (não antes do primeiro)
export function estimateMinutes(items) {
  const sec = items.reduce((t, it, i) => { const n = Number(it.sets) || 0; return t + n * 40 + Math.max(0, n - 1) * (Number(it.rest) || 0) + (i > 0 ? 60 : 0); }, 0);
  return Math.round(sec / 60);
}
// Tempo reservado para a preparação (aquecimento + mobilidade + séries leves), proporcional à sessão
export function warmMinutes(sessionMin, A = {}) {
  const m = Number(sessionMin) || 60;
  const base = m <= 30 ? 5 : m <= 45 ? 7 : m <= 60 ? 9 : 11;
  return Math.min(base + (A.longWarm ? 2 : 0), Math.round(m * 0.22));
}

// Gera um plano sugerido a partir do perfil
export function suggestProgram(profile) {
  const p = { goal: 'recomposicao', level: 'iniciante', days: 3, focus: [], equipment: 'academia', sessionMin: 60, ...profile };
  p.goal = effectiveGoal(goalsOf(p));
  const A = analyzeProfile(p);
  // IMC baixo + "secar": não faz sentido secar; o volume segue recomposição
  if (A.bmi && A.bmi < 18.5 && p.goal === 'secar') p.goal = 'recomposicao';
  const days = Math.min(6, Math.max(2, Number(p.days) || 3));
  // o modelo pronto tem doses fixas: só para quem não precisa de ajustes de dose ou de exercícios
  const safeForTemplate = !A.limits.length && !(A.age !== null && (A.age < 18 || A.age >= 50));
  // Modelo de 4 dias com foco em glúteos: só para quem já treina, tem 60+ min e não tem nenhuma restrição
  if (!p._keys && days === 4 && (p.focus || []).includes('Glúteos') && p.equipment === 'academia' && ['grupos', 'auto', undefined].includes(p.split) && p.level !== 'iniciante' && (Number(p.sessionMin) || 60) >= 60 && safeForTemplate) {
    return programFromTemplate(GLUTE_4D, p);
  }
  const allowed = EQUIP_OPTIONS[p.equipment]?.allowed || EQUIP_OPTIONS.academia.allowed;
  const dose = DOSE[p.goal] || DOSE.recomposicao;
  const style = p.split || 'auto';
  const split = p._keys ? { name: 'Modelo', keys: p._keys } : style === 'corpo' ? FULL(days) : style === 'supinf' ? UPLOW(days) : style === 'grupos' ? BYGROUP[days](p) : SPLITS[days](p);
  const focusGroups = new Set((p.focus || []).flatMap((f) => FOCUS_GROUPS[f] || []));
  const pref = A.machinesFirst ? 'Máquina' : GOAL_PREF[p.goal] || (p.level === 'avancado' ? 'Barra' : null);
  const ok = (ex, used) => ex && !used.has(ex.id) && !A.avoid.has(ex.id) && allowed.includes(ex.equipment) && !(A.noAdvanced && ex.level === 'Avançado');
  const make = (ex, isMain, used, inFocus) => {
    let [sets, reps, rest] = isMain ? dose.main : dose.acc;
    if (p.level === 'iniciante') sets = Math.max(2, sets - 1);
    if (p.level === 'avancado' && !isMain) sets += 1; // avançado: mais volume nos complementares
    if (inFocus) sets += 1; // foco escolhido: uma série a mais
    sets = Math.min(sets, isMain ? A.maxSets : Math.min(A.maxSets, A.maxAccSets));
    reps = raiseReps(reps, A.minReps);
    if (A.minReps >= 10 && /^\d/.test(reps) && !/s\b/.test(reps)) reps = '10–15';
    rest = rest + A.restPlus;
    if (ex.reps && /s\b/.test(ex.reps)) reps = ex.reps; // exercícios por tempo
    else if (ex.unilateral) reps = `${reps} cada lado`;
    used.add(ex.id);
    return { ...makeItem(ex.id, sets, reps, rest), main: isMain, inFocus };
  };
  const outDays = split.keys.map((key, i) => {
    const t = DAY_TEMPLATES[key];
    const used = new Set();
    let items = [];
    // Dia repetido na semana (ex.: corpo inteiro A duas vezes): usa as outras opções de cada papel, para variar
    const rep = split.keys.slice(0, i).filter((k) => k === key).length;
    for (const slot of t.slots) {
      const rot = rep ? [...slot.c.slice(rep % slot.c.length), ...slot.c.slice(0, rep % slot.c.length)] : slot.c;
      const order = pref ? [...rot].sort((x, y) => (EXERCISES[y]?.equipment === pref) - (EXERCISES[x]?.equipment === pref)) : rot;
      const cand = order.map((id) => EXERCISES[id]).find((ex) => ok(ex, used));
      if (!cand) continue;
      const inFocus = focusGroups.has(cand.group);
      items.push({ ...make(cand, !!slot.m, used, inFocus), optional: slot.f && !(p.focus || []).some((f) => f === slot.f || (slot.f === 'Pernas' && f === 'Glúteos')) });
    }
    // Foco: um exercício a mais do grupo escolhido nos dias que já trabalham aquela região
    const dayGroups = new Set(t.slots.flatMap((sl) => sl.c.map((id) => EXERCISES[id]?.group)));
    for (const f of p.focus || []) {
      const gs = FOCUS_GROUPS[f] || [];
      if (f !== 'Abdômen' && !gs.some((g) => dayGroups.has(g))) continue;
      if (items.filter((x) => gs.includes(EXERCISES[x.exId].group)).length >= 3) continue;
      const ex = (FOCUS_EXTRA[f] || []).map((id) => EXERCISES[id]).find((e) => ok(e, used));
      if (ex) items.push({ ...make(ex, false, used, true), optional: false });
    }
    // Restrições tiraram muita coisa: completa com outros exercícios seguros dos mesmos grupos (ou core)
    if (items.length < 4) {
      const groups = new Set(dayGroups); groups.add('Abdômen');
      const extra = Object.values(EXERCISES).filter((ex) => groups.has(ex.group) && ok(ex, used));
      for (const ex of extra) {
        if (items.length >= 4) break;
        if (items.some((x) => EXERCISES[x.exId].group === ex.group) && extra.some((y) => !used.has(y.id) && !items.some((x) => EXERCISES[x.exId].group === y.group))) continue;
        items.push({ ...make(ex, false, used, focusGroups.has(ex.group)), optional: false });
      }
    }
    // Ajuste de tempo: com tempo sobrando (75+ min), entra mais um exercício da região do dia, foco primeiro
    const limit = Number(p.sessionMin) || 60;
    const warm = 0; // o alongamento tem tempo próprio e não reduz a musculação
    if (limit >= 75) {
      const extras = [...(p.focus || []).flatMap((f) => FOCUS_EXTRA[f] || []), ...Object.values(FOCUS_EXTRA).flat()]
        .map((id) => EXERCISES[id]).filter((ex) => ex && dayGroups.has(ex.group));
      for (const ex of extras) {
        if (items.length >= 9) break;
        if (!ok(ex, used)) continue;
        const it = { ...make(ex, false, used, focusGroups.has(ex.group)), optional: false };
        if (estimateMinutes([...items, it]) + warm > limit) { used.delete(ex.id); break; }
        items.push(it);
      }
    }
    // Ajuste de tempo: remove acessórios opcionais (fora do foco) e depois do fim até caber
    while (estimateMinutes(items) + warm > limit + 3 && items.length > (limit <= 30 ? 3 : 4)) {
      let idx = items.map((x) => x.optional).lastIndexOf(true);
      if (idx < 0) idx = items.map((x) => !x.main && !x.inFocus).lastIndexOf(true);
      items.splice(idx >= 0 ? idx : items.length - 1, 1);
    }
    // Ainda longo (ex.: 30 min): tira uma série dos complementares e depois dos principais, nunca abaixo de 2
    for (const pickMain of [false, true]) {
      let changed = true;
      while (estimateMinutes(items) + warm > limit + 3 && changed) {
        changed = false;
        const it = [...items].reverse().find((x) => !!x.main === pickMain && !x.inFocus && x.sets > 2) || [...items].reverse().find((x) => !!x.main === pickMain && x.sets > 2);
        if (it) { it.sets--; changed = true; }
      }
    }
    items = items.map(({ optional, main, inFocus, ...rest }) => rest);
    return { id: uid(), name: t.name + (rep ? ` (${rep + 1})` : ''), focus: t.focus, exercises: items };
  });
  const schedule = { 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest', 4: 'rest', 5: 'rest', 6: 'rest' };
  SCHEDULES[days].forEach((wd, i) => { schedule[wd] = i; });
  // dias livres viram cardio conforme o objetivo (menos para IMC baixo)
  const cardioPer = A.bmi && A.bmi < 18.5 ? 1 : cardioFor(p).perWeek;
  let placed = 0;
  for (const wd of [3, 5, 0, 2, 4]) { if (placed >= cardioPer) break; if (schedule[wd] === 'rest') { schedule[wd] = 'cardio'; placed++; } }
  return finalize({ name: split.name, days: outDays, schedule }, p);
}

export function programFromTemplate(tpl, p = {}) {
  const days = tpl.days.map((d) => ({ id: uid(), name: d.name, focus: d.focus, exercises: d.items.map(([id, s, r, rest, note]) => makeItem(id, s, r, rest, note)) }));
  return finalize({ name: tpl.name, days, schedule: { ...tpl.schedule } }, p);
}

function finalize(prog, p) {
  // agenda guarda o id do dia (não o índice)
  const schedule = {};
  for (const [wd, v] of Object.entries(prog.schedule)) schedule[wd] = typeof v === 'number' ? prog.days[v]?.id || 'rest' : v;
  return { name: prog.name, days: prog.days, schedule, createdAt: new Date().toISOString(), basedOn: { goal: p.goal, level: p.level, days: p.days, focus: p.focus, equipment: p.equipment, limits: limitsOf(p) } };
}

export function explainProgram(program, profile) {
  const gs = goalsOf(profile);
  const eff = effectiveGoal(gs);
  const g = gs.map((k) => GOALS[k]?.label.toLowerCase()).join(', ');
  const parts = [`Divisão "${program.name}" com ${program.days.length} treinos por semana, pensada para: ${g}.`];
  if (gs.length > 1) parts.push(`Com esses objetivos juntos, as séries seguem o padrão de ${GOALS[eff].label.toLowerCase()}.`);
  const A = analyzeProfile(profile);
  const effUsed = A.bmi && A.bmi < 18.5 && eff === 'secar' ? 'recomposicao' : eff;
  const d = DOSE[effUsed] || DOSE.recomposicao;
  const rr = (r) => (A.minReps >= 10 ? '10–15' : raiseReps(r, A.minReps));
  parts.push(`Exercícios principais com ${rr(d.main[1])} repetições e os complementares com ${rr(d.acc[1])}, terminando cada série com ${A.rir} repetições sobrando e subindo a carga aos poucos.`);
  if (gs.includes('secar') && !(A.bmi && A.bmi < 18.5)) parts.push('O cardio ajuda no gasto calórico, mas quem define a perda de gordura é a alimentação.');
  if (profile.level === 'iniciante') parts.push('Por ser iniciante, as séries foram reduzidas e os exercícios mais técnicos ficaram de fora por enquanto.');
  if ((profile.focus || []).length) parts.push(`Foco extra em ${profile.focus.join(', ').toLowerCase()}: esses músculos ganharam uma série a mais, um exercício extra nos dias da região e são os últimos a sair quando falta tempo.`);
  const NA = { joelho: 'no joelho', lombar: 'na lombar/coluna', ombro: 'no ombro', punho: 'no punho/cotovelo', quadril: 'no quadril' };
  const pains = A.limits.filter((k) => NA[k]).map((k) => NA[k]);
  if (pains.length) parts.push(`Por causa da dor ${pains.length > 1 ? pains.slice(0, -1).join(', ') + ' e ' + pains[pains.length - 1] : pains[0]}, ficaram de fora exercícios que sobrecarregam essa região, trocados por opções mais seguras. Se a dor continuar, procure avaliação de um profissional.`);
  parts.push(...A.notes);
  parts.push(`Antes de cada treino há um alongamento de ${[5, 10, 15].includes(Number(profile.stretchMin)) ? profile.stretchMin : 10} minutos para os músculos do dia, com tempo próprio: ele não diminui a musculação.`);
  if (profile.sessionMin) parts.push(`A musculação de cada dia foi ajustada para caber em cerca de ${profile.sessionMin} minutos.`);
  if (profile.equipment && profile.equipment !== 'academia') parts.push(`Só entram exercícios possíveis com: ${EQUIP_OPTIONS[profile.equipment].label.toLowerCase()}.`);
  return parts.join(' ');
}
