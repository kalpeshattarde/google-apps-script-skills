// Where each AI coding agent loads Agent Skills (folders with a SKILL.md) from.
// Checked against each vendor's documentation on 2026-10-21 — sources and status labels in
// research/sources.md ("AI agents and skills"). Folders change; re-check before relying on one.
// Used by tools/install-skills.mjs and tests/install-skills.test.mjs.
//
// project: folders relative to a project (the agents also look in parent folders up to the repo root)
// user:    folders relative to the user's home folder (all projects)
// nested:  the agent also finds skills in sub-folders of a skill, so the master skill (the kit
//          root, which contains skills/gas-*) already gives it every skill. Observed, not documented:
//          Codex 0.162 (2026-10-21) listed each gas-* skill twice when they were installed next to
//          the master, and its docs say duplicates are not merged and long lists get shorter
//          descriptions. The installer then puts only the master in a folder that only such agents use.
export const AGENTS = {
  claude: {
    label: 'Claude Code',
    project: ['.claude/skills'],
    user: ['.claude/skills'],
    use: 'type /<skill-name>, or just ask; Claude picks a skill from its description'
  },
  codex: {
    label: 'OpenAI Codex',
    project: ['.agents/skills'],
    user: ['.agents/skills'],
    nested: true,
    use: 'type $<skill-name> or /skills, or just ask'
  },
  gemini: {
    label: 'Gemini CLI',
    project: ['.agents/skills'], // alias of .gemini/skills
    user: ['.agents/skills'],    // alias of ~/.gemini/skills
    use: 'picked from each skill\'s description; /skills list shows them, /skills reload picks up changes'
  },
  antigravity: {
    label: 'Google Antigravity',
    project: ['.agents/skills'],
    user: ['.gemini/config/skills'],
    use: 'loaded on demand from each skill\'s description'
  },
  cursor: {
    label: 'Cursor',
    project: ['.agents/skills'],
    user: ['.agents/skills'],
    use: 'type /<skill-name>, or just ask'
  },
  copilot: {
    label: 'GitHub Copilot',
    project: ['.agents/skills'],
    user: ['.agents/skills'],
    use: 'loaded from each skill\'s description (Copilot CLI and coding agent)'
  }
};

export const AGENT_IDS = Object.keys(AGENTS);

/** Agent ids from a comma list or "all"; throws on an unknown id. */
export function parseAgents(list) {
  const ids = String(list || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!ids.length) throw new Error('--agent is required: ' + AGENT_IDS.join(', ') + ' or all');
  if (ids.includes('all')) return AGENT_IDS.slice();
  const unknown = ids.filter(id => !AGENTS[id]);
  if (unknown.length) throw new Error('unknown agent ' + unknown.join(', ') + ' (use ' + AGENT_IDS.join(', ') + ' or all)');
  return [...new Set(ids)];
}
