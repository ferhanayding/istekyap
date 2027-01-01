export function shuffle<T>(list: readonly T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/**
 * Bir maçta doğru cevapların şık sıraları. Yerler rastgele ama dengeli: aynı şıkka en fazla belli
 * sayıda doğru cevap düşer, "hepsine A" diyen bütün soruları tutturamaz (31 Aralık 2026'da oldu).
 */
export function answerSlots(questions: number, options: number): number[] {
    const most = Math.max(2, Math.floor(questions / options) + 1);
    for (;;) {
        const slots = Array.from({ length: questions }, () => Math.floor(Math.random() * options));
        if (slots.every((s) => slots.filter((x) => x === s).length <= most)) return slots;
    }
}

/** Doğru cevabı istenen sıraya koyar, yanlışları karıştırıp çevresine dizer */
export function placeAnswer<T>(right: T, wrong: readonly T[], slot: number): T[] {
    const options = shuffle(wrong);
    options.splice(slot, 0, right);
    return options;
}
