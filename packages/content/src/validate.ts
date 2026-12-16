/** Sanity-checks every lesson: ids unique, flows reference existing components, steps 1+. */
import { LESSONS, MODULES, LOCALES, lessonTranslation, packetPath, translationCoverage } from "./index";

let errors = 0;
let warnings = 0;
const warn = (msg: string) => { warnings++; if (process.env.VERBOSE !== "0") console.warn(`warn: ${msg}`); };
const ids = new Set<string>();
for (const l of LESSONS) {
  if (ids.has(l.id)) { console.error(`duplicate lesson id ${l.id}`); errors++; }
  ids.add(l.id);
  if (!MODULES.some((m) => m.id === l.module)) { console.error(`${l.id}: unknown module ${l.module}`); errors++; }
  l.steps.forEach((s, i) => {
    const cids = new Set(s.components.map((c) => c.id));
    if (cids.size !== s.components.length) { console.error(`${l.id}#${i + 1}: duplicate component ids`); errors++; }
    const fk = s.flows.map((f) => `${f.from}>${f.to}:${f.kind}`);
    if (new Set(fk).size !== fk.length) { console.error(`${l.id}#${i + 1}: duplicate flows`); errors++; }
    for (const f of s.flows) {
      if (!cids.has(f.from) || !cids.has(f.to)) { console.error(`${l.id}#${i + 1}: flow ${f.from}→${f.to} references missing component`); errors++; }
    }
    for (const m of l.metrics) if (!(m.key in s.metrics)) { console.error(`${l.id}#${i + 1}: missing metric ${m.key}`); errors++; }
    // Layout lint (full lessons only): sprites closer than 2 tiles overlap; very long pills collide.
    if (l.status !== "full") return;
    const solids = s.components.filter((c) => c.type !== "region" && c.type !== "table" && c.type !== "index");
    for (let a = 0; a < solids.length; a++) {
      for (let b = a + 1; b < solids.length; b++) {
        const [p, q] = [solids[a].pos, solids[b].pos];
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < 2) warn(`${l.id}#${i + 1}: ${solids[a].id} and ${solids[b].id} are ${d.toFixed(1)} tiles apart`);
      }
    }
    for (const c of s.components) if (c.pill && c.pill.length > 34) warn(`${l.id}#${i + 1}: long pill on ${c.id} (${c.pill.length} chars)`);
  });
}
// Protocol Explorer lessons: packets reference real devices, steps line up, 4–6 steps.
for (const l of LESSONS) {
  const spec = l.protocol;
  if (!spec) continue;
  const devs = new Set(spec.devices.map((d) => d.id));
  if (spec.steps.length !== l.steps.length) { console.error(`${l.id}: protocol steps (${spec.steps.length}) ≠ lesson steps (${l.steps.length})`); errors++; }
  if (l.steps.length < 4 || l.steps.length > 6) warn(`${l.id}: ${l.steps.length} steps (expected 4–6)`);
  spec.steps.forEach((s, i) => {
    for (const p of s.packets) {
      for (const d of packetPath(spec, p)) if (!devs.has(d)) { console.error(`${l.id}#${i + 1}: packet "${p.info}" references unknown device ${d}`); errors++; }
      if (!(p.size > 0)) { console.error(`${l.id}#${i + 1}: packet "${p.info}" has no size`); errors++; }
    }
  });
}
// Translations: step arrays must line up with the English steps; tables must keep their shape.
for (const loc of LOCALES.filter((x) => x !== "en")) {
  let meta = 0, steps = 0, total = 0;
  for (const l of LESSONS) {
    const t = lessonTranslation(l.id, loc);
    const cov = translationCoverage(l, loc);
    meta += cov.meta ? 1 : 0; steps += cov.steps; total += cov.total;
    if (!t?.steps) continue;
    if (t.steps.length !== l.steps.length) { console.error(`${loc}/${l.id}: ${t.steps.length} translated steps, expected ${l.steps.length}`); errors++; }
    t.steps.forEach(([, , card], i) => {
      const src = l.steps[i]?.infoCard;
      if (card && !src) { console.error(`${loc}/${l.id}#${i + 1}: card translated but step has no card`); errors++; }
      if (card?.rows && src?.rows && card.rows.length !== src.rows.length) { console.error(`${loc}/${l.id}#${i + 1}: card rows ${card.rows.length} ≠ ${src.rows.length}`); errors++; }
      if (card?.bullets && src?.bullets && card.bullets.length !== src.bullets.length) { console.error(`${loc}/${l.id}#${i + 1}: card bullets ${card.bullets.length} ≠ ${src.bullets.length}`); errors++; }
      if (card?.rows && !src?.rows) { console.error(`${loc}/${l.id}#${i + 1}: card has rows but source doesn't`); errors++; }
      if (card?.bullets && !src?.bullets) { console.error(`${loc}/${l.id}#${i + 1}: card has bullets but source doesn't`); errors++; }
    });
  }
  const unknown = LESSONS.length - meta;
  console.log(`${loc}: titles ${meta}/${LESSONS.length}${unknown ? ` (${unknown} missing)` : ""}, steps ${steps}/${total} (${Math.round((steps / total) * 100)}%)`);
}

const full = LESSONS.filter((l) => l.status === "full");
console.log(`${LESSONS.length} lessons (${full.length} full, ${LESSONS.length - full.length} stubs) across ${MODULES.length} modules — ${errors} errors, ${warnings} layout warnings`);
process.exit(errors ? 1 : 0);
