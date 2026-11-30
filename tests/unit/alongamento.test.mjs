// Alongamento: só músculos do dia, sem máquinas/cardio, respeita dores e posições, cabe no tempo escolhido
import { suite, pick } from './_util.mjs';
const T = await import('../../js/data/templates.js');
const ST = await import('../../js/data/stretch.js');
const { EXERCISES } = await import('../../js/data/exercises.js');
const { check, done } = suite('Alongamento conforme limitações e tempo');
const day = (ids) => ({ exercises: ids.map((exId) => ({ exId, sets: 3, reps: '10–12', rest: 60 })) });
const names = (d, p) => ST.stretchFor(d, p).items.map((x) => x.id);
const base = { sessionMin: 60, stretchMin: 10 };
// Cenários pedidos na revisão
let n = names(day(['barbell_curl', 'hammer_curl_db']), { ...base, limits: ['punho'] });
check(!n.includes('wrist_pull') && !n.includes('biceps_back'), 'Dor no punho + rosca: nenhum alongamento de punho nem com as mãos para trás', n.join(', '));
n = names(day(['rdl_db', 'lying_leg_curl']), { ...base, limits: ['lombar'] });
check(!n.includes('back_chair') && !n.includes('childs') && !n.includes('ham_seat'), 'Dor lombar + stiff: sem alongamento de lombar nem inclinação de tronco', n.join(', '));
n = names(day(['hip_thrust_bb', 'abduction_machine']), { ...base, limits: ['quadril'] });
check(!n.some((x) => /glute|hipflex|groin|quad|ham/.test(x)), 'Dor no quadril + elevação pélvica: nada na região do quadril', n.join(', ') || '(nenhum: explicado ao usuário)');
n = names(day(['db_shoulder_press', 'triceps_rope', 'bench_press_bb']), { ...base, limits: ['ombro'] });
check(!n.some((x) => /shoulder|chest|lat|triceps|biceps|upperback/.test(x)), 'Dor no ombro: nenhum alongamento de ombro, peito, dorsal ou tríceps', n.join(', ') || '(nenhum: explicado ao usuário)');
const w = ST.stretchFor(day(['db_shoulder_press', 'triceps_rope']), { ...base, limits: ['ombro'] });
check(w.notes.some((x) => /dor no ombro/.test(x)), 'Quando a região fica sem alongamento, o motivo aparece', w.notes.find((x) => /dor no ombro/.test(x)));
n = names(day(['leg_extension', 'hack_squat']), { ...base, limits: ['joelho'] });
check(!n.some((x) => /quad|hipflex/.test(x)), 'Dor no joelho: sem alongamento de quadríceps (flexão do joelho)', n.join(', '));
n = names(day(['rdl_db', 'hip_thrust_bb']), { ...base, limits: ['hipertensao'] });
check(!n.includes('childs') && !n.includes('back_chair'), 'Pressão alta: nada com a cabeça abaixo do coração', n.join(', '));
n = names(day(['hip_thrust_bb', 'lying_leg_curl']), { ...base, limits: ['chao'] });
check(!n.some((x) => ['quad_side', 'ham_lying', 'glute_lying', 'groin_seat', 'childs', 'hipflex_kneel'].includes(x)), 'Dificuldade de ir ao chão: tudo em pé ou sentado', n.join(', '));
n = names(day(['lying_leg_curl', 'hip_thrust_machine']), { ...base, limits: ['gestante'] });
check(!n.some((x) => ['ham_lying', 'glute_lying'].includes(x)), 'Gestação: nada de barriga para cima', n.join(', '));
// Varredura aleatória
let bad = 0, total = 0;
const MUS = { 'Quadríceps': ['quadríceps'], 'Glúteos': ['glúteos'], 'Posteriores': ['posterior de coxa'], 'Adutores': ['parte interna da coxa'], 'Panturrilhas': ['panturrilha', 'panturrilha (sóleo)'], 'Costas': ['dorsais'], 'Peito': ['peitoral'], 'Ombros': ['ombros'], 'Bíceps': ['bíceps'], 'Tríceps': ['tríceps'], 'Abdômen': ['lateral do tronco'] };
const SUPPORT = new Set(['frente do quadril', 'lombar', 'parte alta das costas', 'glúteos', 'bíceps', 'tríceps', 'ombros', 'antebraço']);
for (let i = 0; i < 3000; i++) {
  const p = { goals: [pick(['massa', 'secar', 'saude'])], level: pick(['iniciante', 'avancado']), days: pick([2, 4, 6]), split: pick(['auto', 'grupos', 'corpo']), equipment: pick(['academia', 'casa']), sessionMin: pick([30, 60, 90]), stretchMin: pick([5, 10, 15]), limits: pick([[], ['punho'], ['ombro'], ['lombar'], ['quadril'], ['joelho']]), clearance: { ok: true } };
  for (const d of T.suggestProgram(p).days) {
    total++; const s = ST.stretchFor(d, p);
    const trained = new Set(d.exercises.flatMap((e) => MUS[EXERCISES[e.exId].group] || []));
    if (s.estimate > p.stretchMin + 1 || s.items.some((x) => !trained.has(x.muscle) && !SUPPORT.has(x.muscle)) || s.items.some((x) => /bicicleta|esteira|máquina/i.test(x.name))) bad++;
  }
}
check(bad === 0, `Varredura: ${total} dias com perfis aleatórios — só músculos do dia, sem máquinas/cardio, dentro dos 5/10/15 min`, `${bad} problemas`);
process.exitCode = done();
