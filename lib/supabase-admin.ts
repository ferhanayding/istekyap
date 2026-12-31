import "server-only";
import { createClient } from "@supabase/supabase-js";

export const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
        auth: { persistSession: false, autoRefreshToken: false },
        // Veritabanı cevap vermiyorsa 20 sn bekleyip üç kez daha denemek yükü katlar: 8 sn'de vazgeç,
        // kendiliğinden tekrarlama. Telefonlar zaten aralıklı olarak yeniden sorar (lib/use-poll).
        db: { timeout: 8_000, retry: false },
    }
);