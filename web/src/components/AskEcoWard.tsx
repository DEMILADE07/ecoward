"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import { regions } from "@/lib/data";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGEST = [
  "Which 3 regions should we act on first, and why?",
  "Why is the UK still behind the EU on waiting times?",
  "How much CO₂e and money does the network plan save?",
  "Can we trust synthetic data for this?",
];

// What the user is looking at, so "this region" questions work.
function pageContext() {
  if (typeof window === "undefined") return "";
  const u = new URL(window.location.href);
  const r = u.searchParams.get("r");
  const reg = r ? regions.find((x) => String(x.id) === r) : undefined;
  const tab = u.searchParams.get("tab");
  return [u.pathname === "/" ? "landing page" : u.pathname.slice(1), tab && `tab ${tab}`, reg && `region ${reg.name} (${reg.code})`].filter(Boolean).join(", ");
}

export default function AskEcoWard() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, open]);

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const history: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setQ(""); setBusy(true);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history, context: pageContext() }) });
      if (!res.body) throw new Error("no body");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs([...history, { role: "assistant", content: acc }]);
      }
      if (!acc) setMsgs([...history, { role: "assistant", content: "I didn't get an answer back. Try again in a moment." }]);
    } catch {
      setMsgs([...history, { role: "assistant", content: "I couldn't reach the AI just now. The dashboard and planner still work offline." }]);
    }
    setBusy(false);
  };

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} aria-label="Ask EcoWard"
        className="fixed right-4 z-[60] inline-flex items-center gap-2 rounded-full bg-mint px-4 py-3 text-sm font-semibold text-bg shadow-[0_10px_40px_-8px_rgba(61,220,151,.6)] transition hover:bg-[#5ef0b0]"
        style={{ bottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}>
        {open ? <X size={18} /> : <MessageCircle size={18} />}{open ? "Close" : "Ask EcoWard"}
      </button>

      {open && (
        <div className="fade-in fixed right-4 z-[60] flex w-[min(400px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-line bg-surface/95 shadow-2xl backdrop-blur-xl"
          style={{ bottom: "calc(76px + env(safe-area-inset-bottom, 0px))", height: "min(560px, calc(100dvh - 140px))" }}>
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-mint/15 text-mint"><Sparkles size={16} /></span>
            <div className="min-w-0">
              <div className="text-sm font-semibold">Ask EcoWard</div>
              <div className="truncate text-[11px] text-muted">Grok, answering only from EcoWard&apos;s data, forecasts and sourced factors</div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-[13.5px] leading-relaxed">
            {msgs.length === 0 && (
              <div>
                <p className="text-muted">Ask anything about the 212 regions, the forecasts, or the waste plan. Try:</p>
                <div className="mt-3 space-y-2">
                  {SUGGEST.map((s) => (
                    <button key={s} onClick={() => ask(s)} className="block w-full rounded-xl border border-line bg-white/[.03] px-3 py-2 text-left text-[13px] text-ink transition hover:border-mint/40 hover:bg-mint/5">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div className={m.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-md bg-mint/15 px-3 py-2 text-ink" : "whitespace-pre-wrap text-ink/90"}>
                  {m.content}
                  {m.role === "assistant" && busy && i === msgs.length - 1 && (
                    m.content ? <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-mint align-middle" /> : <span className="text-muted">Reading the forecasts…</span>
                  )}
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2 border-t border-line p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What's driving waits in Brazil?" maxLength={500}
              className="min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none placeholder:text-faint focus:border-mint/50" />
            <button type="submit" disabled={busy || !q.trim()} aria-label="Send" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-bg disabled:opacity-40"><Send size={16} /></button>
          </form>
        </div>
      )}
    </>
  );
}
