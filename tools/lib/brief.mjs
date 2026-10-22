// The project prompt (previews/brief.js) in Node: runs the browser wizard's own planner.js and
// brief.js in a VM over the same planner data, so `create-app --brief` writes exactly the Markdown
// the wizard shows. tests/brief.test.mjs checks both.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './kit-graph.mjs';
import { plannerData } from './planner-data.mjs';

let cache;
function load() {
  if (cache) return cache;
  const ctx = vm.createContext({});
  for (const f of ['previews/planner.js', 'previews/brief.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  cache = { KP: ctx.KitPlanner, KB: ctx.KitBrief, D: plannerData() };
  return cache;
}

/** The KitBrief API (agents, extras, skillOrder …) and the planner data it runs on. */
export function briefKit() { return load(); }

/**
 * The project prompt for the wizard's fields (see markdown() in previews/brief.js).
 * @param {object} form  blueprint, name, company, color, logo, locale, currency, timeZone, supportEmail,
 *                       auth, access, executeAs, pages, home, standalone, out, agent, extras, detail,
 *                       goal, users, data, rules, automations, integrations, done
 * @param {{ date?: string }} [opts]
 */
export function projectBrief(form, opts) {
  const { KP, KB, D } = load();
  const plan = KP.plan(D, form);
  return KB.markdown(D, plan, form, opts || {});
}
