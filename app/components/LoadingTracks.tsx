// Liste gelene kadar: satırların boş hâli (numara, kapak, iki çizgi)
export default function LoadingTracks() {
    return (
        <div aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex animate-pulse gap-3 border-b border-line py-3 motion-reduce:animate-none">
                    <div className="my-3 h-4 w-6 shrink-0 bg-line" />
                    <div className="size-10 shrink-0 bg-line" />
                    <div className="flex h-[61px] flex-1 flex-col gap-3 pt-1">
                        <div className="h-3.5 w-3/5 bg-line" />
                        <div className="h-2.5 w-1/3 bg-line" />
                    </div>
                </div>
            ))}
        </div>
    );
}
