import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { supabaseAdmin as db } from "@/lib/supabase-admin";
import { clearGameCache } from "@/lib/game";
import { notifyLive } from "@/lib/live-server";
import { checkItems, prizeLabel, type PrizeItem } from "@/lib/prizes";

const fail = (error: string, status = 409) => NextResponse.json({ error }, { status });
const NEED_SQL = "Ödüller için supabase/oduller.sql dosyasını çalıştır.";
function dbError(e: { code: string }) {
    return ["42703", "PGRST204", "PGRST202", "42883"].includes(e.code)
        ? fail(NEED_SQL)
        : fail("Ödül bilgisi alınamadı. Tekrar dene.", 500);
}
export async function GET() {
    if (!(await requireUser())) return fail("Giriş gerekli.", 401);
    const { data, error } = await db.from("app_state")
        .select("night_open,prize_on,prize_next_list,prize_stock_list").eq("id", 1).single();
    if (error) return dbError(error);
    const items = data.night_open ? data.prize_stock_list : data.prize_next_list;
    if (!Array.isArray(items)) return fail(NEED_SQL);
    return NextResponse.json({ open: data.night_open, on: data.prize_on !== false, items: items.map((p: PrizeItem) => ({ ...p, label: prizeLabel(p.label) })) },
        { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
    if (!(await requireUser())) return fail("Giriş gerekli.", 401);
    const body = await req.json().catch(() => null);
    if (body?.action === "save") {
        const checked = checkItems(body.items);
        if ("error" in checked) return fail(checked.error, 400);
        const { data, error } = await db.from("app_state").update({ prize_next_list: checked.items })
            .eq("id", 1).eq("night_open", false).select("id").maybeSingle();
        if (error) return dbError(error);
        if (!data) return fail("Gece açıkken stok değiştirilemez.");
    } else if (body?.action === "toggle" && typeof body.on === "boolean") {
        // Çarkı aç / kapat: kapalıyken kazanana ödülü grup sahneden söyler
        const { error } = await db.from("app_state").update({ prize_on: body.on }).eq("id", 1);
        if (error) return dbError(error);
        clearGameCache(true);
        notifyLive("game");
    } else if (body?.action === "spin" && typeof body.round === "string" &&
        /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.round)) {
        const { data, error } = await db.rpc("spin_prize", { p_round: body.round });
        if (error) return dbError(error);
        if (data?.error) return fail(data.error);
        clearGameCache();
        notifyLive("game");
    } else return fail("Geçersiz ödül işlemi.", 400);
    return NextResponse.json({ ok: true });
}
