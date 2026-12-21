export const PRIZES = [
    { label: "Shot", icon: "🥃", color: "#fbb561" },
    { label: "Bira", icon: "🍺", color: "#6edba6" },
    { label: "Çikolata", icon: "🍫", color: "#f99db1" },
    { label: "Çakmak", icon: "🔥", color: "#84c4fc" },
    { label: "Haftaya LƏYSAN sahnesine ücretsiz giriş", icon: "🎟️", color: "#d2b0ff" },
] as const;
export const SPIN_MS = 7000;
export const DISPLAY_MS = SPIN_MS + 15000;
export type PrizeSpin = { index: number; start: number; weights: number[] };
export type PrizeRecord = Omit<PrizeSpin, "weights"> & { stock: number[] };

export function validStock(stock: unknown): stock is number[] {
    return Array.isArray(stock) && stock.length === PRIZES.length &&
        stock.every(n => Number.isInteger(n) && n >= 0 && n <= 9999);
}

// Son ödül sabit paylıdır. Dilimler çekilişten hemen önceki stokla çizilir.
export function weights(stock: number[]) {
    const total = stock.slice(0, 4).reduce((a, b) => a + b, 0);
    const pass = stock[4] ? (total ? 0.05 : 1) : 0;
    return stock.map((n, i) => i === 4 ? pass : total ? (1 - pass) * n / total : 0);
}

export function slices(weights: number[]) {
    let angle = 0;
    return weights.map((weight, i) => {
        const from = angle;
        angle += weight * 360;
        return { i, from, to: angle, mid: (from + angle) / 2 };
    }).filter(s => s.to > s.from);
}
