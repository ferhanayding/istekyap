import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";

const PAGE = 1000;

// Supabase bir seferde en fazla 1000 satır verir: sayfa sayfa çek. order: satırlar sayfalar arasında
// yer değiştirmesin diye sıralanacak sütunlar (birincil anahtar)
export async function allRows<T>(table: string, columns: string, order: string[] = []): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
        let query = supabaseAdmin.from(table).select(columns);
        for (const column of order) query = query.order(column);
        const { data, error } = await query.range(from, from + PAGE - 1);
        if (error) throw error;
        out.push(...((data ?? []) as T[]));
        if (!data || data.length < PAGE) return out;
        if (from > 50 * PAGE) return out; // emniyet
    }
}
