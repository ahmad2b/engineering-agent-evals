"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * One loop, one light, one story.
 *
 * Your agent's work travels forward into the evals and comes out as results, requirement by requirement; what to
 * fix travels back, and the next version of the agent goes round again. Each lap the agent's version increases and
 * one more requirement passes; the unmeasured one stays unmeasured, because the evals never guess.
 *
 * A single requestAnimationFrame clock drives everything (light position, evals glow, results, version), so nothing
 * drifts out of step. Pauses off-screen and on request; reduced motion shows a still final frame.
 */

const LAP_MS = 7000;
const AGENT = { x: 190, y: 170 };
const EVALS = { x: 500, y: 170, r: 74 };
const RESULTS = { x: 810, y: 170 };
// racetrack: forward along the top (through the three), back along the bottom
const TRACK = "M190 170 L810 170 C 990 170 990 330 810 330 L 190 330 C 15 330 15 170 190 170";

type V = "pass" | "fail" | "unmeasured";
const LAPS: V[][] = [
  ["pass", "fail", "fail", "unmeasured"],
  ["pass", "pass", "fail", "unmeasured"],
  ["pass", "pass", "pass", "unmeasured"],
];
const TONE: Record<V, string> = { pass: "var(--pass)", fail: "var(--fail)", unmeasured: "var(--muted-foreground)" };
const BARS = [118, 92, 132, 104];
const TRAIL = 7;

export function HeroLoop() {
  const svgRef = useRef<SVGSVGElement>(null);
  const trackRef = useRef<SVGPathElement>(null);
  const lightRef = useRef<SVGGElement>(null);
  const trailRefs = useRef<(SVGCircleElement | null)[]>([]);
  const glowRef = useRef<SVGCircleElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);

  const [lap, setLap] = useState(2); // what the results show (index into LAPS)
  const [version, setVersion] = useState(3);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [visible, setVisible] = useState(true);

  // reduced motion: a still, complete frame
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setStill(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // only animate while on screen
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the single clock
  const clock = useRef({ elapsed: 0, last: 0, lapIndex: -1, shownFor: -1 });
  useEffect(() => {
    const path = trackRef.current;
    if (!path || still || paused || !visible) return;
    const L = path.getTotalLength();
    const atEvals = (EVALS.x - AGENT.x) / L;
    const atResults = (RESULTS.x - AGENT.x) / L;
    let raf = 0;
    clock.current.last = performance.now();

    const frame = (now: number) => {
      const c = clock.current;
      c.elapsed += now - c.last;
      c.last = now;
      const total = c.elapsed / LAP_MS;
      const lapIndex = Math.floor(total) % LAPS.length;
      const p = total % 1;

      if (lapIndex !== c.lapIndex) { c.lapIndex = lapIndex; setVersion(lapIndex + 1); }
      if (p >= atResults && c.shownFor !== lapIndex) { c.shownFor = lapIndex; setLap(lapIndex); }

      const head = path.getPointAtLength(p * L);
      lightRef.current?.setAttribute("transform", `translate(${head.x} ${head.y})`);
      trailRefs.current.forEach((dot, i) => {
        if (!dot) return;
        const q = ((p - (i + 1) * 0.0065) % 1 + 1) % 1;
        const pt = path.getPointAtLength(q * L);
        dot.setAttribute("cx", String(pt.x));
        dot.setAttribute("cy", String(pt.y));
      });

      // the evals glow as the light passes through them
      const d = Math.abs(p - atEvals) * L;
      const g = Math.max(0, 1 - d / 150);
      glowRef.current?.setAttribute("opacity", String(0.25 + 0.75 * g));
      ringRef.current?.setAttribute("r", String(EVALS.r + 6 + 16 * g));
      ringRef.current?.setAttribute("opacity", String(0.5 * g));

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [still, paused, visible]);

  const results = LAPS[still ? 2 : lap];
  const fg = "var(--foreground)";
  const muted = "var(--muted-foreground)";
  const bg = "var(--background)";
  const line = "var(--border)";

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox="0 78 1000 294"
        overflow="visible"
        role="img"
        aria-labelledby="hero-loop-title hero-loop-desc"
        className="block h-auto w-full select-none"
      >
        <title id="hero-loop-title">Your agent, evals and results in one loop</title>
        <desc id="hero-loop-desc">
          Your agent&apos;s delivered work goes into the evals and comes out as results, requirement by requirement. What to
          fix goes back to the agent, and the next version goes round again. With each version more requirements pass;
          a requirement that cannot be measured is shown as unmeasured.
        </desc>
        <defs>
          <radialGradient id="hl-glow">
            <stop offset="0" stopColor={fg} stopOpacity="0.16" />
            <stop offset="0.55" stopColor={fg} stopOpacity="0.05" />
            <stop offset="1" stopColor={fg} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hl-light">
            <stop offset="0" stopColor={fg} stopOpacity="1" />
            <stop offset="0.35" stopColor={fg} stopOpacity="0.35" />
            <stop offset="1" stopColor={fg} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* the loop */}
        <path ref={trackRef} d={TRACK} fill="none" stroke={line} strokeWidth="1.5" />
        <path d={TRACK} fill="none" stroke={muted} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="1 10" strokeLinecap="round" />
        <text x="345" y="156" textAnchor="middle" fontSize="15" fill={muted}>work</text>
        <text x="655" y="156" textAnchor="middle" fontSize="15" fill={muted}>evidence</text>
        <text x="500" y="358" textAnchor="middle" fontSize="15" fill={muted}>what to fix, next version</text>

        {/* the light: drawn under the nodes, so it enters the evals and emerges */}
        {!still && (
          <g>
            {Array.from({ length: TRAIL }, (_, i) => (
              <circle key={i} ref={(el) => { trailRefs.current[i] = el; }} cx={AGENT.x} cy={AGENT.y} r={4.5 - i * 0.5} fill={fg} opacity={0.5 - i * 0.065} />
            ))}
            <g ref={lightRef} transform={`translate(${AGENT.x} ${AGENT.y})`}>
              <circle r="18" fill="url(#hl-light)" />
              <circle r="4.5" fill={fg} />
            </g>
          </g>
        )}

        {/* your agent */}
        <g>
          <rect x={AGENT.x - 92} y={AGENT.y - 40} width="184" height="80" rx="18" fill={bg} stroke={line} strokeWidth="1.5" />
          <text x={AGENT.x - 66} y={AGENT.y + 7} fontSize="20" fontWeight="600" fill={fg}>Your agent</text>
          <rect x={AGENT.x + 40} y={AGENT.y - 13} width="36" height="26" rx="13" fill={fg} fillOpacity="0.07" stroke={line} />
          <text key={version} x={AGENT.x + 58} y={AGENT.y + 5} textAnchor="middle" fontSize="13" fontWeight="600" fill={fg}
            fontFamily="var(--font-mono, ui-monospace, monospace)" className="hl-fade">
            v{still ? 3 : version}
          </text>
        </g>

        {/* evals: the focal point */}
        <circle ref={glowRef} cx={EVALS.x} cy={EVALS.y} r={EVALS.r + 90} fill="url(#hl-glow)" opacity={still ? 0.6 : 0.25} />
        <circle ref={ringRef} cx={EVALS.x} cy={EVALS.y} r={EVALS.r + 6} fill="none" stroke={fg} strokeWidth="1" opacity="0" />
        <circle cx={EVALS.x} cy={EVALS.y} r={EVALS.r} fill={bg} stroke={fg} strokeWidth="1.75" />
        <circle cx={EVALS.x} cy={EVALS.y} r={EVALS.r - 10} fill="none" stroke={line} strokeWidth="1" />
        <text x={EVALS.x} y={EVALS.y + 9} textAnchor="middle" fontSize="28" fontWeight="650" letterSpacing="-0.5" fill={fg}>Evals</text>

        {/* results: requirement by requirement */}
        <g>
          <rect x={RESULTS.x - 110} y={RESULTS.y - 78} width="220" height="156" rx="18" fill={bg} stroke={line} strokeWidth="1.5" />
          <text x={RESULTS.x - 84} y={RESULTS.y - 44} fontSize="20" fontWeight="600" fill={fg}>Results</text>
          {results.map((v, i) => {
            const y = RESULTS.y - 22 + i * 26;
            return (
              <g key={i}>
                <circle cx={RESULTS.x - 78} cy={y} r="5" fill={v === "unmeasured" ? "none" : TONE[v]} stroke={TONE[v]} strokeWidth="1.5"
                  strokeDasharray={v === "unmeasured" ? "2 2" : undefined} style={{ transition: "fill 500ms ease, stroke 500ms ease" }} />
                <rect x={RESULTS.x - 64} y={y - 3} width={BARS[i] * 0.5} height="6" rx="3" fill={fg} fillOpacity="0.12" />
                <text x={RESULTS.x + 86} y={y + 4} textAnchor="end" fontSize="11.5" fontWeight="600" fill={TONE[v]}
                  style={{ transition: "fill 500ms ease" }}>{v}</text>
              </g>
            );
          })}
        </g>
      </svg>

      {!still && (
        <button
          type="button"
          onClick={() => setPaused((x) => !x)}
          aria-label={paused ? "Play animation" : "Pause animation"}
          className="absolute right-1 bottom-0 inline-flex size-7 items-center justify-center rounded-full border bg-background/80 text-muted-foreground opacity-50 backdrop-blur transition-opacity hover:opacity-100 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
        </button>
      )}
      <style>{`.hl-fade{animation:hl-fade 600ms ease both}@keyframes hl-fade{from{opacity:0}to{opacity:1}}`}</style>
    </div>
  );
}
