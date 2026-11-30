// Tempo: musculação independente do alongamento e estimativa sem descanso depois da última série
import { suite, pick } from './_util.mjs';
const T = await import('../../js/data/templates.js');
const { check, done } = suite('Tempo de musculação e estimativa');
check(T.estimateMinutes([{ sets: 3, rest: 60 }]) === 4, 'Um exercício 3×, descanso 60 s = 3×40 s + 2×60 s = 4 min (sem descanso após a última série)', `${T.estimateMinutes([{ sets: 3, rest: 60 }])} min`);
check(T.estimateMinutes([{ sets: 3, rest: 60 }, { sets: 3, rest: 60 }]) === 9, 'Dois exercícios = 4 + 1 min de transição + 4 = 9 min', `${T.estimateMinutes([{ sets: 3, rest: 60 }, { sets: 3, rest: 60 }])} min`);
const base = { goals: ['recomposicao'], level: 'intermediario', days: 4, split: 'supinf', equipment: 'academia', sessionMin: 60, focus: ['Glúteos'] };
const sig = (pr) => JSON.stringify(pr.days.map((d) => d.exercises.map((e) => [e.exId, e.sets, e.reps])));
check(sig(T.suggestProgram({ ...base, stretchMin: 5 })) === sig(T.suggestProgram({ ...base, stretchMin: 15 })), 'Escolher 5 ou 15 min de alongamento não muda a musculação');
let over = 0, n = 0;
for (let i = 0; i < 4000; i++) {
  const p = { goals: [pick(['massa', 'secar', 'saude', 'forca', 'recomposicao'])], level: pick(['iniciante', 'intermediario', 'avancado']), days: pick([2, 3, 4, 5, 6]), split: pick(['auto', 'grupos', 'corpo', 'supinf']), equipment: pick(['academia', 'basica', 'casa']), sessionMin: pick([30, 45, 60, 75, 90]), stretchMin: pick([5, 10, 15]) };
  for (const d of T.suggestProgram(p).days) { n++; if (T.estimateMinutes(d.exercises) > p.sessionMin + 3) over++; }
}
check(over === 0, `Musculação cabe no tempo escolhido (+3 min de tolerância) em ${n} dias aleatórios`, `${over} acima`);
process.exitCode = done();
