import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Giriş yapmış grup üyesinin oturum bilgisi, giriş yoksa null.
// getClaims oturum anahtarının imzasını sunucuda kendisi doğrular (projede ES256 anahtar var),
// getUser gibi her çağrıda Supabase'e ayrıca gitmez: dashboard API'leri bu sayede hızlı.
export async function requireUser() {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    // Supabase'e o an ulaşılamadı: "giriş yok" demek değildir (401 dashboard'u giriş sayfasına atardı)
    if (isAuthRetryableFetchError(error)) throw error;
    if (error || !data?.claims) return null;
    return data.claims;
}
