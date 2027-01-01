import { CAKE_END, DROP_MS, FIELD, slabAt, type Cake } from "@/lib/cake";

// Pasta Kulesi'nin çizimi. Her şey oyunun o anki hâlinden ve saatten hesaplanır (kesilen parçanın
// düşüşü, kulenin devrilmesi): sayfa yenilense de aynı görünür. Ölçü birimi mm, alan 290 mm geniş.

const WIDE = FIELD / 100;
/** Bir katın yüksekliği, tezgâh ve bekleyen dilimin kuleden uzaklığı */
const TALL = 36;
const COUNTER = 40;
const HOVER = 26;
/** Kulenin tepesi yukarıdan en az bu kadar aşağıda kalır */
const HEADROOM = 128;
/** Devrilince üstten bu kadar kat düşer */
const TUMBLE = 4;

const ACCENT = "#6edba6";
type Taste = { sponge: string; cream: string; icing: string; dots: string };
const TASTES: Taste[] = [
    { sponge: "#f0c27e", cream: "#fff6e6", icing: "#f58cae", dots: "#ffffff" },
    { sponge: "#8d5837", cream: "#f8e5c9", icing: "#4b2817", dots: "#ffd166" },
    { sponge: "#eeb566", cream: "#ffffff", icing: "#fff0d2", dots: "#f27a64" },
    { sponge: "#e7c68a", cream: "#fff8ec", icing: "#a5cf6b", dots: "#6d4325" },
    { sponge: "#f0c27e", cream: "#fff6e6", icing: "#8492e6", dots: "#ffffff" },
];
/** Akan kremanın damla boyları, sırayla tekrarlar */
const DRIPS = [5, 9, 4, 7, 11, 5, 8];

export function cakePainter(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d");
    let camera = -1;
    let before = 0;

    function resize() {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    }
    resize();
    const watch = new ResizeObserver(resize);
    watch.observe(canvas);

    // Bir kat pasta: pandispanya, ortada krema, üstten akan sos ve şekerler
    function slab(x: number, y: number, w: number, floor: number) {
        if (!g || w <= 0) return;
        const taste = TASTES[floor % TASTES.length];
        const r = Math.min(4, w / 2);
        g.save();
        g.beginPath();
        g.roundRect(x, y, w, TALL, [r, r, 2, 2]);
        g.clip();
        g.fillStyle = taste.sponge;
        g.fillRect(x, y, w, TALL);
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(x, y + TALL - 3, w, 3);
        g.fillStyle = taste.cream;
        g.fillRect(x, y + 20, w, 4.5);
        g.fillStyle = taste.icing;
        g.fillRect(x, y, w, 9);
        const count = Math.max(1, Math.round(w / 13));
        const step = w / count;
        for (let i = 0; i < count; i++) {
            const length = DRIPS[(i + floor * 3) % DRIPS.length];
            g.beginPath();
            g.roundRect(x + i * step + step * 0.12, y + 5, step * 0.76, 4 + length, step * 0.38);
            g.fill();
        }
        g.fillStyle = "rgba(255,255,255,0.28)";
        g.fillRect(x + 3, y + 2, Math.max(0, w - 6), 1.6);
        g.fillStyle = taste.dots;
        for (let i = 0; i < count; i++) {
            g.fillRect(x + (i + 0.5) * step - 1.4, y + 4.5 + ((i * 5 + floor) % 3), 2.8, 1.4);
        }
        g.restore();
    }

    function tilted(x: number, y: number, w: number, floor: number, angle: number) {
        if (!g) return;
        g.save();
        g.translate(x + w / 2, y + TALL / 2);
        g.rotate(angle);
        slab(-w / 2, -TALL / 2, w, floor);
        g.restore();
    }

    function backdrop(high: number, top: (floor: number) => number, floors: number) {
        if (!g) return;
        g.fillStyle = "#1a1916";
        g.fillRect(0, 0, WIDE, high);
        // Arkadaki bar rafları kuleden yavaş kayar
        g.fillStyle = "#26241f";
        const first = Math.floor((camera * 0.5 - 60) / 130);
        for (let row = Math.max(0, first); row < first + 6; row++) {
            const y = high - 150 - row * 130 + camera * 0.5;
            g.fillRect(0, y, WIDE, 5);
            for (let i = 0; i < 9; i++) {
                const bottle = 34 + ((i * 7 + row * 5) % 24);
                g.fillRect(12 + i * 32, y - bottle, 14, bottle);
                g.fillRect(16 + i * 32, y - bottle - 12, 6, 12);
            }
        }
        // Her 5 katta bir çizgi
        g.font = "700 12px sans-serif";
        g.textAlign = "right";
        for (let n = 5; n <= floors + 10; n += 5) {
            const y = top(n);
            if (y < -5 || y > high) continue;
            g.fillStyle = "rgba(110,219,166,0.3)";
            for (let x = 0; x < WIDE; x += 9) g.fillRect(x, y, 4, 1.5);
            g.fillStyle = ACCENT;
            g.fillText(String(n), WIDE - 5, y - 4);
        }
        // Tezgâh ve pasta tabağı
        const counter = high - COUNTER + camera;
        g.fillStyle = "#5b3a20";
        g.fillRect(0, counter, WIDE, COUNTER);
        g.fillStyle = "#7a5130";
        g.fillRect(0, counter, WIDE, 6);
        g.fillStyle = "#cfc8bb";
        g.fillRect(WIDE / 2 - 20, counter - 6, 40, 7);
        g.fillStyle = "#f3eee5";
        g.beginPath();
        g.roundRect(WIDE / 2 - 76, counter - 11, 152, 6, 3);
        g.fill();
    }

    function cherry(x: number, y: number) {
        if (!g) return;
        g.strokeStyle = "#6d8f3c";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y - 12);
        g.quadraticCurveTo(x + 2, y - 24, x + 11, y - 27);
        g.stroke();
        g.fillStyle = "#e0364c";
        g.beginPath();
        g.arc(x, y - 7, 8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.beginPath();
        g.arc(x - 3, y - 10, 2, 0, Math.PI * 2);
        g.fill();
    }

    /** now: oyunun kaçıncı ms'si (geri sayımda eksi) */
    function paint(s: Cake, now: number) {
        if (!g) return;
        const scale = canvas.width / WIDE;
        const high = canvas.height / scale;
        const room = Math.max(2, Math.floor((high - COUNTER - 11 - HEADROOM) / TALL));
        const target = Math.max(0, s.layers.length - room) * TALL;
        const elapsed = before ? Math.min(0.05, (now - before) / 1000) : 0;
        camera = camera < 0 ? target : camera + (target - camera) * Math.min(1, elapsed * 8);
        before = now;
        // floor. katın üst kenarı
        const top = (floor: number) => high - COUNTER - 11 - (floor + 1) * TALL + camera;
        g.setTransform(scale, 0, 0, scale, 0, 0);
        backdrop(high, top, s.layers.length);

        const { last, layers } = s;
        const fell = s.end === CAKE_END.dustu;
        const age = last ? now - last.at : Infinity;
        const landing = !fell && age < DROP_MS;
        const standing = layers.length - (landing ? 1 : 0);
        const tumbled = fell && age > DROP_MS ? Math.max(1, layers.length - TUMBLE) : Infinity;
        const side = last && last.offset < 0 ? -1 : 1;

        for (let i = 0; i < standing; i++) {
            const { x, w } = layers[i];
            if (i < tumbled) {
                if (top(i) < high + TALL) slab(x / 100, top(i), w / 100, i);
                continue;
            }
            const t = (age - DROP_MS) / 1000;
            const force = 1 + (i - tumbled) * 0.7;
            const y = top(i) + 420 * t * t - 40 * t;
            if (y < high + 60) tilted(x / 100 + side * 55 * force * t, y, w / 100, i, side * 1.9 * force * t);
        }

        if (last && landing) {
            const end = top(layers.length - 1);
            const way = (age / DROP_MS) ** 2;
            slab(last.x / 100, end - HOVER * (1 - way), last.w / 100, layers.length - 1);
        } else if (last && fell) {
            const t = Math.max(0, age) / 1000;
            const y = top(layers.length) - HOVER + 420 * t * t;
            if (y < high + 60) tilted(last.x / 100 + side * 40 * t, y, last.w / 100, layers.length, side * 2.2 * t);
        } else if (last && last.perfect && age < DROP_MS + 400) {
            // Tam isabet: katın çevresinde açılan parlak çerçeve
            const t = (age - DROP_MS) / 400;
            const { x, w } = layers[layers.length - 1];
            g.strokeStyle = ACCENT;
            g.globalAlpha = 1 - t;
            g.lineWidth = 3;
            g.strokeRect(x / 100 - 10 * t, top(layers.length - 1) - 10 * t, w / 100 + 20 * t, TALL + 20 * t);
            g.globalAlpha = 1;
        } else if (last && !last.perfect) {
            // Taşan kısım kesilir, düşer
            const t = (age - DROP_MS) / 1000;
            const w = Math.abs(last.offset) / 100;
            const x = side < 0 ? last.x / 100 : (last.x + last.w) / 100 - w;
            const y = top(layers.length - 1) + 420 * t * t;
            if (y < high + 60) tilted(x + side * 45 * t, y, w, layers.length - 1, side * 3 * t);
        }

        if (s.end === null && now >= s.spawn - (layers.length === 1 ? Infinity : 0)) {
            const next = slabAt(s, now);
            slab(next.x / 100, top(layers.length) - HOVER, next.w / 100, layers.length);
        }
        if (s.end === CAKE_END.sure) {
            const { x, w } = layers[layers.length - 1];
            cherry((x + w / 2) / 100, top(layers.length - 1));
        }
    }

    return { paint, stop: () => watch.disconnect() };
}
