import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const avatarPath = path.join(__dirname, 'avatar.jpg');
const cardsDir = path.join(__dirname, 'cards');

const THEMES = {
  light: {
    card: '#F4F8FF',
    border: '#DBEAFE',
    text: '#0F172A',
    muted: '#475569',
    squares: ['#DBEAFE', '#93C5FD', '#3B82F6', '#1D4ED8', '#1E3A8A'],
    portrait: ['#DBEAFE', '#BFDBFE', '#93C5FD', '#60A5FA', '#3B82F6', '#1D4ED8', '#1E3A8A'],
    tileBg: '#EFF6FF',
  },
  dark: {
    card: '#090D16',
    border: '#1E293B',
    text: '#EFF6FF',
    muted: '#94A3B8',
    squares: ['#172554', '#1E40AF', '#2563EB', '#60A5FA', '#DBEAFE'],
    portrait: ['#0F172A', '#172554', '#1E3A8A', '#1D4ED8', '#3B82F6', '#93C5FD', '#DBEAFE'],
    tileBg: '#0F172A',
  },
};

// 5x7 pixel font for header name (uppercase A-Z, 0-9, space, -, _)
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shortHash(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 7);
}

function getIconPath(slug) {
  if (!slug) return null;
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).replace(/[^a-zA-Z0-9]/g, '');
  const icon = simpleIcons[key];
  if (icon && icon.path) return icon.path;
  // Fallback simple square-grid icon path (24x24 viewBox)
  return 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 3.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0z';
}

async function findJetBrainsFontBuffer() {
  const candidates = [
    path.join(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2'),
    path.join(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-700-normal.woff2'),
  ];
  for (const p of candidates) {
    try {
      return await fs.readFile(p);
    } catch {
      // try next
    }
  }
  return null;
}

async function embedFontCss(fontBuf, textUsed) {
  if (!fontBuf) {
    return `@font-face { font-family: 'JetBrains Mono'; src: local('JetBrains Mono'), local('Consolas'), local('monospace'); }`;
  }
  const uniqueChars = [...new Set((textUsed + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-_()/>+').split(''))].join('');
  const subset = await subsetFont(fontBuf, uniqueChars, { targetFormat: 'woff2' });
  const b64 = Buffer.from(subset).toString('base64');
  return `@font-face {
  font-family: 'JetBrains Mono';
  src: url('data:font/woff2;base64,${b64}') format('woff2');
  font-weight: 100 900;
  font-style: normal;
}`;
}

function wrapSvg({ width, height, theme, fontCss, extraCss = '', body, title }) {
  const t = THEMES[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', monospace; }
    .card-bg { fill: ${t.card}; stroke: ${t.border}; stroke-width: 1.5; }
    .txt { fill: ${t.text}; }
    .muted { fill: ${t.muted}; }
    @keyframes popIn {
      0%, 100% { opacity: 1; transform: scale(1); }
      4% { opacity: 0; transform: scale(0.4); }
      14% { opacity: 1; transform: scale(1); }
      88% { opacity: 1; transform: scale(1); }
      94% { opacity: 0.15; transform: scale(0.7); }
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" />
  ${body}
</svg>`;
}

async function buildAvatarGrid() {
  const size = 40;
  try {
    await fs.access(avatarPath);
    const meta = await sharp(avatarPath).metadata();
    const minDim = Math.min(meta.width || 400, meta.height || 400);
    // Tighter crop from hair to chin (~82% of shortest dimension, slightly upper-centered)
    const cropSize = Math.round(minDim * 0.82);
    const left = Math.max(0, Math.round(((meta.width || minDim) - cropSize) * 0.55));
    const top = Math.max(0, Math.round(((meta.height || minDim) - cropSize) * 0.35));
    const { data } = await sharp(avatarPath)
      .extract({ left, top, width: cropSize, height: cropSize })
      .resize(size, size, { fit: 'cover' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Detect whether background is dark or light by sampling right-side & bottom-left corners
    const cornerAvg = (
      data[size - 1] +
      data[size - 2] +
      data[(size - 1) * size] +
      data[(size - 1) * size + (size - 1)]
    ) / 4;
    const isDarkBg = cornerAvg < 90;

    const grid = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) {
        const lum = data[y * size + x]; // 0 (dark) .. 255 (bright)
        if (isDarkBg) {
          // Dark studio background (< 38) -> empty square (0)
          if (lum < 38) {
            row.push(0);
          } else {
            // Map 38..245 -> 1..6 (6 = brightest face highlight)
            const level = Math.min(6, Math.max(1, Math.ceil(((lum - 38) / 207) * 6)));
            row.push(level);
          }
        } else {
          if (lum > 228) {
            row.push(0);
          } else {
            const level = Math.min(6, Math.max(1, Math.ceil(((228 - lum) / 228) * 6)));
            row.push(level);
          }
        }
      }
      grid.push(row);
    }
    return { grid, isDarkBg };
  } catch {
    // Deterministic geometric portrait silhouette fallback when avatar.jpg is not present yet
    const grid = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) {
        const dx = (x - 19.5) / 11;
        const dy = (y - 14.5) / 13;
        const headDist = dx * dx + dy * dy;
        const sdx = (x - 19.5) / 17;
        const sdy = (y - 38) / 13;
        const shoulderDist = sdx * sdx + sdy * sdy;
        if (headDist <= 1.0) {
          const shade = Math.min(6, Math.max(2, Math.round(6 - headDist * 3.5)));
          row.push(shade);
        } else if (shoulderDist <= 1.0 && y > 26) {
          row.push(4);
        } else {
          row.push(0);
        }
      }
      grid.push(row);
    }
    return { grid, isDarkBg: false };
  }
}

function buildSampleData(username) {
  const weeks = [];
  const today = new Date('2026-12-15T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  let total = 0;
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (cur > today) continue;
      // Deterministic pseudo-random pattern with a clear 21-day streak
      const dayIdx = w * 7 + d;
      const inStreak = w >= 38 && w <= 40;
      const seed = (w * 31 + d * 17 + 7) % 11;
      const count = inStreak ? (seed % 5) + 3 : seed < 4 ? 0 : (seed % 6) + 1;
      total += count;
      const level =
        count === 0 ? 'NONE'
        : count <= 2 ? 'FIRST_QUARTILE'
        : count <= 4 ? 'SECOND_QUARTILE'
        : count <= 6 ? 'THIRD_QUARTILE'
        : 'FOURTH_QUARTILE';
      days.push({
        date: cur.toISOString().slice(0, 10),
        contributionCount: count,
        contributionLevel: level,
      });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 486,
      prs: 34,
      issues: 19,
      stars: 42,
      repos: 28,
      followers: 15,
    },
    calendar: {
      totalContributions: total,
      weeks,
    },
    languages: [
      { name: 'Java', color: '#ED8B00', size: 42000 },
      { name: 'JavaScript', color: '#F1E05A', size: 25000 },
      { name: 'TypeScript', color: '#3178C6', size: 18000 },
      { name: 'HTML/CSS', color: '#E34C26', size: 10000 },
      { name: 'Python', color: '#3572A5', size: 5000 },
    ],
  };
}

function computeStreaks(calendar) {
  const allDays = [];
  for (const w of calendar.weeks || []) {
    for (const d of w.contributionDays || []) {
      allDays.push(d);
    }
  }
  let longest = 0, longestStart = '', longestEnd = '';
  let cur = 0, curStart = '';
  for (const d of allDays) {
    if (d.contributionCount > 0) {
      if (cur === 0) curStart = d.date;
      cur++;
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = d.date;
      }
    } else {
      cur = 0;
    }
  }
  // Current streak (from end backwards, allowing today to be 0 if yesterday > 0)
  let current = 0, currentStart = '', currentEnd = '';
  let idx = allDays.length - 1;
  if (idx >= 0 && allDays[idx].contributionCount === 0) idx--;
  if (idx >= 0) currentEnd = allDays[idx].date;
  while (idx >= 0 && allDays[idx].contributionCount > 0) {
    current++;
    currentStart = allDays[idx].date;
    idx--;
  }
  return {
    total: calendar.totalContributions || 0,
    longest,
    longestStart,
    longestEnd,
    current,
    currentStart,
    currentEnd,
  };
}

function levelToIndex(level) {
  switch (level) {
    case 'FIRST_QUARTILE': return 1;
    case 'SECOND_QUARTILE': return 2;
    case 'THIRD_QUARTILE': return 3;
    case 'FOURTH_QUARTILE': return 4;
    default: return 0;
  }
}

function renderHeader(config, avatarData, theme, fontCss) {
  const t = THEMES[theme];
  const width = 1280, height = 420;
  const cell = 8, gap = 1.5, step = cell + gap;
  const startX = 36, startY = 22;
  const { grid: avatarGrid, isDarkBg } = avatarData;

  let portraitSvg = '';
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      let shadeIdx = avatarGrid[y][x];
      // Flip non-empty shades on light mode when source has a dark background so face highlights stay bright
      if (isDarkBg && theme === 'light' && shadeIdx > 0) {
        shadeIdx = 7 - shadeIdx;
      }
      const fill = t.portrait[shadeIdx];
      const delay = ((x + y) * 0.015).toFixed(2);
      portraitSvg += `<rect x="${(startX + x * step).toFixed(1)}" y="${(startY + y * step).toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:popIn 12s ${delay}s infinite;" />`;
    }
  }

  // Right side: pixel font name on contribution grid
  const name = (config.headerName || config.username).toUpperCase().slice(0, 8);
  const nameGridCols = 49;
  const nameGridRows = 11;
  const sq = 13, sqGap = 3, sqStep = sq + sqGap;
  const rightX = 445, rightY = 42;

  // Build bitmap of name centered vertically at row 2..8
  const activeSet = new Set();
  let cursorCol = 2;
  for (const ch of name) {
    const glyph = PIXEL_FONT[ch] || PIXEL_FONT[' '];
    const w = glyph[0].length;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < w; c++) {
        if (glyph[r][c] === '1') {
          activeSet.add(`${cursorCol + c},${r + 2}`);
        }
      }
    }
    cursorCol += w + 1;
  }

  let gridSvg = '';
  for (let r = 0; r < nameGridRows; r++) {
    for (let c = 0; c < nameGridCols; c++) {
      const x = rightX + c * sqStep;
      const y = rightY + r * sqStep;
      const isName = activeSet.has(`${c},${r}`);
      const bgLevel = ((c * 13 + r * 7) % 5 === 0) ? 1 : 0;
      if (isName) {
        const delay = (c * 0.04).toFixed(2);
        gridSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${t.squares[3]}" style="animation:nameGlow 12s ${delay}s infinite;" />`;
      } else {
        gridSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${t.squares[bgLevel]}" opacity="0.85" />`;
      }
    }
  }

  const extraCss = `
    @keyframes nameGlow {
      0%, 100% { fill: ${t.squares[3]}; opacity: 1; }
      5% { fill: ${t.squares[0]}; opacity: 0.4; }
      18% { fill: ${t.squares[3]}; opacity: 1; }
      35% { fill: ${t.squares[4]}; opacity: 1; }
      50% { fill: ${t.squares[3]}; opacity: 1; }
      92% { fill: ${t.squares[3]}; opacity: 1; }
      96% { fill: ${t.squares[1]}; opacity: 0.5; }
    }
  `;

  const body = `
    ${portraitSvg}
    ${gridSvg}
    <text class="txt" x="${rightX}" y="274" font-size="22" font-weight="700">${esc(config.role)}</text>
    <text class="muted" x="${rightX}" y="314" font-size="16" font-weight="500">@${esc(config.username)}  ·  ${esc(config.location)}</text>
    <rect x="${rightX}" y="346" width="780" height="2" fill="${t.border}" />
    <text class="muted" x="${rightX}" y="378" font-size="13">git status — clean working tree · ready to ship</text>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body, title: `${config.headerName} Header` });
}

function renderAbout(config, theme, fontCss) {
  const t = THEMES[theme];
  const width = 1280, height = 300;
  const commits = config.about || [];
  let rows = '';
  const lineY1 = 92;
  const lineY2 = 92 + Math.max(0, commits.length - 1) * 48;

  commits.forEach((c, idx) => {
    const y = 92 + idx * 48;
    const hash = shortHash(`${c.message}:${c.date}`);
    const delay = (idx * 0.25).toFixed(2);
    const headTag = idx === 0
      ? `<tspan fill="${t.squares[3]}" font-weight="700"> (HEAD -&gt; main)</tspan>`
      : '';
    rows += `
      <g style="animation:popIn 12s ${delay}s infinite;">
        <circle cx="58" cy="${y - 5}" r="6" fill="${idx === 0 ? t.squares[3] : t.squares[2]}" stroke="${t.card}" stroke-width="2" />
        <text x="86" y="${y}" font-size="15" font-weight="700" fill="${t.squares[3]}">${hash}</text>
        <text x="172" y="${y}" font-size="15" class="txt">${esc(c.message)}${headTag}</text>
        <text x="1236" y="${y}" font-size="13" text-anchor="end" class="muted">${esc(c.date)}</text>
      </g>`;
  });

  const extraCss = `
    @keyframes drawBranch {
      0%, 100% { stroke-dashoffset: 0; }
      5% { stroke-dashoffset: 240; }
      28% { stroke-dashoffset: 0; }
      90% { stroke-dashoffset: 0; }
      96% { stroke-dashoffset: 240; }
    }
  `;

  const body = `
    <text class="muted" x="44" y="42" font-size="13" font-weight="700">$ git log --graph --oneline --decorate</text>
    <line x1="58" y1="${lineY1}" x2="58" y2="${lineY2}" stroke="${t.squares[2]}" stroke-width="2.5" stroke-dasharray="240" style="animation:drawBranch 12s 0s infinite;" />
    ${rows}
  `;
  return wrapSvg({ width, height, theme, fontCss, extraCss, body, title: 'About — git log' });
}

function renderStack(config, theme, fontCss) {
  const t = THEMES[theme];
  const stack = (config.stack || []).slice(0, 24);
  const cols = 8;
  const rows = Math.ceil(stack.length / cols);
  const tileW = 138, tileH = 88, gapX = 14, gapY = 12;
  const startX = 40, startY = 62;
  const width = 1280, height = startY + rows * (tileH + gapY) + 22;

  let tiles = '';
  stack.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (idx * 0.06).toFixed(2);
    const iconPath = getIconPath(item.slug);
    tiles += `
      <g style="transform-box:fill-box;transform-origin:center;animation:flipIn 12s ${delay}s infinite;">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${t.tileBg}" stroke="${t.border}" stroke-width="1" />
        <g transform="translate(${x + tileW / 2 - 13}, ${y + 15}) scale(1.08)">
          <path d="${iconPath}" fill="${t.squares[3]}" />
        </g>
        <text x="${x + tileW / 2}" y="${y + 68}" font-size="12" font-weight="600" text-anchor="middle" class="txt">${esc(item.name)}</text>
      </g>`;
  });

  const extraCss = `
    @keyframes flipIn {
      0%, 100% { opacity: 1; transform: scaleX(1); }
      4% { opacity: 0; transform: scaleX(0.1); }
      14% { opacity: 1; transform: scaleX(1); }
      90% { opacity: 1; transform: scaleX(1); }
      96% { opacity: 0.2; transform: scaleX(0.3); }
    }
  `;

  const body = `
    <text class="muted" x="40" y="38" font-size="13" font-weight="700">TECH STACK</text>
    ${tiles}
  `;
  return wrapSvg({ width, height, theme, fontCss, extraCss, body, title: 'Tech Stack' });
}

function renderStats(data, theme, fontCss) {
  const t = THEMES[theme];
  const width = 630, height = 340;
  const s = data.stats;
  const items = [
    { label: 'Commits', val: s.commits },
    { label: 'PRs', val: s.prs },
    { label: 'Issues', val: s.issues },
    { label: 'Stars', val: s.stars },
    { label: 'Repos', val: s.repos },
  ];

  const maxBlocks = 10;
  const blockW = 68, blockH = 14, gapY = 4;
  const baseY = 276;
  let towers = '';

  items.forEach((item, idx) => {
    const x = 52 + idx * 112;
    // Log scale so small numbers still show clearly (1..10 blocks)
    const blocks = item.val <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log2(item.val + 1) * 1.15)));
    let stackSvg = '';
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + gapY);
      const shade = t.squares[Math.min(4, 1 + Math.floor((b / maxBlocks) * 4))];
      const delay = (idx * 0.12 + b * 0.05).toFixed(2);
      stackSvg += `<rect x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${shade}" style="animation:dropIn 12s ${delay}s infinite;" />`;
    }
    const topY = baseY - blocks * (blockH + gapY) - 10;
    towers += `
      ${stackSvg}
      <text x="${x + blockW / 2}" y="${topY}" font-size="16" font-weight="700" text-anchor="middle" class="txt">${item.val}</text>
      <text x="${x + blockW / 2}" y="304" font-size="12" font-weight="600" text-anchor="middle" class="muted">${item.label}</text>
    `;
  });

  const extraCss = `
    @keyframes dropIn {
      0%, 100% { opacity: 1; transform: translateY(0); }
      4% { opacity: 0; transform: translateY(-20px); }
      14% { opacity: 1; transform: translateY(0); }
      90% { opacity: 1; transform: translateY(0); }
      96% { opacity: 0.2; transform: translateY(6px); }
    }
  `;

  const sampleBadge = data.isSample
    ? `<text class="muted" x="596" y="38" font-size="11" text-anchor="end">Sample data</text>`
    : '';

  const body = `
    <text class="muted" x="34" y="38" font-size="13" font-weight="700">GITHUB STATS</text>
    ${sampleBadge}
    ${towers}
  `;
  return wrapSvg({ width, height, theme, fontCss, extraCss, body, title: 'GitHub Stats' });
}

function renderLanguages(data, theme, fontCss) {
  const t = THEMES[theme];
  const width = 630, height = 340;
  const langs = (data.languages || []).slice(0, 5);
  const totalSize = langs.reduce((acc, l) => acc + l.size, 0) || 1;
  const palette = [t.squares[4], t.squares[3], t.squares[2], t.squares[1], t.muted];

  const entries = langs.map((l, i) => ({
    name: l.name,
    pct: Math.round((l.size / totalSize) * 100),
    color: palette[i % palette.length],
  }));
  // Ensure sum is 100
  const sumPct = entries.reduce((a, b) => a + b.pct, 0);
  if (entries.length && sumPct !== 100) {
    entries[0].pct += 100 - sumPct;
  }

  const cells = [];
  for (const e of entries) {
    for (let k = 0; k < e.pct; k++) cells.push(e.color);
  }
  while (cells.length < 100) cells.push(t.squares[0]);

  const sq = 20, gap = 4, step = sq + gap;
  const gx = 38, gy = 68;
  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const delay = (i * 0.025).toFixed(2);
    gridSvg += `<rect x="${gx + c * step}" y="${gy + r * step}" width="${sq}" height="${sq}" rx="4" fill="${cells[i]}" style="transform-box:fill-box;transform-origin:center;animation:popIn 12s ${delay}s infinite;" />`;
  }

  let legend = '';
  entries.forEach((e, idx) => {
    const ly = 90 + idx * 42;
    legend += `
      <rect x="312" y="${ly - 12}" width="14" height="14" rx="3" fill="${e.color}" />
      <text x="336" y="${ly}" font-size="14" font-weight="600" class="txt">${esc(e.name)}</text>
      <text x="590" y="${ly}" font-size="14" font-weight="700" text-anchor="end" class="muted">${e.pct}%</text>
    `;
  });

  const sampleBadge = data.isSample
    ? `<text class="muted" x="596" y="38" font-size="11" text-anchor="end">Sample data</text>`
    : '';

  const body = `
    <text class="muted" x="34" y="38" font-size="13" font-weight="700">LANGUAGES (100% GRID)</text>
    ${sampleBadge}
    ${gridSvg}
    ${legend}
  `;
  return wrapSvg({ width, height, theme, fontCss, body, title: 'Top Languages' });
}

function renderStreak(data, theme, fontCss) {
  const t = THEMES[theme];
  const width = 1280, height = 300;
  const weeks = (data.calendar?.weeks || []).slice(-53);
  const streaks = computeStreaks(data.calendar);

  const sq = 13, gap = 3, step = sq + gap;
  const gx = 40, gy = 74;
  let graphSvg = '';
  let streakStep = 0;

  weeks.forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const x = gx + wi * step;
      const y = gy + di * step;
      const lvl = levelToIndex(d.contributionLevel);
      const isLongest = streaks.longestStart && d.date >= streaks.longestStart && d.date <= streaks.longestEnd;
      if (isLongest) {
        const delay = (0.4 + streakStep * 0.06).toFixed(2);
        streakStep++;
        graphSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${t.squares[4]}" style="animation:streakLit 12s ${delay}s infinite;" />`;
      } else {
        graphSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${t.squares[lvl]}" />`;
      }
    });
  });

  const extraCss = `
    @keyframes streakLit {
      0%, 100% { fill: ${t.squares[4]}; opacity: 1; }
      5% { fill: ${t.squares[1]}; opacity: 0.45; }
      15% { fill: ${t.squares[4]}; opacity: 1; }
      90% { fill: ${t.squares[4]}; opacity: 1; }
      96% { fill: ${t.squares[1]}; opacity: 0.45; }
    }
  `;

  const sx = 928;
  const sampleBadge = data.isSample
    ? `<text class="muted" x="1240" y="38" font-size="11" text-anchor="end">Sample data</text>`
    : '';

  const body = `
    <text class="muted" x="40" y="38" font-size="13" font-weight="700">CONTRIBUTION STREAK</text>
    ${sampleBadge}
    ${graphSvg}
    <line x1="904" y1="62" x2="904" y2="254" stroke="${t.border}" stroke-width="1.5" />

    <text class="muted" x="${sx}" y="88" font-size="12" font-weight="600">TOTAL CONTRIBUTIONS</text>
    <text class="txt" x="${sx}" y="116" font-size="24" font-weight="700">${streaks.total}</text>

    <text class="muted" x="${sx}" y="156" font-size="12" font-weight="600">CURRENT STREAK</text>
    <text x="${sx}" y="184" font-size="22" font-weight="700" fill="${t.squares[3]}">${streaks.current} days</text>
    <text class="muted" x="${sx + 135}" y="184" font-size="11">${streaks.currentStart ? `${streaks.currentStart} → ${streaks.currentEnd}` : '—'}</text>

    <text class="muted" x="${sx}" y="222" font-size="12" font-weight="600">LONGEST STREAK</text>
    <text x="${sx}" y="250" font-size="22" font-weight="700" fill="${t.squares[4]}">${streaks.longest} days</text>
    <text class="muted" x="${sx + 135}" y="250" font-size="11">${streaks.longestStart ? `${streaks.longestStart} → ${streaks.longestEnd}` : '—'}</text>
  `;
  return wrapSvg({ width, height, theme, fontCss, extraCss, body, title: 'Contribution Streak' });
}

function renderProjectsHeading(theme, fontCss) {
  const t = THEMES[theme];
  const width = 1280, height = 74;
  let squares = '';
  for (let i = 0; i < 6; i++) {
    squares += `<rect x="${1090 + i * 24}" y="29" width="16" height="16" rx="3" fill="${t.squares[Math.min(4, i % 5)]}" style="animation:popIn 12s ${(i * 0.1).toFixed(2)}s infinite;" />`;
  }
  const body = `
    <text class="muted" x="40" y="42" font-size="14" font-weight="700">FEATURED PROJECTS</text>
    ${squares}
  `;
  return wrapSvg({ width, height, theme, fontCss, body, title: 'Featured Projects' });
}

function renderProjectCard(project, idx, theme, fontCss) {
  const t = THEMES[theme];
  const width = 630, height = 210;
  let tagsSvg = '';
  let tx = 34;
  (project.tags || []).slice(0, 3).forEach((tag) => {
    const tw = tag.length * 8.5 + 22;
    tagsSvg += `
      <rect x="${tx}" y="148" width="${tw}" height="28" rx="6" fill="${t.tileBg}" stroke="${t.border}" />
      <text x="${tx + tw / 2}" y="166" font-size="12" font-weight="600" text-anchor="middle" class="txt">${esc(tag)}</text>
    `;
    tx += tw + 10;
  });

  const delay = (idx * 0.15).toFixed(2);
  const body = `
    <g style="animation:popIn 12s ${delay}s infinite;">
      <rect x="34" y="34" width="14" height="14" rx="3" fill="${t.squares[3]}" />
      <text class="txt" x="58" y="46" font-size="18" font-weight="700">${esc(project.name)}</text>
      <circle cx="515" cy="41" r="6" fill="${project.languageColor || t.squares[3]}" />
      <text class="muted" x="528" y="46" font-size="13" font-weight="600">${esc(project.language)}</text>
      <text class="muted" x="34" y="94" font-size="14">${esc(project.description)}</text>
      ${tagsSvg}
    </g>
  `;
  return wrapSvg({ width, height, theme, fontCss, body, title: project.name });
}

function renderLinkCard(link, idx, theme, fontCss) {
  const t = THEMES[theme];
  const width = 300, height = 84;
  const iconPath = getIconPath(link.slug);
  const delay = (idx * 0.12).toFixed(2);
  const body = `
    <g style="animation:popIn 12s ${delay}s infinite;">
      <rect x="20" y="20" width="44" height="44" rx="10" fill="${t.tileBg}" stroke="${t.border}" />
      <g transform="translate(30, 30) scale(1)">
        <path d="${iconPath}" fill="${t.squares[3]}" />
      </g>
      <text class="txt" x="82" y="48" font-size="16" font-weight="700">${esc(link.label)}</text>
      <text class="muted" x="272" y="47" font-size="15" text-anchor="end">→</text>
    </g>
  `;
  return wrapSvg({ width, height, theme, fontCss, body, title: link.label });
}

function renderFooter(theme, fontCss) {
  const t = THEMES[theme];
  const width = 1280, height = 110;
  const totalSq = 36;
  let bar = '';
  for (let i = 0; i < totalSq; i++) {
    const x = 280 + i * 20;
    const delay = (i * 0.04).toFixed(2);
    const fill = t.squares[Math.min(4, 1 + Math.floor((i / totalSq) * 4))];
    bar += `<rect x="${x}" y="47" width="14" height="14" rx="3" fill="${fill}" style="animation:popIn 12s ${delay}s infinite;" />`;
  }
  const body = `
    <text class="txt" x="40" y="60" font-size="15" font-weight="700">$ git push origin main</text>
    ${bar}
    <text x="1240" y="60" font-size="14" font-weight="700" text-anchor="end" fill="${t.squares[3]}">Everything up-to-date</text>
  `;
  return wrapSvg({ width, height, theme, fontCss, body, title: 'git push origin main' });
}

function buildReadme(config) {
  const picture = (name, alt, widthAttr) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${widthAttr}">
</picture>`;

  const projectLinks = (config.projects || []).slice(0, 4).map((p, i) =>
    `<a href="${esc(p.url)}">${picture(`project-${i + 1}`, `${p.name} — ${p.description}`, '49%')}</a>`
  );

  const linkButtons = (config.links || []).slice(0, 4).map((l, i) =>
    `<a href="${esc(l.url)}">${picture(`link-${i + 1}`, l.label, '23%')}</a>`
  );

  const badges = config.badges || {};
  const badgesBlock = (badges.holopinImg || badges.buyMeACoffeeUrl || badges.visitCounterUrl) ? `
---

${badges.holopinImg ? `### 🏆 Hacktoberfest Badges\n\n[![An image of @tanishbasu2002's Holopin badges, which is a link to view their full Holopin profile](${esc(badges.holopinImg)})](${esc(badges.holopinUrl)})\n` : ''}
${badges.buyMeACoffeeUrl ? `[![BuyMeACoffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](${esc(badges.buyMeACoffeeUrl)})` : ''}
${badges.visitCounterUrl ? `[![Profile Visits](${esc(badges.visitCounterUrl)})](https://visitcount.itsvg.in)` : ''}
` : '';

  return `<div align="center">

${picture('header', `${config.headerName} — ${config.role}`, '100%')}

${picture('about', 'About me git log', '100%')}

${picture('stack', 'Tech stack', '100%')}

${picture('stats', 'GitHub stats', '49%')}
${picture('languages', 'Top languages', '49%')}

${picture('streak', 'Contribution streak', '100%')}

${picture('projects-heading', 'Featured projects', '100%')}

${projectLinks[0] || ''}
${projectLinks[1] || ''}

${projectLinks[2] || ''}
${projectLinks[3] || ''}

${linkButtons.join('\n')}

${picture('footer', 'git push origin main — Everything up-to-date', '100%')}
${badgesBlock}
</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  let data;
  try {
    data = JSON.parse(await fs.readFile(dataPath, 'utf8'));
    data.isSample = false;
  } catch {
    data = buildSampleData(config.username);
  }

  const avatarGrid = await buildAvatarGrid();
  const fontBuf = await findJetBrainsFontBuffer();
  await fs.mkdir(cardsDir, { recursive: true });

  const allText = JSON.stringify(config) + JSON.stringify(data.stats) + 'Sample data git log --graph --oneline --decorate TECH STACK GITHUB STATS LANGUAGES (100% GRID) CONTRIBUTION STREAK TOTAL CONTRIBUTIONS CURRENT STREAK LONGEST STREAK FEATURED PROJECTS git push origin main Everything up-to-date';
  const fontCss = await embedFontCss(fontBuf, allText);

  const outputs = [];
  for (const theme of ['light', 'dark']) {
    outputs.push([`header-${theme}.svg`, renderHeader(config, avatarGrid, theme, fontCss)]);
    outputs.push([`about-${theme}.svg`, renderAbout(config, theme, fontCss)]);
    outputs.push([`stack-${theme}.svg`, renderStack(config, theme, fontCss)]);
    outputs.push([`stats-${theme}.svg`, renderStats(data, theme, fontCss)]);
    outputs.push([`languages-${theme}.svg`, renderLanguages(data, theme, fontCss)]);
    outputs.push([`streak-${theme}.svg`, renderStreak(data, theme, fontCss)]);
    outputs.push([`projects-heading-${theme}.svg`, renderProjectsHeading(theme, fontCss)]);
    (config.projects || []).slice(0, 4).forEach((p, idx) => {
      outputs.push([`project-${idx + 1}-${theme}.svg`, renderProjectCard(p, idx, theme, fontCss)]);
    });
    (config.links || []).slice(0, 4).forEach((l, idx) => {
      outputs.push([`link-${idx + 1}-${theme}.svg`, renderLinkCard(l, idx, theme, fontCss)]);
    });
    outputs.push([`footer-${theme}.svg`, renderFooter(theme, fontCss)]);
  }

  for (const [filename, svg] of outputs) {
    await fs.writeFile(path.join(cardsDir, filename), svg, 'utf8');
  }

  await fs.writeFile(path.join(rootDir, 'README.md'), buildReadme(config), 'utf8');
  console.log(`Rendered ${outputs.length} SVG cards into ${cardsDir} and updated README.md (sampleData=${Boolean(data.isSample)}).`);
}

main();
