export const CLEAR_SEARCH_EVENT = "istek:aramayi-temizle";

// Sayfa tek parça kayar (app/components/AppTabs): en üstte bilet ve grup adı [data-scroll-top] kayıp
// gider, istek butonu ve oyun kutusu üstte sabit kalır. --sabit: o kutunun yüksekliği.
const scrollBox = (el: Element | null | undefined) => el?.closest<HTMLElement>("[data-scroll-list]");

/** Bilet ve grup adı geçilir, liste ekranın başına gelir. always değilse sadece aşağıdaysan. */
export function scrollToListStart(el: Element | null, always = false) {
    const box = scrollBox(el);
    const head = box?.querySelector<HTMLElement>("[data-scroll-top]")?.offsetHeight ?? 0;
    if (box && (always || box.scrollTop > head)) box.scrollTo({ top: head });
}

// Çalan şarkının satırına kayar (playlist ya da istek listesi, hangisindeyse)
export function scrollToTrack(id: string) {
    // İki sekme de DOM'da kalır. Yalnızca açık listedeki satıra kay.
    const el = [document.getElementById(`track-${id}`), document.getElementById(`req-${id}`)]
        .find((row) => row?.getClientRects().length);
    const box = scrollBox(el);
    if (!el || !box) return;

    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    // Sabit kutu satırı örtmesin: altında kalan alanın ortasına gelir
    const pinned = parseFloat(box.style.getPropertyValue("--sabit")) || 0;
    const top =
        box.scrollTop + (r.top - b.top) - pinned - (box.clientHeight - pinned - r.height) / 2;
    box.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}
