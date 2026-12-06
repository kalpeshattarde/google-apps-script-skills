import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const TEMPLATES_DIR = path.resolve('../AKcelerateHQ-Template-Apps');
const CATALOG_PATH = path.join(ROOT, 'deployment/templates/catalog.json');
const REGISTRY_PATH = path.join(ROOT, 'deployment/templates/deployments/registry.json');
const APPS_MANIFEST_PATH = path.join(ROOT, 'deployment/manifests/apps.json');

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(APPS_MANIFEST_PATH, 'utf8'));

// Map apps to their content folder and screenshots if available
const appFolders = fs.existsSync(path.join(TEMPLATES_DIR, 'Apps'))
  ? fs.readdirSync(path.join(TEMPLATES_DIR, 'Apps')).filter(f => !f.endsWith('.md'))
  : [];

// A folder belongs to the app whose id words all appear in its name ("26 Appointment Booking" ← appointment-booking).
// The keyword is only a fallback, and never picks a folder that another app's name matches: a plain keyword match
// gave Appointment Booking (BOOKING) the Travel tracker's screenshots and Invoice Manager (BILLING) the
// Construction tracker's.
const idWordsIn = (id, folder) => id.toLowerCase().split('-').every(w => folder.toLowerCase().includes(w));
const folderByName = (id) => appFolders.find(f => idWordsIn(id, f)) || null;
const claimedFolders = new Set(Object.keys(catalog.templates).map(folderByName).filter(Boolean));

function findAppFolder(id, keyword) {
  const byName = folderByName(id);
  if (byName) return byName;
  if (!keyword) return null;
  return appFolders.find(f => f.toLowerCase().includes(keyword.toLowerCase()) && !claimedFolders.has(f)) || null;
}

const NICHE_THEMES = {
  'd2c': {
    name: 'Online Stores & D2C Brands',
    gradient: 'linear-gradient(135deg, #ec4899 0%, #a855f7 50%, #6366f1 100%)',
    accent: '#ec4899',
    lightBg: 'rgba(236, 72, 153, 0.12)',
    badgeColor: '#db2777'
  },
  'b2b': {
    name: 'Manufacturers & B2B Suppliers',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #2563eb 50%, #4f46e5 100%)',
    accent: '#0284c7',
    lightBg: 'rgba(2, 132, 199, 0.12)',
    badgeColor: '#0369a1'
  },
  'agencies': {
    name: 'Agencies & B2B Services',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #d946ef 100%)',
    accent: '#6366f1',
    lightBg: 'rgba(99, 102, 241, 0.12)',
    badgeColor: '#4f46e5'
  },
  'education': {
    name: 'Coaching & Classes',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #f97316 50%, #ef4444 100%)',
    accent: '#f59e0b',
    lightBg: 'rgba(245, 158, 11, 0.12)',
    badgeColor: '#d97706'
  },
  'wellness': {
    name: 'Clinics, Salons & Gyms',
    gradient: 'linear-gradient(135deg, #10b981 0%, #06b6d4 50%, #3b82f6 100%)',
    accent: '#10b981',
    lightBg: 'rgba(16, 185, 129, 0.12)',
    badgeColor: '#059669'
  },
  'real-estate': {
    name: 'Real Estate Agents',
    gradient: 'linear-gradient(135deg, #eab308 0%, #d97706 50%, #b45309 100%)',
    accent: '#d97706',
    lightBg: 'rgba(217, 119, 6, 0.12)',
    badgeColor: '#b45309'
  },
  'finance': {
    name: 'Freelancers & CAs',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #0284c7 50%, #1e40af 100%)',
    accent: '#0d9488',
    lightBg: 'rgba(13, 148, 136, 0.12)',
    badgeColor: '#0f766e'
  },
  'hr': {
    name: 'Recruitment & HR',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 50%, #3b82f6 100%)',
    accent: '#8b5cf6',
    lightBg: 'rgba(139, 92, 246, 0.12)',
    badgeColor: '#7c3aed'
  },
  'construction': {
    name: 'Construction & Contractors',
    gradient: 'linear-gradient(135deg, #f97316 0%, #ea580c 50%, #c2410c 100%)',
    accent: '#ea580c',
    lightBg: 'rgba(234, 88, 12, 0.12)',
    badgeColor: '#c2410c'
  },
  'hospitality': {
    name: 'Hospitality & Events',
    gradient: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 50%, #be123c 100%)',
    accent: '#f43f5e',
    lightBg: 'rgba(244, 63, 94, 0.12)',
    badgeColor: '#e11d48'
  },
  'creative': {
    name: 'Creative Studios',
    gradient: 'linear-gradient(135deg, #a855f7 0%, #ec4899 50%, #f43f5e 100%)',
    accent: '#a855f7',
    lightBg: 'rgba(168, 85, 247, 0.12)',
    badgeColor: '#9333ea'
  },
  'legal': {
    name: 'Legal Practices',
    gradient: 'linear-gradient(135deg, #1e3a8a 0%, #312e81 50%, #4338ca 100%)',
    accent: '#312e81',
    lightBg: 'rgba(49, 46, 129, 0.12)',
    badgeColor: '#312e81'
  },
  'automotive': {
    name: 'Auto Workshops',
    gradient: 'linear-gradient(135deg, #334155 0%, #1e293b 50%, #0f172a 100%)',
    accent: '#334155',
    lightBg: 'rgba(51, 65, 85, 0.12)',
    badgeColor: '#334155'
  },
  'logistics': {
    name: 'Logistics & Dispatch',
    gradient: 'linear-gradient(135deg, #ea580c 0%, #dc2626 50%, #991b1b 100%)',
    accent: '#ea580c',
    lightBg: 'rgba(234, 88, 12, 0.12)',
    badgeColor: '#dc2626'
  }
};

const templatesData = [];

for (const [id, t] of Object.entries(catalog.templates)) {
  const reg = registry.templates[id] || {};
  const app = manifest.apps[id] || {};
  const niche = catalog.niches[t.niche] || { title: t.niche, folder: t.niche };
  const folderName = findAppFolder(id, t.keyword || '');
  
  let screenshots = [];
  let reelScripts = '';
  if (folderName) {
    const sDir = path.join(TEMPLATES_DIR, 'Apps', folderName, 'screenshots');
    if (fs.existsSync(sDir)) {
      screenshots = fs.readdirSync(sDir).filter(f => f.endsWith('.png')).map(f => `Apps/${encodeURIComponent(folderName)}/screenshots/${f}`);
    }
    const rFile = path.join(TEMPLATES_DIR, 'Apps', folderName, 'REEL_SCRIPTS.md');
    if (fs.existsSync(rFile)) {
      reelScripts = fs.readFileSync(rFile, 'utf8');
    }
  }

  const copyUrl = reg.sheetId ? `https://docs.google.com/spreadsheets/d/${reg.sheetId}/copy` : '';
  const folderUrl = reg.folderId ? `https://drive.google.com/drive/folders/${reg.folderId}` : '';
  const guideUrl = reg.guideId ? `https://docs.google.com/document/d/${reg.guideId}/edit` : '';

  const cleanCategory = (niche.folder || niche.title || t.niche).replace(/^\d+\s+/, '');
  const theme = NICHE_THEMES[t.niche] || {
    name: cleanCategory,
    gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    accent: '#4f46e5',
    lightBg: 'rgba(79, 70, 229, 0.12)',
    badgeColor: '#4f46e5'
  };

  templatesData.push({
    id,
    title: t.title || app.name || id,
    keyword: t.keyword || '',
    nicheKey: t.niche,
    categoryTitle: cleanCategory,
    theme,
    summary: t.summary || '',
    features: t.features || [],
    version: app.version || reg.version || '0.1.0',
    status: reg.channel || 'preview',
    copyUrl,
    folderUrl,
    guideUrl,
    folderName,
    screenshots,
    reelScripts
  });
}

// Sort by category order then title
templatesData.sort((a, b) => a.categoryTitle.localeCompare(b.categoryTitle) || a.title.localeCompare(b.title));

const jsonPayload = JSON.stringify(templatesData);
const nichesPayload = JSON.stringify(catalog.niches);

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AKcelerateHQ — Business Operating Systems Portfolio</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;850&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --font: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --mono: "JetBrains Mono", monospace;
      
      --bg: #f8fafc;
      --bg-card: #ffffff;
      --panel: #ffffff;
      --panel-elevated: #ffffff;
      --ink: #0f172a;
      --ink-secondary: #334155;
      --muted: #64748b;
      --line: #e2e8f0;
      --line-subtle: #f1f5f9;
      --line-highlight: #cbd5e1;
      
      --brand-1: #4f46e5;
      --brand-2: #7c3aed;
      --brand-glow: rgba(99, 102, 241, 0.25);
      --brand-grad: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #a855f7 100%);
      
      --good: #059669;
      --good-glow: rgba(5, 150, 105, 0.2);
      --good-bg: rgba(5, 150, 105, 0.08);
      
      --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
      --shadow-md: 0 4px 16px -2px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04);
      --shadow-lg: 0 12px 32px -4px rgba(15, 23, 42, 0.12), 0 4px 12px -2px rgba(15, 23, 42, 0.06);
      --shadow-glow: 0 0 40px -10px var(--brand-glow);
      
      --radius: 16px;
      --radius-sm: 8px;
      --radius-full: 9999px;
    }
    
    :root[data-theme="dark"] {
      --bg: #090d16;
      --bg-card: #0f172a;
      --panel: #0f172a;
      --panel-elevated: #162035;
      --ink: #f8fafc;
      --ink-secondary: #cbd5e1;
      --muted: #94a3b8;
      --line: #1e293b;
      --line-subtle: #172236;
      --line-highlight: #334155;
      --brand-glow: rgba(129, 140, 248, 0.35);
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
      --shadow-md: 0 4px 20px -2px rgba(0, 0, 0, 0.4), 0 2px 8px -1px rgba(0, 0, 0, 0.3);
      --shadow-lg: 0 16px 40px -4px rgba(0, 0, 0, 0.6), 0 6px 16px -2px rgba(0, 0, 0, 0.4);
      --good-bg: rgba(5, 150, 105, 0.15);
    }
    
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font);
      line-height: 1.5;
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
      transition: background-color .2s ease, color .2s ease;
    }
    
    /* Hero Banner with Multi-stop Aurora Gradients */
    header.hero {
      position: relative;
      background: linear-gradient(135deg, #090d16 0%, #111827 40%, #1e1b4b 75%, #31104b 100%);
      color: #ffffff;
      padding: 68px 24px 56px;
      text-align: center;
      overflow: hidden;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .hero-glow-1 {
      position: absolute;
      top: -120px;
      left: 15%;
      width: 480px;
      height: 480px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(99, 102, 241, 0.35) 0%, rgba(99, 102, 241, 0) 70%);
      filter: blur(60px);
      pointer-events: none;
    }
    .hero-glow-2 {
      position: absolute;
      bottom: -100px;
      right: 15%;
      width: 520px;
      height: 520px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(236, 72, 153, 0.3) 0%, rgba(168, 85, 247, 0) 70%);
      filter: blur(70px);
      pointer-events: none;
    }
    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 900px;
      margin: 0 auto;
    }
    .brand-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 18px;
      background: rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.5px;
      margin-bottom: 24px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
    }
    .brand-pill span.pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.3); }
    }
    .hero h1 {
      font-size: clamp(32px, 5vw, 54px);
      font-weight: 850;
      letter-spacing: -0.03em;
      line-height: 1.1;
      margin-bottom: 18px;
      background: linear-gradient(180deg, #ffffff 40%, rgba(255, 255, 255, 0.75) 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero h1 span.gradient-text {
      background: linear-gradient(135deg, #a78bfa 0%, #ec4899 50%, #38bdf8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero p {
      font-size: clamp(16px, 2vw, 19px);
      color: rgba(255, 255, 255, 0.82);
      line-height: 1.6;
      max-width: 740px;
      margin: 0 auto 36px;
    }
    .stats-row {
      display: flex;
      justify-content: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .stat-badge {
      background: rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 14px;
      padding: 12px 24px;
      text-align: center;
      min-width: 140px;
      transition: transform .2s ease, border-color .2s ease;
    }
    .stat-badge:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.3);
    }
    .stat-badge b {
      display: block;
      font-size: 24px;
      font-weight: 850;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .stat-badge span {
      font-size: 12px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.65);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Controls Bar */
    .controls-bar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: var(--panel);
      border-bottom: 1px solid var(--line);
      padding: 14px 24px;
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      box-shadow: var(--shadow-sm);
      backdrop-filter: blur(16px);
    }
    .search-box {
      flex: 1;
      min-width: 260px;
      position: relative;
    }
    .search-box input {
      width: 100%;
      padding: 11px 16px 11px 42px;
      border: 1px solid var(--line);
      border-radius: 12px;
      font-size: 14px;
      font-family: inherit;
      background: var(--bg);
      color: var(--ink);
      outline: none;
      transition: all .18s ease;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.03);
    }
    .search-box input:focus {
      border-color: var(--brand-1);
      box-shadow: 0 0 0 3px var(--brand-glow);
    }
    .search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--muted);
      font-size: 16px;
    }
    .filter-chips {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 4px 0;
      max-width: 100%;
      scrollbar-width: thin;
    }
    .chip {
      padding: 8px 16px;
      border: 1px solid var(--line);
      border-radius: var(--radius-full);
      background: var(--bg);
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: all .18s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .chip:hover {
      border-color: var(--brand-1);
      color: var(--brand-1);
      transform: translateY(-1px);
    }
    .chip.active {
      background: var(--brand-grad);
      color: #ffffff;
      border-color: transparent;
      box-shadow: 0 4px 12px var(--brand-glow);
    }
    .theme-toggle-btn {
      padding: 9px 16px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: var(--bg);
      color: var(--ink);
      cursor: pointer;
      font-size: 13px;
      font-weight: 700;
      font-family: inherit;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all .18s ease;
    }
    .theme-toggle-btn:hover {
      background: var(--line-subtle);
      border-color: var(--line-highlight);
    }

    /* Main Grid */
    main {
      max-width: 1440px;
      margin: 0 auto;
      padding: 36px 24px 80px;
    }
    .count-status {
      font-size: 14px;
      color: var(--muted);
      margin-bottom: 28px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(410px, 1fr));
      gap: 28px;
    }
    @media (max-width: 480px) {
      .grid { grid-template-columns: 1fr; }
    }

    /* Aurora Card Design */
    .card {
      background: var(--bg-card);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: var(--shadow-md);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      position: relative;
      transition: transform .22s cubic-bezier(.2, .8, .2, 1), box-shadow .22s ease, border-color .22s ease;
    }
    .card:hover {
      transform: translateY(-6px);
      box-shadow: var(--shadow-lg), 0 0 24px -6px var(--card-accent-glow, rgba(99, 102, 241, 0.25));
      border-color: var(--card-accent, var(--brand-1));
    }
    
    /* Top Category Gradient Strip */
    .card-gradient-top {
      height: 6px;
      width: 100%;
      background: var(--card-gradient, var(--brand-grad));
    }
    
    /* Browser Mockup Screenshot Header */
    .card-preview {
      position: relative;
      background: #0f172a;
      border-bottom: 1px solid var(--line);
      overflow: hidden;
      aspect-ratio: 16 / 10;
      cursor: pointer;
    }
    .browser-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      background: rgba(15, 23, 42, 0.95);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      z-index: 2;
      position: relative;
    }
    .browser-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    .browser-dot.red { background: #ef4444; }
    .browser-dot.yellow { background: #f59e0b; }
    .browser-dot.green { background: #10b981; }
    .browser-url {
      margin-left: 8px;
      flex: 1;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 6px;
      padding: 3px 10px;
      font-size: 11px;
      font-family: var(--mono);
      color: rgba(255, 255, 255, 0.65);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .browser-views-badge {
      background: rgba(255, 255, 255, 0.15);
      border-radius: 6px;
      padding: 2px 7px;
      font-size: 10.5px;
      font-weight: 700;
      color: #ffffff;
    }
    .preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top left;
      display: block;
      transition: transform .35s ease;
    }
    .card-preview:hover .preview-img {
      transform: scale(1.04);
    }
    .preview-overlay {
      position: absolute;
      inset: 0;
      top: 32px;
      background: linear-gradient(180deg, rgba(15, 23, 42, 0) 30%, rgba(15, 23, 42, 0.75) 100%);
      opacity: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: opacity .22s ease;
      z-index: 3;
    }
    .card-preview:hover .preview-overlay {
      opacity: 1;
    }
    .preview-btn-overlay {
      padding: 10px 18px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.95);
      color: #0f172a;
      font-size: 13px;
      font-weight: 750;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transform: translateY(8px);
      transition: transform .22s ease;
    }
    .card-preview:hover .preview-btn-overlay {
      transform: translateY(0);
    }
    
    /* Fallback Banner when screenshot is loading */
    .preview-fallback {
      width: 100%;
      height: 100%;
      background: var(--card-gradient, var(--brand-grad));
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: white;
      padding: 24px;
      text-align: center;
      position: relative;
    }
    .preview-fallback span.icon {
      font-size: 38px;
      margin-bottom: 8px;
      filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.3));
    }
    .preview-fallback h3 {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.01em;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    }

    /* Card Details */
    .card-body {
      padding: 22px 24px 16px;
      border-bottom: 1px solid var(--line-subtle);
    }
    .card-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      gap: 8px;
    }
    .cat-badge {
      font-size: 11px;
      font-weight: 750;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: var(--card-accent, var(--brand-1));
      background: var(--card-light-bg, rgba(99, 102, 241, 0.12));
      padding: 5px 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--card-accent, var(--brand-1)) 20%, transparent);
    }
    .kw-badge {
      font-size: 11px;
      font-weight: 800;
      font-family: var(--mono);
      letter-spacing: 0.5px;
      color: var(--good);
      background: var(--good-bg);
      border: 1px solid color-mix(in srgb, var(--good) 35%, transparent);
      padding: 4px 10px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .kw-badge::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--good);
      display: inline-block;
    }
    .card-title {
      font-size: 20px;
      font-weight: 800;
      color: var(--ink);
      margin-bottom: 10px;
      line-height: 1.3;
      letter-spacing: -0.02em;
    }
    .card-desc {
      font-size: 14px;
      color: var(--muted);
      line-height: 1.55;
    }

    .card-features {
      padding: 16px 24px;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .feature-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13.5px;
      color: var(--ink-secondary);
      line-height: 1.45;
    }
    .chk-icon {
      width: 18px;
      height: 18px;
      flex: 0 0 18px;
      border-radius: 50%;
      background: var(--good-bg);
      border: 1px solid color-mix(in srgb, var(--good) 40%, transparent);
      color: var(--good);
      display: inline-grid;
      place-items: center;
      font-size: 11px;
      font-weight: 850;
      margin-top: 1px;
    }

    /* Card Footer & Actions */
    .card-foot {
      padding: 18px 24px;
      background: var(--line-subtle);
      border-top: 1px solid var(--line);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .btn-row {
      display: flex;
      gap: 10px;
    }
    .btn {
      flex: 1;
      padding: 11px 16px;
      border-radius: 12px;
      font-size: 13.5px;
      font-weight: 700;
      font-family: inherit;
      text-align: center;
      text-decoration: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: 1px solid transparent;
      transition: all .18s cubic-bezier(.2, .8, .2, 1);
    }
    .btn-primary {
      background: var(--brand-grad);
      color: #ffffff;
      box-shadow: 0 4px 14px -3px var(--brand-glow);
    }
    .btn-primary:hover {
      box-shadow: 0 6px 20px -2px var(--brand-glow);
      transform: translateY(-1px);
      filter: brightness(1.06);
    }
    .btn-secondary {
      background: var(--panel);
      color: var(--ink);
      border-color: var(--line);
      box-shadow: var(--shadow-sm);
    }
    .btn-secondary:hover {
      border-color: var(--line-highlight);
      background: var(--panel-elevated);
      transform: translateY(-1px);
    }
    .btn-subtle {
      background: transparent;
      color: var(--brand-1);
      padding: 6px 10px;
      font-size: 12.5px;
      font-weight: 700;
      font-family: inherit;
      border: 0;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      border-radius: 6px;
      transition: background-color .15s ease;
    }
    .btn-subtle:hover {
      background: rgba(99, 102, 241, 0.08);
    }

    /* Modal Lightbox */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(8, 12, 24, 0.85);
      backdrop-filter: blur(10px);
      z-index: 100;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .modal-backdrop.open { display: flex; }
    .modal-box {
      background: var(--panel);
      color: var(--ink);
      border-radius: 20px;
      max-width: 1040px;
      width: 100%;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: var(--shadow-lg), 0 25px 60px -15px rgba(0, 0, 0, 0.5);
      border: 1px solid var(--line);
      position: relative;
      animation: modalIn .2s ease-out;
    }
    @keyframes modalIn {
      from { opacity: 0; transform: scale(0.96) translateY(12px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .modal-head {
      padding: 18px 24px;
      border-bottom: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--line-subtle);
    }
    .modal-head h2 {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .modal-close {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 50%;
      width: 34px;
      height: 34px;
      font-size: 18px;
      cursor: pointer;
      display: grid;
      place-items: center;
      color: var(--muted);
      transition: all .15s ease;
    }
    .modal-close:hover {
      color: var(--ink);
      border-color: var(--line-highlight);
    }
    .modal-body {
      padding: 24px;
      overflow-y: auto;
      flex: 1;
    }
    .gallery-viewer {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .gallery-main-img-box {
      width: 100%;
      max-height: 520px;
      background: #0f172a;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid var(--line);
      position: relative;
    }
    .gallery-main-img {
      max-width: 100%;
      max-height: 520px;
      object-fit: contain;
    }
    .gallery-nav-btn {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      background: rgba(15, 23, 42, 0.75);
      backdrop-filter: blur(8px);
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.2);
      width: 42px;
      height: 42px;
      border-radius: 50%;
      cursor: pointer;
      font-size: 18px;
      display: grid;
      place-items: center;
      transition: all .15s ease;
    }
    .gallery-nav-btn:hover {
      background: rgba(15, 23, 42, 0.95);
      transform: translateY(-50%) scale(1.08);
    }
    .gallery-nav-btn.prev { left: 16px; }
    .gallery-nav-btn.next { right: 16px; }
    .gallery-thumbs {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding: 6px 2px;
    }
    .thumb-item {
      width: 100px;
      height: 62px;
      flex: 0 0 100px;
      border-radius: 8px;
      overflow: hidden;
      border: 2px solid var(--line);
      cursor: pointer;
      opacity: 0.65;
      transition: all .15s ease;
    }
    .thumb-item:hover { opacity: 0.9; }
    .thumb-item.active {
      border-color: var(--brand-1);
      opacity: 1;
      transform: scale(1.04);
      box-shadow: 0 0 12px var(--brand-glow);
    }
    .thumb-item img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .modal-body pre {
      background: var(--bg);
      border: 1px solid var(--line);
      padding: 20px;
      border-radius: 12px;
      white-space: pre-wrap;
      font-size: 13.5px;
      line-height: 1.6;
      font-family: inherit;
    }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 28px;
      right: 28px;
      background: #0f172a;
      color: #ffffff;
      padding: 14px 24px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 650;
      box-shadow: var(--shadow-lg), 0 0 30px rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.12);
      transform: translateY(100px);
      opacity: 0;
      transition: all .25s cubic-bezier(.2, .8, .2, 1);
      z-index: 200;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .toast.show {
      transform: translateY(0);
      opacity: 1;
    }
  </style>
</head>
<body>
  <header class="hero">
    <div class="hero-glow-1"></div>
    <div class="hero-glow-2"></div>
    <div class="hero-content">
      <div class="brand-pill">
        <span class="pulse"></span>
        <span>AKcelerateHQ Cloud Suite</span>
      </div>
      <h1>The Complete <span class="gradient-text">Google Sheets Business OS</span></h1>
      <p>Production-grade, copyable business operating systems built natively on Google Sheets & Google Apps Script. 100% private to your Google Drive with zero monthly per-user software fees.</p>
      <div class="stats-row" id="stats-row"></div>
    </div>
  </header>

  <div class="controls-bar">
    <div class="search-box">
      <span class="search-icon">🔍</span>
      <input type="text" id="search-input" placeholder="Search by app, keyword (e.g. ORDERS), feature or sector... (Press '/' to focus)" aria-label="Search templates">
    </div>
    <div class="filter-chips" id="filter-chips">
      <button type="button" class="chip active" data-filter="all">All Apps</button>
    </div>
    <button type="button" class="theme-toggle-btn" id="theme-btn" aria-label="Toggle theme">◐ Toggle Theme</button>
  </div>

  <main>
    <div class="count-status">
      <span id="count-status-text">Showing templates</span>
      <span style="font-size: 12.5px; color: var(--muted);">Click any card preview to inspect full-size screenshots</span>
    </div>
    <div class="grid" id="templates-grid"></div>
  </main>

  <div class="modal-backdrop" id="modal-backdrop">
    <div class="modal-box">
      <div class="modal-head">
        <h2 id="modal-title"></h2>
        <button type="button" class="modal-close" id="modal-close">&times;</button>
      </div>
      <div class="modal-body" id="modal-content"></div>
    </div>
  </div>

  <div class="toast" id="toast">
    <span>📋</span>
    <span id="toast-text">Copied to clipboard!</span>
  </div>

  <script>
    const TEMPLATES = ${jsonPayload};
    const NICHES = ${nichesPayload};

    let activeFilter = 'all';
    let searchQuery = '';

    // Hero Stats setup
    const uniqueNiches = new Set(TEMPLATES.map(t => t.categoryTitle)).size;
    const statsRow = document.getElementById('stats-row');
    statsRow.innerHTML = \`
      <div class="stat-badge">
        <b>\${TEMPLATES.length}</b>
        <span>Portfolio Apps</span>
      </div>
      <div class="stat-badge">
        <b>\${uniqueNiches}</b>
        <span>Industry Verticals</span>
      </div>
      <div class="stat-badge">
        <b>100%</b>
        <span>Private Drive</span>
      </div>
      <div class="stat-badge">
        <b>₹0 / $0</b>
        <span>Monthly Per-User Cost</span>
      </div>
    \`;

    // Render filter chips
    const chipContainer = document.getElementById('filter-chips');
    const nicheCounts = {};
    TEMPLATES.forEach(t => {
      nicheCounts[t.nicheKey] = (nicheCounts[t.nicheKey] || 0) + 1;
    });

    document.querySelector('.chip[data-filter="all"]').textContent = 'All Apps (' + TEMPLATES.length + ')';

    Object.keys(NICHES).forEach(key => {
      if (!nicheCounts[key]) return;
      const niche = NICHES[key];
      const title = (niche.folder || niche.title || key).replace(/^\\d+\\s+/, '');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('data-filter', key);
      btn.textContent = title + ' (' + nicheCounts[key] + ')';
      btn.onclick = () => {
        document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = key;
        render();
      };
      chipContainer.appendChild(btn);
    });

    document.querySelector('.chip[data-filter="all"]').onclick = function() {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      this.classList.add('active');
      activeFilter = 'all';
      render();
    };

    const searchInput = document.getElementById('search-input');
    searchInput.oninput = function(e) {
      searchQuery = e.target.value.toLowerCase().trim();
      render();
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
    });

    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toast-text').textContent = msg;
      t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 2600);
    }

    function openModal(title, contentHtml) {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-content').innerHTML = contentHtml;
      document.getElementById('modal-backdrop').classList.add('open');
    }

    document.getElementById('modal-close').onclick = () => {
      document.getElementById('modal-backdrop').classList.remove('open');
    };
    document.getElementById('modal-backdrop').onclick = (e) => {
      if (e.target === document.getElementById('modal-backdrop')) {
        document.getElementById('modal-backdrop').classList.remove('open');
      }
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.getElementById('modal-backdrop').classList.remove('open');
      }
    });

    function openGalleryModal(template) {
      const shots = template.screenshots || [];
      if (!shots.length) {
        openModal(template.title, '<p style="color: var(--muted); text-align: center; padding: 40px;">No preview images captured yet. Click "Make a Copy" to explore the live template directly.</p>');
        return;
      }
      let currentIdx = 0;
      function renderGalleryHtml() {
        const currentShot = shots[currentIdx];
        const isMobile = currentShot.includes('mobile');
        return \`
          <div class="gallery-viewer">
            <div class="gallery-main-img-box">
              <img src="\${currentShot}" class="gallery-main-img" alt="\${template.title} view \${currentIdx + 1}">
              \${shots.length > 1 ? \`
                <button type="button" class="gallery-nav-btn prev" id="gal-prev">&#8592;</button>
                <button type="button" class="gallery-nav-btn next" id="gal-next">&#8594;</button>
              \` : ''}
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: var(--muted);">
              <span>View \${currentIdx + 1} of \${shots.length} (\${isMobile ? 'Mobile' : 'Desktop'})</span>
              <a href="\${template.copyUrl}" target="_blank" rel="noopener" class="btn btn-primary" style="padding: 6px 14px; font-size: 12.5px;">📋 Make a Copy</a>
            </div>
            <div class="gallery-thumbs">
              \${shots.map((s, idx) => \`
                <div class="thumb-item \${idx === currentIdx ? 'active' : ''}" data-idx="\${idx}">
                  <img src="\${s}" alt="Thumb \${idx + 1}">
                </div>
              \`).join('')}
            </div>
          </div>
        \`;
      }

      openModal('📸 ' + template.title + ' — Interface Preview', renderGalleryHtml());

      function wireGalleryEvents() {
        const prev = document.getElementById('gal-prev');
        const next = document.getElementById('gal-next');
        if (prev) prev.onclick = () => {
          currentIdx = (currentIdx - 1 + shots.length) % shots.length;
          document.getElementById('modal-content').innerHTML = renderGalleryHtml();
          wireGalleryEvents();
        };
        if (next) next.onclick = () => {
          currentIdx = (currentIdx + 1) % shots.length;
          document.getElementById('modal-content').innerHTML = renderGalleryHtml();
          wireGalleryEvents();
        };
        document.querySelectorAll('.thumb-item').forEach(el => {
          el.onclick = () => {
            currentIdx = parseInt(el.getAttribute('data-idx'), 10);
            document.getElementById('modal-content').innerHTML = renderGalleryHtml();
            wireGalleryEvents();
          };
        });
      }
      wireGalleryEvents();
    }

    function render() {
      const grid = document.getElementById('templates-grid');
      grid.innerHTML = '';

      const filtered = TEMPLATES.filter(t => {
        const matchesFilter = activeFilter === 'all' || t.nicheKey === activeFilter;
        if (!matchesFilter) return false;
        if (!searchQuery) return true;
        return (
          t.title.toLowerCase().includes(searchQuery) ||
          t.keyword.toLowerCase().includes(searchQuery) ||
          t.categoryTitle.toLowerCase().includes(searchQuery) ||
          t.summary.toLowerCase().includes(searchQuery) ||
          t.features.some(f => f.toLowerCase().includes(searchQuery))
        );
      });

      document.getElementById('count-status-text').textContent = \`Showing \${filtered.length} of \${TEMPLATES.length} business systems\`;

      filtered.forEach(t => {
        const theme = t.theme || {};
        const card = document.createElement('div');
        card.className = 'card';
        card.style.setProperty('--card-gradient', theme.gradient || 'var(--brand-grad)');
        card.style.setProperty('--card-accent', theme.accent || 'var(--brand-1)');
        card.style.setProperty('--card-accent-glow', theme.lightBg || 'rgba(99, 102, 241, 0.25)');
        card.style.setProperty('--card-light-bg', theme.lightBg || 'rgba(99, 102, 241, 0.12)');

        // 1. Gradient Top Strip
        const gradTop = document.createElement('div');
        gradTop.className = 'card-gradient-top';
        card.appendChild(gradTop);

        // 2. Browser Mock Preview Header
        const previewBox = document.createElement('div');
        previewBox.className = 'card-preview';
        
        const hasScreenshots = t.screenshots && t.screenshots.length > 0;
        const mainScreenshot = hasScreenshots ? t.screenshots[0] : null;

        if (mainScreenshot) {
          previewBox.innerHTML = \`
            <div class="browser-bar">
              <span class="browser-dot red"></span>
              <span class="browser-dot yellow"></span>
              <span class="browser-dot green"></span>
              <span class="browser-url">workspace.google.com/\${t.id}</span>
              <span class="browser-views-badge">\${t.screenshots.length} views</span>
            </div>
            <img src="\${mainScreenshot}" class="preview-img" alt="\${t.title} screenshot" loading="lazy">
            <div class="preview-overlay">
              <span class="preview-btn-overlay">🔍 Preview UI (\${t.screenshots.length} views)</span>
            </div>
          \`;
          previewBox.onclick = () => openGalleryModal(t);
        } else {
          previewBox.innerHTML = \`
            <div class="preview-fallback">
              <span class="icon">⚡</span>
              <h3>\${t.title}</h3>
              <p style="font-size: 12px; opacity: 0.85; margin-top: 4px;">\${t.categoryTitle}</p>
            </div>
          \`;
        }
        card.appendChild(previewBox);

        // 3. Body
        const body = document.createElement('div');
        body.className = 'card-body';
        body.innerHTML = \`
          <div class="card-meta">
            <span class="cat-badge">\${t.categoryTitle}</span>
            <span class="kw-badge">DM "\${t.keyword}"</span>
          </div>
          <h2 class="card-title">\${t.title}</h2>
          <p class="card-desc">\${t.summary}</p>
        \`;
        card.appendChild(body);

        // 4. Feature Checklist
        const featList = document.createElement('div');
        featList.className = 'card-features';
        t.features.slice(0, 4).forEach(f => {
          const item = document.createElement('div');
          item.className = 'feature-item';
          item.innerHTML = \`<span class="chk-icon">✓</span><span>\${f}</span>\`;
          featList.appendChild(item);
        });
        card.appendChild(featList);

        // 5. Footer & CTAs
        const foot = document.createElement('div');
        foot.className = 'card-foot';
        
        const btnRow = document.createElement('div');
        btnRow.className = 'btn-row';

        const copyBtn = document.createElement('a');
        copyBtn.className = 'btn btn-primary';
        copyBtn.href = t.copyUrl;
        copyBtn.target = '_blank';
        copyBtn.rel = 'noopener';
        copyBtn.innerHTML = '📋 Make a Copy';
        btnRow.appendChild(copyBtn);

        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn btn-secondary';
        shareBtn.innerHTML = '🔗 Copy Link';
        shareBtn.onclick = () => {
          navigator.clipboard.writeText(t.copyUrl);
          showToast(\`Copied link for \${t.title}!\`);
        };
        btnRow.appendChild(shareBtn);

        foot.appendChild(btnRow);

        const subRow = document.createElement('div');
        subRow.style.display = 'flex';
        subRow.style.justifyContent = 'space-between';
        subRow.style.alignItems = 'center';

        const leftLinks = document.createElement('div');
        leftLinks.style.display = 'flex';
        leftLinks.style.gap = '8px';

        const guideLink = document.createElement('a');
        guideLink.className = 'btn-subtle';
        guideLink.href = t.guideUrl;
        guideLink.target = '_blank';
        guideLink.rel = 'noopener';
        guideLink.textContent = '📖 Guide';
        leftLinks.appendChild(guideLink);

        if (hasScreenshots) {
          const galleryBtn = document.createElement('button');
          galleryBtn.type = 'button';
          galleryBtn.className = 'btn-subtle';
          galleryBtn.textContent = '📸 Gallery';
          galleryBtn.onclick = () => openGalleryModal(t);
          leftLinks.appendChild(galleryBtn);
        }

        subRow.appendChild(leftLinks);

        if (t.reelScripts) {
          const reelBtn = document.createElement('button');
          reelBtn.type = 'button';
          reelBtn.className = 'btn-subtle';
          reelBtn.textContent = '🎬 Reels & Promos';
          reelBtn.onclick = () => {
            openModal(\`🎬 Promotional Reel Scripts — \${t.title}\`, \`<pre>\${t.reelScripts.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>\`);
          };
          subRow.appendChild(reelBtn);
        }

        foot.appendChild(subRow);
        card.appendChild(foot);

        grid.appendChild(card);
      });
    }

    // Theme toggle
    document.getElementById('theme-btn').onclick = () => {
      const root = document.documentElement;
      const isDark = root.getAttribute('data-theme') === 'dark';
      root.setAttribute('data-theme', isDark ? 'light' : 'dark');
      document.getElementById('theme-btn').textContent = isDark ? '◐ Toggle Theme' : '◑ Dark Theme';
    };

    render();
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(TEMPLATES_DIR, 'index.html'), html, 'utf8');
console.log('Successfully generated interactive showcase at:', path.join(TEMPLATES_DIR, 'index.html'));
