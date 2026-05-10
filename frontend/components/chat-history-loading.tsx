"use client";

export function ChatHistoryLoading() {
  return (
    <div className="flex h-full min-h-[260px] flex-col justify-center px-3 py-6">
      <div className="rounded-2xl border border-border/70 bg-background/70 p-4 shadow-sm">
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex items-center gap-3 rounded-xl border border-border/50 bg-card/70 px-3 py-3"
            >
              <div className="h-8 w-8 animate-pulse rounded-lg bg-muted" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3 w-3/4 animate-pulse rounded-full bg-muted" />
                <div className="h-2.5 w-1/2 animate-pulse rounded-full bg-muted/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
