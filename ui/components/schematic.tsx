// Load-case schematic drawn from a problem's own parameters: supports, load, span and envelope.
// Proportions follow the numbers horizontally; depth is exaggerated when the member is slender.
import type { Schematic as S } from "@/lib/engineering";

const W = 640;
const PAD = 56;

export function Schematic({ s, caption }: { s: S; caption?: string }) {
  const scale = (W - 2 * PAD) / s.length;
  const x = (mm: number) => PAD + mm * scale;
  const trueH = (s.height ?? s.length / 10) * scale;
  const h = Math.max(trueH, 22);
  const exaggerated = h > trueH * 1.05;
  const top = 70;
  const bottom = top + h;
  const H = bottom + 92;
  const n = (v: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(v);
  const span = s.supports.length === 2 ? s.supports[1] - s.supports[0] : undefined;

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-foreground" role="img" aria-label={describe(s)}>
        <defs>
          <pattern id="sch-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="1" opacity="0.45" />
          </pattern>
          <marker id="sch-arrow" viewBox="0 0 10 10" refX="5" refY="9" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L5,10 L10,0 z" fill="currentColor" />
          </marker>
          <marker id="sch-tick" viewBox="0 0 2 10" refX="1" refY="5" markerWidth="2" markerHeight="10" orient="auto">
            <rect width="2" height="10" fill="currentColor" />
          </marker>
        </defs>

        {/* member */}
        <rect x={x(0)} y={top} width={s.length * scale} height={h} rx="1.5" className="fill-muted stroke-foreground/70" strokeWidth="1.25" />

        {/* model nodes from a submitted deck */}
        {s.nodes?.length ? (
          <g className="fill-foreground">
            <line x1={x(0)} x2={x(s.length)} y1={top + h / 2} y2={top + h / 2} stroke="currentColor" strokeWidth="1" opacity="0.5" />
            {s.nodes.map((nx, i) => (
              <circle key={i} cx={x(nx)} cy={top + h / 2} r={s.nodes!.length > 60 ? 1.6 : 2.6} />
            ))}
          </g>
        ) : null}

        {/* supports */}
        {s.support === "cantilever" ? (
          <g>
            <rect x={x(0) - 16} y={top - 26} width="16" height={h + 52} fill="url(#sch-hatch)" />
            <line x1={x(0)} x2={x(0)} y1={top - 26} y2={bottom + 26} stroke="currentColor" strokeWidth="1.75" />
          </g>
        ) : (
          s.supports.map((sx, i) => (
            <g key={i}>
              <path d={`M${x(sx)},${bottom} l-11,18 h22 z`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <line x1={x(sx) - 16} x2={x(sx) + 16} y1={bottom + 21} y2={bottom + 21} stroke="currentColor" strokeWidth="1.25" />
            </g>
          ))
        )}

        {/* load */}
        {Number.isFinite(s.loadN) ? (
          <g>
            <line x1={x(s.loadAt)} x2={x(s.loadAt)} y1={top - 52} y2={top - 4} stroke="currentColor" strokeWidth="2" markerEnd="url(#sch-arrow)" />
            <text x={x(s.loadAt) + 9} y={top - 38} className="fill-foreground font-mono text-[13px] font-medium">
              {n(s.loadN)} N
            </text>
          </g>
        ) : (
          <g className="text-muted-foreground">
            <line x1={x(s.loadAt)} x2={x(s.loadAt)} y1={top - 52} y2={top - 4} stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#sch-arrow)" />
            <text x={x(s.loadAt) - 9} y={top - 38} textAnchor="end" className="fill-muted-foreground font-mono text-[12px]">tip load not given</text>
          </g>
        )}

        {/* height */}
        {s.height ? (
          <g className="fill-muted-foreground text-muted-foreground">
            <line x1={x(s.length) + 16} x2={x(s.length) + 16} y1={top} y2={bottom} stroke="currentColor" markerStart="url(#sch-tick)" markerEnd="url(#sch-tick)" />
            <text x={x(s.length) + 22} y={top + h / 2 + 4} className="font-mono text-[11px]">
              {n(s.height)}
              {exaggerated ? "*" : ""} mm {s.heightLabel ?? ""}
            </text>
          </g>
        ) : null}

        {/* overall length */}
        <g className="fill-muted-foreground text-muted-foreground">
          <line x1={x(0)} x2={x(s.length)} y1={bottom + 44} y2={bottom + 44} stroke="currentColor" markerStart="url(#sch-tick)" markerEnd="url(#sch-tick)" />
          <text x={(x(0) + x(s.length)) / 2} y={bottom + 60} textAnchor="middle" className="font-mono text-[12px]">
            {n(s.length)} mm{span && Math.abs(span - s.length) > 1e-6 ? ` overall · ${n(span)} mm between supports` : ""}
          </text>
        </g>
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
        <span>{caption ?? "Load case, drawn from the problem's inputs"}</span>
        <span>
          {s.section ? `Section ${s.section}` : null}
          {s.nodes?.length ? `${s.section ? " · " : ""}${s.nodes.length} nodes in the submitted model` : null}
          {exaggerated ? `${s.section || s.nodes?.length ? " · " : ""}*depth exaggerated` : null}
        </span>
      </figcaption>
    </figure>
  );
}

function describe(s: S) {
  return `${s.support === "cantilever" ? "Cantilever fixed at the left end" : "Simply supported member"}, ${s.length} mm long, ${Number.isFinite(s.loadN) ? `${s.loadN} N load` : "a load whose value is not given"} at x = ${s.loadAt} mm${s.nodes?.length ? `, modelled with ${s.nodes.length} nodes` : ""}.`;
}
