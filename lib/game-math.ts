// Matematik maçı: "3 + 5 − 1", "10 × 3 − 27" gibi kısa ve kolay işlemler. Liste yok, her maçta
// yeniden üretilir. Cevap hep 0 ile 100 arasında tam sayı; yanlış şıklar cevaba yakın, biri de
// işlem sırasını karıştıranın bulacağı sayıdır.

import { answerSlots, placeAnswer, shuffle } from "./answer-slots";

export type MathQuestion = { question: string; options: string[]; answer: number };
/** trap: işlemi soldan sağa ya da ters yapanın bulacağı sonuç */
type Sum = { text: string; value: number; trap: number };

const pick = (from: number, to: number) => from + Math.floor(Math.random() * (to - from + 1));

const KINDS: (() => Sum)[] = [
    () => {
        const [a, b] = [pick(2, 12), pick(2, 12)];
        const c = pick(1, Math.min(9, a + b - 1));
        return { text: `${a} + ${b} − ${c}`, value: a + b - c, trap: a + b + c };
    },
    () => {
        const [a, b, c] = [pick(10, 30), pick(2, 9), pick(2, 9)];
        return { text: `${a} − ${b} + ${c}`, value: a - b + c, trap: a - b - c };
    },
    () => {
        const [a, b] = [pick(2, 10), pick(2, 9)];
        const c = pick(1, Math.min(30, a * b - 1));
        return { text: `${a} × ${b} − ${c}`, value: a * b - c, trap: a * b + c };
    },
    () => {
        const [a, b, c] = [pick(2, 9), pick(2, 9), pick(2, 12)];
        return { text: `${a} × ${b} + ${c}`, value: a * b + c, trap: a * (b + c) };
    },
    () => {
        const [a, b, c] = [pick(2, 12), pick(2, 9), pick(2, 9)];
        return { text: `${a} + ${b} × ${c}`, value: a + b * c, trap: (a + b) * c };
    },
    () => {
        const [b, q, c] = [pick(2, 9), pick(2, 9), pick(2, 12)];
        return { text: `${b * q} ÷ ${b} + ${c}`, value: q + c, trap: Math.abs(q - c) };
    },
];

function wrongAnswers({ value, trap }: Sum): number[] {
    const near = shuffle([1, 2, 3, 10].flatMap((d) => [value - d, value + d]));
    const all = [...new Set([trap, ...near])].filter((n) => n >= 0 && n !== value);
    return all.slice(0, 3);
}

/** n işlem: çeşitleri sırayla değişir, aynı işlem iki kez çıkmaz */
export function mathQuestions(n: number): MathQuestion[] {
    const slots = answerSlots(n, 4);
    const kinds = shuffle(KINDS);
    const seen = new Set<string>();
    return slots.map((slot, i) => {
        let sum: Sum;
        do sum = kinds[i % kinds.length]();
        while (seen.has(sum.text));
        seen.add(sum.text);
        return {
            question: `${sum.text} = ?`,
            options: placeAnswer(sum.value, wrongAnswers(sum), slot).map(String),
            answer: slot,
        };
    });
}
