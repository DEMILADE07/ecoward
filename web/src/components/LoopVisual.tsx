"use client";
import { motion } from "framer-motion";
import { Brain, Search, Recycle, FileCheck2 } from "lucide-react";

const steps = [
  { icon: Brain, label: "Predict", sub: "AI forecasts pressure", angle: -90 },
  { icon: Search, label: "Explain", sub: "Drivers behind each warning", angle: 0 },
  { icon: Recycle, label: "Prevent", sub: "Cut avoidable bed-days & waste", angle: 90 },
  { icon: FileCheck2, label: "Act", sub: "Board-ready action brief", angle: 180 },
];

export default function LoopVisual() {
  const R = 150;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px]">
      <div className="absolute inset-0 rounded-full bg-mint/10 blur-3xl" />
      <svg viewBox="-210 -210 420 420" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="ring" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <circle r={R} fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth="1.5" />
        <motion.circle r={R} fill="none" stroke="url(#ring)" strokeWidth="2.5" strokeLinecap="round"
          strokeDasharray="120 822" animate={{ strokeDashoffset: [0, -942] }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }} />
        <circle r={R - 46} fill="none" stroke="rgb(255 255 255 / .06)" strokeDasharray="2 6" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-display text-[13px] uppercase tracking-[.25em] text-muted">SDG 12</div>
          <div className="font-display text-3xl font-semibold text-gradient">More care.<br />Less waste.</div>
        </div>
      </div>
      {steps.map((s, i) => {
        const a = (s.angle * Math.PI) / 180;
        const x = 50 + (Math.cos(a) * R * 100) / 420, y = 50 + (Math.sin(a) * R * 100) / 420;
        const Icon = s.icon;
        return (
          <motion.div key={s.label} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}
            initial={{ opacity: 0, scale: .7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .3 + i * .15, type: "spring" }}>
            <div className="flex flex-col items-center gap-1">
              <div className="grid h-12 w-12 place-items-center rounded-2xl border border-mint/30 text-mint shadow-[0_8px_24px_-8px_rgb(52_211_153/.5)] bg-surface-2">
                <Icon size={20} />
              </div>
              <div className="whitespace-nowrap rounded-md bg-bg/80 px-1.5 text-[12px] font-semibold">{s.label}</div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
