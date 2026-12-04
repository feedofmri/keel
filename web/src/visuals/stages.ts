import examples from "../data/benchmark-examples.json";
import type { Results } from "../lib/results";
import { pct } from "../lib/conformal";
import { glowFilter, mk } from "./svg";

// The four "How it works" diagrams and the guarantee chart. They always sit on dark stages, so
// they use fixed dark-palette colours. Their parts animate once the stage gets the .in class.
const C = { sig: "#43e8c4", amb: "#f2b45a", red: "#ff6b5e", ink: "#e2e8e6", ink2: "#a3adaa", mut: "#66716e", b: "rgba(255,255,255,.08)", s2: "#121918", s3: "#1a2220", blue: "#8b98ff" };
const MONO = "JetBrains Mono, monospace";
const text = (p: Element, at: Record<string, string | number>, s: string) => { mk(p, "text", { "font-family": MONO, ...at }).textContent = s; };

export type StageDraw = (svg: SVGSVGElement) => void;

// Every number in these diagrams comes from the recorded QuixBugs run (data/benchmark-examples.json).
const { merged, attacked, review, alpha, threshold } = examples;
const bug = (task: string) => task.split("/")[1];

// 01 generate: the failing test fans out to the candidates Muse Spark returned for one benchmark bug
export const drawGenerate: StageDraw = s => {
  const g = glowFilter(s, "gGen"), root = mk(s, "g", { class: "sway" });
  mk(root, "circle", { cx: 90, cy: 200, r: 30, fill: C.sig, opacity: .25, filter: `url(#${g})`, class: "pulse" });
  mk(root, "rect", { x: 40, y: 182, width: 100, height: 36, rx: 18, fill: C.s2, stroke: C.b });
  text(root, { x: 90, y: 205, "text-anchor": "middle", "font-size": 12, fill: C.ink }, "test ✕");
  merged.candidates.forEach((c, i) => {
    const y = 80 + i * 60, x = 470, applied = !(c.gates as string[]).includes("patch_did_not_apply"), color = applied ? C.sig : C.mut;
    mk(root, "path", { d: `M140 200 Q 260 ${200 + (y - 200) * 0.2} ${x - 110} ${y}`, fill: "none", stroke: color, "stroke-opacity": .35, class: "ray", style: `animation-delay:${i * .07}s` });
    const tg = mk(root, "g", { class: "cand", style: `animation-delay:${.25 + i * .07}s` });
    mk(tg, "rect", { x: x - 110, y: y - 20, width: 280, height: 40, rx: 6, fill: C.s2, stroke: C.b });
    text(tg, { x: x - 94, y: y + 4, "font-size": 12, fill: C.ink }, c.id);
    text(tg, { x: x + 154, y: y + 4, "text-anchor": "end", "font-size": 11, fill: color }, applied ? "applied" : "did not apply");
  });
};

// 02 attack: candidates x adversarial tests, one benchmark bug
export const drawAttack: StageDraw = s => {
  const g = glowFilter(s, "gAtk");
  const tests = attacked.attack_tests, cols = attacked.candidates;
  const x0 = 200, y0 = 80, dx = 92, dy = 44;
  for (let i = 0; i < tests; i++) text(s, { x: x0 - 44, y: y0 + i * dy + 4, "text-anchor": "end", "font-size": 11, fill: C.mut }, `attack_${i + 1}`);
  cols.forEach((c, j) => {
    const cx = x0 + j * dx, passes = c.attack_survival === 1;
    text(s, { x: cx, y: y0 - 40, "text-anchor": "middle", "font-size": 10, fill: C.mut }, `spark·${c.id.split("-").pop()}`);
    for (let i = 0; i < tests; i++) {
      const cy = y0 + i * dy, color = passes ? C.sig : C.red;
      const gg = mk(s, "g", { class: "dotc", style: `animation-delay:${(i * cols.length + j) * 0.03}s` });
      mk(gg, "circle", { cx, cy, r: 9, fill: color, opacity: passes ? .18 : .35, filter: `url(#${g})` });
      mk(gg, "circle", { cx, cy, r: passes ? 4 : 5, fill: color });
    }
  });
};

// 03 score: the risk score of each candidate against the certified threshold
export const drawScore: StageDraw = s => {
  const g = glowFilter(s, "gScore");
  const x0 = 190, w = 440, f = (v: number) => Math.max(.03, Math.pow(v, .42));
  merged.candidates.forEach((c, i) => {
    const y = 80 + i * 52, color = c.score <= threshold ? C.sig : C.amb;
    text(s, { x: x0 - 20, y: y + 4, "text-anchor": "end", "font-size": 11, fill: C.ink2 }, c.id);
    mk(s, "rect", { x: x0, y: y - 4, width: w, height: 8, rx: 4, fill: C.s3 });
    const bf = mk(s, "g", { class: "barfill", style: `animation-delay:${i * .1}s` });
    mk(bf, "rect", { x: x0, y: y - 4, width: w * f(c.score), height: 8, rx: 4, fill: color });
    mk(bf, "circle", { cx: x0 + w * f(c.score), cy: y, r: 10, fill: color, opacity: .35, filter: `url(#${g})` });
    text(s, { x: x0 + w + 12, y: y + 4, "font-size": 11, fill: C.mut }, c.score.toFixed(c.score < 0.01 ? 4 : 2));
  });
  const tx = x0 + w * Math.pow(threshold, .42);
  mk(s, "line", { x1: tx, x2: tx, y1: 44, y2: 320, stroke: C.ink, "stroke-dasharray": "3 4", opacity: .7 });
  text(s, { x: tx - 8, y: 44, "text-anchor": "end", "font-size": 11, fill: C.ink }, `λ̂ ${threshold.toFixed(3)}`);
};

// 04 decide: the keel line splits two benchmark bugs
export const drawDecide: StageDraw = s => {
  const g = glowFilter(s, "gDecide");
  mk(s, "line", { x1: 60, x2: 660, y1: 200, y2: 200, stroke: C.sig, "stroke-width": 1.5, opacity: .8 });
  mk(s, "line", { x1: 60, x2: 660, y1: 200, y2: 200, stroke: C.sig, "stroke-width": 10, opacity: .12, filter: `url(#${g})` });
  const row = (y: number, label: string, color: string, title: string, score: number, delay: number) => {
    const r = mk(s, "g", { class: "prrow", style: `animation-delay:${delay}s` });
    mk(r, "rect", { x: 110, y: y - 30, width: 500, height: 60, rx: 8, fill: C.s2, stroke: C.b });
    mk(r, "circle", { cx: 142, cy: y, r: 5, fill: color }); mk(r, "circle", { cx: 142, cy: y, r: 12, fill: color, opacity: .3, filter: `url(#${g})` });
    text(r, { x: 160, y: y + 4, "font-size": 12, fill: color }, label);
    mk(r, "text", { x: 300, y: y + 5, "font-family": "Instrument Sans, sans-serif", "font-size": 15, fill: C.ink }).textContent = title;
    text(r, { x: 590, y: y + 4, "text-anchor": "end", "font-size": 11, fill: C.mut }, `risk ${score.toFixed(score < 0.01 ? 4 : 3)}`);
  };
  const best = (e: typeof merged | typeof review) => Math.min(...e.candidates.map(c => c.score));
  row(120, "NEEDS REVIEW", C.amb, bug(review.task), best(review), .1);
  row(280, "AUTO-MERGE", C.sig, bug(merged.task), best(merged), .4);
  text(s, { x: 660, y: 192, "text-anchor": "end", "font-size": 11, fill: C.sig }, `calibrated at α = ${Math.round(alpha * 100)}%`);
};

// Guarantee: share of merged patches that are wrong, for Keel and two naive rules, against the y = α bound.
export const drawGuarantee = (d: Results): StageDraw => svg => {
  const m = d.evaluation.methods, al = d.evaluation.alphas;
  const Wc = 640, Hc = 360, L = 36, R = 120, T0 = 8, B0 = 28;
  const X = (a: number) => L + a / 0.5 * (Wc - L - R), Y = (v: number) => Hc - B0 - Math.min(v, 0.5) / 0.5 * (Hc - T0 - B0);
  const g = glowFilter(svg, "gGuar");
  for (const v of [0, .25, .5]) {
    mk(svg, "line", { x1: L, x2: Wc - R, y1: Y(v), y2: Y(v), stroke: "rgba(255,255,255,.06)" });
    text(svg, { x: L - 8, y: Y(v) + 4, "text-anchor": "end", "font-size": 11, fill: C.mut }, pct(v));
    text(svg, { x: X(v), y: Hc - 4, "text-anchor": "middle", "font-size": 11, fill: C.mut }, "α " + pct(v));
  }
  const series = [
    { name: "bound", color: C.ink2, dash: "4 6", w: 1.2, pts: al.map(a => [a, a]) },
    { k: "tests_pass", name: "tests pass", color: "#fb7a55", w: 1.6 },
    { k: "self_confidence", name: "self-confidence", color: C.amb, w: 1.6 },
    { k: "keel_ltt", name: "Keel", color: C.sig, w: 2.4, glow: true },
  ];
  const labels: { y: number; name: string; color: string }[] = [];
  series.forEach((s, i) => {
    const pts = s.pts || (m[s.k!] || []).map(r => [r.alpha, r.fdr]); if (!pts.length) return;
    const dd = pts.map((q, j) => (j ? "L" : "M") + X(q[0]).toFixed(1) + "," + Y(q[1]).toFixed(1)).join("");
    if (s.glow) mk(svg, "path", { d: dd, fill: "none", stroke: s.color, "stroke-width": 8, opacity: .25, filter: `url(#${g})`, class: "gline", style: `animation-delay:${i * .2}s` });
    const p = mk(svg, "path", { d: dd, fill: "none", stroke: s.color, "stroke-width": s.w, "stroke-linecap": "round", "stroke-linejoin": "round", class: s.dash ? "" : "gline" });
    if (s.dash) p.setAttribute("stroke-dasharray", s.dash); else p.style.animationDelay = (i * .2) + "s";
    const lp = pts[pts.length - 1]; labels.push({ y: Y(lp[1]) + 4, name: s.name, color: s.color });
  });
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 16);
  labels.forEach(l => { mk(svg, "text", { x: Wc - R + 12, y: l.y, "font-size": 13, fill: l.color, "font-family": "Instrument Sans, sans-serif" }).textContent = l.name; });
};
