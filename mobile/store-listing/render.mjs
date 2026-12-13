// Store listing images for the Dialect Library trainer app, drawn as HTML in the app's own colours (src/theme.ts),
// Ionicons glyphs (the app's icon set) and logo, then photographed by Chrome at each store's sizes.
//
// Google Play (default): phone screenshots (1080 x 1920), 7- and 10-inch tablet screenshots (1920 x 1080,
// 2560 x 1440), Chromebook screenshots (3840 x 2160), foldable screenshots (2160 x 2160, 2160 x 1620, 1200 x 1920),
// Android XR screenshots (3840 x 2160), feature graphics (1024 x 500) and the 512 px icon.
//
// App Store (--target=ios): iPhone 6.9" at 1320 x 2868 and 6.5" at 1284 x 2778, portrait, the same screens in an
// iPhone frame. The app is iPhone only (ios.supportsTablet is false), so there is no iPad set. --target=all draws both.
//
// The screens follow the app's real screens (src/app) with made-up data: no real trainer, balance or recording, and
// no other company's logo (payout rails are drawn with generic icons and named in plain text).
//
// Keep every screen true to what production offers today: Dialect validation and stablecoin withdrawals are switched
// off (dialectValidationTaskEnabled, isCryptoWithdrawalsEnabled in /settings/public), so neither is shown. Draw them
// only once they are on.
//
//   node store-listing/render.mjs                 (from mobile/; Chrome or Edge and Python with Pillow are needed)
//   node store-listing/render.mjs --target=ios
//   node store-listing/render.mjs --target=all
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..');
const out = join(here, 'out');
const work = join(here, '.work');

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!chrome) throw new Error('Chrome or Edge is needed to render the images.');

// src/theme.ts, light palette.
const C = {
  bg: '#f7f5fa', surface: '#ffffff', surfaceMuted: '#f0eaf7', ink: '#1f1929', muted: '#675d75', line: '#ded4ea',
  accent: '#6a18a8', accentDark: '#4f1080', accentSoft: '#e8dcf5', danger: '#dc2626', warning: '#f59e0b', success: '#10b981',
  successText: '#047857', successSoft: '#d9f5ea', warningText: '#b45309', warningSoft: '#fff1dc', dangerSoft: '#fde4e4',
  logo: '#9330c8', deep: '#15111c',
};

const file = path => pathToFileURL(path).href;
const vectorIcons = join(app, 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons');
const glyphs = JSON.parse(readFileSync(join(vectorIcons, 'glyphmaps/Ionicons.json'), 'utf8'));
const icon = (name, size = 22, color = 'currentColor') => {
  if (!(name in glyphs)) throw new Error(`No Ionicon called ${name}`);
  return `<span class="ion" style="font-size:${size}px;width:${size}px;height:${size}px;color:${color}">&#${glyphs[name]};</span>`;
};
// The app uses the system font; Inter is the closest open face to SF Pro and Roboto.
const interDir = join(app, 'node_modules/expo-dev-menu/android/src/debug/res/font');
const inter = name => (existsSync(join(interDir, `inter_${name}.ttf`)) ? `url(${file(join(interDir, `inter_${name}.ttf`))})` : `local("Segoe UI")`);
const mark = file(join(app, 'assets/icon.png'));
const markLight = file(join(app, 'assets/notification-icon.png'));

const baseCss = `
@font-face { font-family: Ionicons; src: url(${file(join(vectorIcons, 'Fonts/Ionicons.ttf'))}); }
@font-face { font-family: Inter; font-weight: 400; src: ${inter('regular')}; }
@font-face { font-family: Inter; font-weight: 500; src: ${inter('medium')}; }
@font-face { font-family: Inter; font-weight: 600; src: ${inter('semibold')}; }
@font-face { font-family: Inter; font-weight: 700 900; src: ${inter('bold')}; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: Inter, "Segoe UI", sans-serif; color: ${C.ink}; -webkit-font-smoothing: antialiased; overflow: hidden; }
.ion { font-family: Ionicons; font-style: normal; font-weight: normal; line-height: 1; display: inline-flex; align-items: center; justify-content: center; flex: none; }
`;

// ---- The app's screens, 390 x 844 points --------------------------------------------------------------------

const statusBar = (dark = false) => `
<div class="status" style="color:${dark ? '#fff' : C.ink}">
  <span>9:41</span><span class="status-icons">${icon('cellular', 16)}${icon('wifi', 16)}${icon('battery-full', 22)}</span>
</div>`;

// The centre launcher that replaces a tab bar (src/components/launcher.tsx): the white mark on a purple disc.
const launcher = (open = false) => `
<div class="launcher" style="border-color:${open ? '#fff' : C.accent}"><img src="${markLight}" style="width:42px;height:42px"></div>`;

// AppHeader: back arrow (not on Home), subtitle and title, the bell with its unread count, then the avatar.
const appHeader = (title, subtitle, { back = true, unread = 0 } = {}) => `
<div class="row" style="gap:8px">
  ${back ? `<div class="iconbtn">${icon('chevron-back', 22)}</div>` : ''}
  <div style="flex:1;display:flex;flex-direction:column;gap:2px">${subtitle ? `<span class="small muted" style="font-weight:600">${subtitle}</span>` : ''}<span class="title">${title}</span></div>
  <div class="iconbtn" style="position:relative">${icon('notifications-outline', 22)}${unread ? `<span class="badge-dot">${unread}</span>` : ''}</div>
  <div class="avatar">AO</div>
</div>`;

const subHeader = title => `<div class="row" style="gap:10px"><div class="iconbtn">${icon('chevron-back', 22)}</div><span class="title" style="font-size:24px">${title}</span></div>`;

const screenCss = `
.screen { width: 390px; height: 844px; background: ${C.bg}; position: relative; overflow: hidden; display: flex; flex-direction: column; }
.status { height: 47px; padding: 14px 26px 0 34px; display: flex; justify-content: space-between; font-weight: 600; font-size: 16px; flex: none; }
.status-icons { display: flex; gap: 6px; align-items: center; }
.body { flex: 1; padding: 8px 16px 16px; display: flex; flex-direction: column; gap: 16px; overflow: hidden; }
.row { display: flex; align-items: center; gap: 8px; }
.title { font-size: 26px; font-weight: 900; letter-spacing: -0.4px; line-height: 31px; }
.h2 { font-size: 18px; font-weight: 900; }
.label { font-size: 15px; font-weight: 800; }
.small { font-size: 13px; }
.muted { color: ${C.muted}; }
.card { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.iconbtn { width: 42px; height: 42px; border-radius: 21px; background: ${C.surface}; border: 1px solid ${C.line}; display: flex; align-items: center; justify-content: center; flex: none; }
.avatar { width: 42px; height: 42px; border-radius: 21px; background: ${C.accentSoft}; color: ${C.accent}; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 16px; flex: none; }
.badge-dot { position: absolute; top: -3px; right: -3px; min-width: 19px; height: 19px; border-radius: 10px; background: ${C.danger}; border: 2px solid ${C.bg}; color: #fff; font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
.btn { min-height: 50px; border-radius: 12px; background: ${C.accent}; color: #fff; font-weight: 800; font-size: 16px; display: flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid ${C.accent}; }
.btn.alt { background: ${C.surface}; color: ${C.ink}; border-color: ${C.line}; }
.btn.ghost { background: transparent; border-color: transparent; color: ${C.accent}; min-height: 40px; }
.field { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 12px; min-height: 50px; padding: 0 12px; display: flex; align-items: center; gap: 10px; font-size: 16px; }
.field.on { border-color: ${C.accent}; box-shadow: 0 0 0 3px ${C.accentSoft}; }
.fieldlabel { font-size: 14px; font-weight: 700; margin-bottom: -10px; }
.pill { display: inline-flex; align-items: center; gap: 5px; border-radius: 999px; padding: 4px 10px; font-size: 12px; font-weight: 800; align-self: flex-start; }
.pill.accent { background: ${C.accentSoft}; color: ${C.accent}; }
.pill.good { background: ${C.successSoft}; color: ${C.successText}; }
.pill.way { background: ${C.warningSoft}; color: ${C.warningText}; }
.chips { display: flex; gap: 8px; }
.chip { border: 1px solid ${C.line}; background: ${C.surface}; border-radius: 999px; padding: 7px 13px; font-weight: 700; font-size: 13px; color: ${C.muted}; }
.chip.on { border-color: ${C.accent}; background: ${C.accent}; color: #fff; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.metric { background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 4px; }
.metric .top { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; color: ${C.muted}; }
.micon { width: 28px; height: 28px; border-radius: 14px; background: ${C.accentSoft}; display: flex; align-items: center; justify-content: center; }
.metric .v { font-size: 22px; font-weight: 900; }
.metric .s { font-size: 12px; font-weight: 600; color: ${C.muted}; }
.line { display: flex; justify-content: space-between; gap: 12px; font-size: 15px; }
.line span:first-child { color: ${C.muted}; }
.line span:last-child { font-weight: 800; text-align: right; }
.ledger { display: flex; align-items: center; gap: 12px; border: 1px solid ${C.line}; background: ${C.surface}; border-radius: 12px; padding: 12px; }
.licon { width: 38px; height: 38px; border-radius: 19px; display: flex; align-items: center; justify-content: center; flex: none; }
.balance { background: ${C.accent}; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 12px; color: #fff; }
.launcher { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%); width: 84px; height: 84px; border-radius: 42px; background: ${C.accentDark}; border: 3px solid; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 8px rgba(0,0,0,.25); z-index: 4; }
.homebar { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); width: 134px; height: 5px; border-radius: 3px; background: ${C.ink}; z-index: 6; }
.screen.ios .launcher { bottom: 34px; }
`;

const metric = (i, label, value, sub) => `<div class="metric"><div class="top"><span class="micon">${icon(i, 16, C.accent)}</span>${label}</div><div class="v">${value}</div><div class="s">${sub}</div></div>`;

const bars = (values, labels, height = 110) => {
  const max = Math.max(...values);
  return `<div style="display:flex;align-items:flex-end;gap:6px;height:${height}px">${values.map((v, n) => `<div style="flex:1;height:${Math.max(4, (v / max) * height)}px;border-radius:6px 6px 3px 3px;background:${n === values.length - 1 ? C.accent : C.accentSoft}"></div>`).join('')}</div>
  <div style="display:flex;gap:6px;margin-top:-6px">${labels.map(l => `<span style="flex:1;text-align:center;font-size:10px;font-weight:600;color:${C.muted}">${l}</span>`).join('')}</div>`;
};

const ledger = (i, tint, title, date, amount, colour) => `<div class="ledger"><span class="licon" style="background:${tint}">${icon(i, 19, colour === C.successText ? C.successText : C.accent)}</span><div style="flex:1"><div class="label">${title}</div><div class="small muted">${date}</div></div><span class="label" style="font-weight:900;color:${colour}">${amount}</span></div>`;

const scenes = {
  home: () => `
${statusBar()}
<div class="body">
  ${appHeader('Dashboard', 'Welcome back, Amara', { back: false, unread: 3 })}
  <div class="balance">
    <div class="row" style="justify-content:space-between"><span style="font-size:14px;font-weight:700;opacity:.85">Dial balance</span>
      <span class="pill" style="background:rgba(255,255,255,.18);color:#fff;padding:5px 11px">${icon('arrow-up-circle-outline', 15, '#fff')}Withdraw</span></div>
    <div style="font-size:34px;font-weight:900;letter-spacing:-0.6px">1,284.50 DL</div>
    <div class="btn alt" style="border-color:#fff">${icon('mic', 18, C.ink)}Start training</div>
  </div>
  <div class="grid">
    ${metric('checkmark-done', 'Tasks', '412', '9 in review · completed')}
    ${metric('logo-bitcoin', 'Tokens', '1,285 DL', 'available')}
    ${metric('trending-up', 'Earnings', '2,940 DL', '386 DL this month')}
    ${metric('mic', 'Training', '436', '58 in the last 7 days')}
  </div>
  <div class="card"><div class="row" style="justify-content:space-between"><span class="h2">Earnings this week</span><span style="color:${C.accent};font-weight:800">See all</span></div>
    ${bars([42, 66, 38, 80, 54, 92, 71], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], 92)}</div>
</div>${launcher()}`,

  train: () => `
${statusBar()}
<div class="body">
  <div class="row"><div style="flex:1"><div style="font-size:20px;font-weight:900">Word training</div><div class="small muted" style="font-weight:600">Igbo session</div></div><div class="iconbtn">${icon('close', 22)}</div></div>
  <div class="card" style="align-items:center;gap:14px;padding:22px 16px 10px">
    <span class="pill accent" style="align-self:center">${icon('chatbubble-ellipses', 13, C.accent)}Shown in English</span>
    <div style="font-size:36px;font-weight:900;text-align:center;line-height:42px">Good morning</div>
    <div class="btn ghost">Skip</div>
  </div>
  <div class="label">Say it in Igbo</div>
  <div style="display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:6px">
    <div style="position:relative;width:184px;height:184px;display:flex;align-items:center;justify-content:center">
      <svg width="184" height="184" style="position:absolute;inset:0;transform:scaleX(-1)"><circle cx="92" cy="92" r="88" stroke="${C.surfaceMuted}" stroke-width="8" fill="none"/>
        <circle cx="92" cy="92" r="88" stroke="${C.success}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="553 553" stroke-dashoffset="${553 * (1 - 0.5)}" transform="rotate(-90 92 92)"/></svg>
      <div style="width:148px;height:148px;border-radius:74px;background:${C.danger};display:flex;align-items:center;justify-content:center;transform:scale(1.08);box-shadow:0 10px 30px rgba(220,38,38,.35)">${icon('mic', 56, '#fff')}</div>
    </div>
    <div style="font-size:18px;font-weight:800">0:02 / 0:04</div>
    <div style="color:${C.success};font-weight:800">Quiet · let go to finish</div>
  </div>
</div>`,

  start: () => `
${statusBar()}
<div class="body">
  ${subHeader('Start training')}
  <div class="muted" style="font-size:15px;line-height:22px">Pick a task. Each one opens full screen; you can stop any time.</div>
  ${[['text', 'Words & sentences', 'See or hear a word or sentence and say it in your dialect.', 'Paid when scored'], ['chatbubbles', 'Domain conversation', 'Answer an everyday scenario out loud, in a longer natural reply.', '15–60 second recordings']]
    .map(([i, t, d, m]) => `<div class="card" style="flex-direction:row;align-items:center;gap:14px"><span style="width:50px;height:50px;border-radius:14px;background:${C.accent};display:flex;align-items:center;justify-content:center;flex:none">${icon(i, 26, '#fff')}</span><div style="flex:1"><div class="label" style="font-size:16px">${t}</div><div class="small muted" style="line-height:18px;margin-top:3px">${d}</div><div class="small" style="margin-top:5px;font-weight:800;color:${C.accent}">${m}</div></div>${icon('chevron-forward', 20, C.muted)}</div>`).join('')}
  <div class="card" style="gap:8px">
    <div style="font-size:16px;font-weight:900">Tips for approved recordings</div>
    <div class="muted" style="font-size:15px;line-height:22px">• Record somewhere quiet, with no other voices.<br>• Hold the phone about a hand’s width from your mouth.<br>• Hold the microphone button while you speak; let go when you finish.</div>
  </div>
</div>${launcher()}`,

  recordings: () => `
${statusBar()}
<div class="body">
  ${appHeader('Recordings')}
  <div class="chips"><span class="chip on">Words &amp; sentences</span><span class="chip">Conversations</span></div>
  <div class="field" style="color:${C.muted}">${icon('search', 19, C.muted)}Search your recordings</div>
  <div class="chips"><span class="chip on">All</span><span class="chip">In review</span><span class="chip">Scored</span><span class="chip">Rejected</span></div>
  ${[['Good morning', 'Igbo · Today, 10:24', 'In review', 'way', null, true], ['Where is the market?', 'Igbo · Today, 09:58', 'Scored', 'good', '94%'], ['Thank you very much', 'Igbo · Yesterday', 'Scored', 'good', '91%'], ['Water', 'Igbo · Yesterday', 'Scored', 'good', '88%']]
    .map(([t, d, s, k, score, playing]) => `<div class="ledger" style="gap:12px"><span style="width:40px;height:40px;border-radius:20px;background:${playing ? C.accent : C.accentSoft};display:flex;align-items:center;justify-content:center;flex:none">${icon(playing ? 'pause' : 'play', 18, playing ? '#fff' : C.accent)}</span><div style="flex:1;min-width:0"><div class="label">${t}</div><div class="small muted">${d}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><span class="pill ${k}">${s}</span>${score ? `<span class="small" style="font-weight:800">${score}</span>` : ''}</div></div>`).join('')}
</div>${launcher()}`,

  earnings: () => `
${statusBar()}
<div class="body">
  ${appHeader('Earnings')}
  <div class="grid">
    ${metric('mic', 'Training', '2,610 DL', '≈ 6.34 DL per scored recording')}
    ${metric('people', 'Referrals', '330 DL', '6 invited')}
    ${metric('calendar', 'This month', '386 DL', 'earned so far')}
    ${metric('infinite', 'All time', '2,940 DL', 'every credit since you joined')}
  </div>
  <div class="card" style="gap:10px">
    <div style="display:flex;gap:6px">${['Today', 'Week', 'Month', 'Year'].map(l => `<span style="flex:1;text-align:center;padding:8px 0;border-radius:10px;font-weight:800;font-size:14px;background:${l === 'Week' ? C.accent : C.surfaceMuted};color:${l === 'Week' ? '#fff' : C.ink}">${l}</span>`).join('')}</div>
    <div style="font-size:26px;font-weight:900">94.00 DL</div>
    ${bars([8, 14, 10, 18, 12, 20, 12], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], 104)}</div>
  <div class="h2">Recent earnings</div>
  ${ledger('mic', C.accentSoft, 'Training payout', 'Today, 10:31', '+6.00 DL', C.successText)}
</div>${launcher()}`,

  withdraw: () => `
${statusBar()}
<div class="body">
  ${subHeader('Withdraw')}
  <div class="card" style="gap:9px">
    <div class="line"><span>Withdrawable now</span><span>1,240.00 DL</span></div>
    <div class="line"><span>Completed tasks</span><span>412</span></div>
  </div>
  <div class="h2">Pay me by</div>
  <div class="card" style="flex-direction:row;align-items:center;gap:12px;padding:13px 14px;background:${C.accentSoft};border-color:${C.accent}"><span class="licon" style="width:42px;height:42px;border-radius:12px;background:#fff">${icon('business', 21, C.accent)}</span><div style="flex:1"><div class="label">Bank account</div><div class="small muted">To your Nigerian bank account.</div></div>${icon('checkmark-circle', 20, C.accent)}</div>
  <div class="h2">To</div>
  <div class="card" style="flex-direction:row;align-items:center;gap:12px;padding:13px 14px;border:2px solid ${C.accent}"><div style="flex:1"><div class="label">Amara Okafor</div><div class="small muted">Bank account ••••4821</div></div><span class="pill accent">Default</span></div>
  <div class="fieldlabel">Amount (DL)</div>
  <div class="field on">1,000</div>
  <div class="row small muted" style="gap:6px">${icon('mail', 16, C.accent)}We email you a 6-digit code to confirm.</div>
  <div style="flex:1"></div>
  <div class="btn">${icon('lock-closed', 17, '#fff')}Withdraw</div>
</div>`,

  licence: () => `
${statusBar()}
<div class="body">
  ${subHeader('Voice licence')}
  <div class="card" style="gap:10px">
    <span class="pill good">${icon('shield-checkmark', 13, C.successText)}In force</span>
    <div style="font-size:15px;line-height:22px">Every eligible recording you have is covered by your licence.</div>
  </div>
  <div class="card" style="gap:10px;background:linear-gradient(160deg,#ffffff 55%,${C.accentSoft})">
    <div class="row"><img src="${mark}" style="width:34px;height:34px"><div style="flex:1"><div class="h2">Your certificate</div><div class="small muted">Voice Dataset Contributor Licence</div></div></div>
    <div class="line"><span>Licence</span><span>VDCL-NG-4F2A91C7</span></div>
    <div class="line"><span>Version</span><span>3</span></div>
    <div class="line"><span>Recordings covered</span><span>412</span></div>
    <div class="line"><span>In force since</span><span>2 Dec 2026</span></div>
    <div class="small muted" style="line-height:19px">The certificate carries a QR code anyone can scan to confirm your licence is genuine. It never shows your recordings or personal details.</div>
  </div>
  <div class="btn">${icon('share-social', 18, '#fff')}Share certificate</div>
  <div class="btn alt">${icon('link', 18, C.ink)}Share verification link</div>
  <div class="btn alt">${icon('download', 18, C.ink)}Download licence (PDF)</div>
</div>`,

  // The launcher open over Home: the ring of everything the app does.
  ring: () => `
${scenes.home().replace(launcher(), '')}
<div style="position:absolute;inset:0;background:rgba(0,0,0,.45);z-index:3"></div>
${(() => {
    // The first five of the ring's items, in the app's order (src/app/(tabs)/_layout.tsx).
    const items = [['mic', 'Train', true], ['bar-chart', 'Trainings'], ['home', 'Home', false, true], ['play-circle', 'Recordings'], ['ribbon', 'Scores']];
    const cx = 195, cy = 844 - (ios ? 34 : 26) - 42, r = 140;
    return items.map(([i, label, primary, active], n) => {
      const a = (180 - (n * 180) / (items.length - 1)) * Math.PI / 180;
      const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
      return `<div style="position:absolute;left:${x - 41}px;top:${y - 29}px;width:82px;display:flex;flex-direction:column;align-items:center;z-index:5">
        <div style="width:58px;height:58px;border-radius:29px;background:${primary ? C.accent : C.surface};border:${active ? 2 : 1}px solid ${primary || active ? C.accent : C.line};display:flex;align-items:center;justify-content:center">${icon(i, 26, primary ? '#fff' : C.accent)}</div>
        <span style="margin-top:4px;font-size:11px;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.85)">${label}</span></div>`;
    }).join('');
  })()}
<div style="position:absolute;left:0;right:0;top:${844 - (ios ? 34 : 26) - 42 - 140 - 62}px;text-align:center;color:#fff;font-size:12px;font-weight:700;z-index:5;text-shadow:0 1px 3px rgba(0,0,0,.85)">Spin the ring for more</div>
${launcher(true)}`,
};

// ---- Layouts ---------------------------------------------------------------------------------------------------

// Set while drawing the App Store set: the iPhone home indicator and its safe area.
let ios = false;

// An iPhone in the App Store set: titanium edge, side buttons, the Dynamic Island and the home indicator.
const iphone = (scene, width) => {
  const scale = width / 390, screenH = 844 * scale, bezel = 13 * scale, outerW = width + bezel * 2, outerH = screenH + bezel * 2;
  const button = (side, top, height) => `<div style="position:absolute;${side}:${-4 * scale}px;top:${top * scale}px;width:${5 * scale}px;height:${height * scale}px;border-radius:${3 * scale}px;background:linear-gradient(90deg,#5d6170,#9a9eac,#5d6170)"></div>`;
  return `<div style="position:relative;width:${outerW}px;height:${outerH}px">
    ${button('left', 150, 30)}${button('left', 205, 58)}${button('left', 278, 58)}${button('right', 228, 90)}
    <div style="position:absolute;inset:0;border-radius:${64 * scale}px;background:linear-gradient(145deg,#a7abb8,#5b5f6d 35%,#8d919f 70%,#4a4e5b);padding:${3 * scale}px;box-shadow:0 ${40 * scale}px ${90 * scale}px rgba(31,10,51,.45)">
      <div style="width:100%;height:100%;border-radius:${61 * scale}px;background:#050507;padding:${bezel - 3 * scale}px">
        <div style="width:${width}px;height:${screenH}px;border-radius:${50 * scale}px;overflow:hidden;position:relative">
          <div style="transform:scale(${scale});transform-origin:0 0;width:390px;height:844px"><div class="screen ios">${scenes[scene]()}<div class="homebar"></div></div></div>
          <div style="position:absolute;top:${11 * scale}px;left:50%;transform:translateX(-50%);width:${124 * scale}px;height:${36 * scale}px;background:#000;border-radius:${20 * scale}px"></div>
        </div></div></div></div>`;
};

// A generic Android phone: dark frame and a punch-hole camera.
const phone = (scene, width) => {
  const scale = width / 390;
  return `<div class="phone" style="width:${width + 28}px;height:${844 * scale + 28}px;padding:14px;border-radius:${62 * scale}px">
    <div style="width:${width}px;height:${844 * scale}px;border-radius:${48 * scale}px;overflow:hidden;position:relative">
      <div style="transform:scale(${scale});transform-origin:0 0;width:390px;height:844px"><div class="screen">${scenes[scene]()}</div></div>
      <div style="position:absolute;top:${14 * scale}px;left:50%;transform:translateX(-50%);width:${22 * scale}px;height:${22 * scale}px;background:#000;border-radius:50%"></div>
    </div></div>`;
};

const themes = {
  light: { bg: `radial-gradient(1000px 700px at 100% 0%, ${C.accentSoft}, transparent 65%), linear-gradient(180deg,#ffffff,#f1ecf8)`, ink: C.ink, sub: C.muted, accent: C.accent, mark },
  deep: { bg: `radial-gradient(1100px 700px at 85% 0%, rgba(168,102,224,.45), transparent 60%), radial-gradient(900px 800px at 0% 100%, rgba(106,24,168,.45), transparent 60%), ${C.deep}`, ink: '#fff', sub: '#d9cbe8', accent: '#c79af0', mark: markLight },
  purple: { bg: `radial-gradient(1000px 800px at 0% 0%, #9a4fd6, transparent 60%), linear-gradient(160deg,#7a22bf,#4f1080)`, ink: '#fff', sub: '#eadcf7', accent: '#fff', mark: markLight },
};

const page = (body, w, h, extraCss = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}${screenCss}
html,body{width:${w}px;height:${h}px}
.phone{background:#120d18;box-shadow:0 40px 90px rgba(31,10,51,.45), inset 0 0 0 2px #3a2d4a}
${extraCss}</style></head><body>${body}</body></html>`;

const headline = (t, head, sub, size) => `<div style="font-size:${size}px;font-weight:900;line-height:1.08;letter-spacing:-${size / 40}px;color:${t.ink}">${head}</div>
  <div style="margin-top:${size * 0.32}px;font-size:${size * 0.44}px;line-height:1.35;color:${t.sub};font-weight:600">${sub}</div>`;

const brand = (t, size) => `<div class="row" style="gap:${size * 0.38}px"><img src="${t.mark}" style="width:${size * 1.45}px;height:${size * 1.45}px"><span style="font-size:${size}px;font-weight:900;color:${t.ink};letter-spacing:-${size / 50}px">Dialect <span style="color:${t.accent}">Library</span></span></div>`;

const shot = (w, h, theme, scene, head, sub) => {
  const t = themes[theme];
  if (w < h) {
    return page(`<div style="width:${w}px;height:${h}px;background:${t.bg};position:relative;overflow:hidden">
      <div style="position:absolute;left:84px;right:84px;top:118px;text-align:center">${headline(t, head, sub, 74)}</div>
      <div style="position:absolute;left:50%;top:470px;transform:translateX(-50%)">${phone(scene, 640)}</div></div>`, w, h);
  }
  // Wide screens keep the phone at 62% of the height; squarer ones (foldables) cap it by the width so it clears the
  // words, and size the words by the same base.
  const pw = Math.round(Math.min(h * 0.62, w * 0.36));
  const base = Math.min(h, w * 0.5625);
  return page(`<div style="width:${w}px;height:${h}px;background:${t.bg};position:relative;overflow:hidden">
    <div style="position:absolute;left:${w * 0.08}px;width:${w * 0.44}px;top:50%;transform:translateY(-50%)">
      <div style="margin-bottom:${base * 0.05}px">${brand(t, base * 0.04)}</div>
      ${headline(t, head, sub, Math.round(base * 0.085))}</div>
    <div style="position:absolute;right:${w * 0.1}px;top:${h * 0.1}px">${phone(scene, pw)}</div></div>`, w, h);
};

// Android XR (16:9): the app as a floating panel in a room, tilted a little towards the viewer, with the panel's own
// move bar beneath it, as Android XR draws one.
const xrRoom = `radial-gradient(1400px 900px at 70% 35%, rgba(255,255,255,.16), transparent 60%), radial-gradient(1600px 900px at 15% 110%, rgba(168,102,224,.3), transparent 60%), linear-gradient(180deg,#22183a 0%,#2f2550 55%,#3b2f55 100%)`;
const xrShot = (w, h, scene, head, sub) => {
  const panelW = Math.round(h * 0.36), scale = panelW / 390, panelH = Math.round(844 * scale);
  return page(`<div style="width:${w}px;height:${h}px;background:${xrRoom};position:relative;overflow:hidden">
    <div style="position:absolute;left:0;right:0;bottom:0;height:${h * 0.26}px;background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.07))"></div>
    <div style="position:absolute;left:${w * 0.07}px;width:${w * 0.42}px;top:50%;transform:translateY(-50%)">
      <div style="margin-bottom:${h * 0.045}px">${brand(themes.deep, h * 0.034)}</div>
      ${headline(themes.deep, head, sub, Math.round(h * 0.07))}</div>
    <div style="position:absolute;right:${w * 0.12}px;top:${(h - panelH) / 2 - h * 0.03}px;perspective:${h * 2}px">
      <div style="transform:rotateY(-12deg);transform-origin:left center">
        <div style="width:${panelW}px;height:${panelH}px;border-radius:${28 * scale}px;overflow:hidden;box-shadow:0 ${h * 0.04}px ${h * 0.09}px rgba(0,0,0,.45), 0 0 0 ${2 * scale}px rgba(255,255,255,.25)">
          <div style="transform:scale(${scale});transform-origin:0 0;width:390px;height:844px"><div class="screen">${scenes[scene]()}</div></div></div>
        <div style="margin:${h * 0.018}px auto 0;width:${panelW * 0.18}px;height:${h * 0.008}px;border-radius:99px;background:rgba(255,255,255,.55)"></div>
      </div></div></div>`, w, h);
};

const shots = [
  ['light', 'home', 'Earn by speaking your dialect', 'Record the language you grew up with and earn Dial for it'],
  ['deep', 'train', 'Hold, speak, submit', 'A live noise check shows when the room is quiet enough'],
  ['light', 'start', 'Pick a task and start in seconds', 'Words, sentences and everyday conversations'],
  ['purple', 'recordings', 'Hear every recording and its score', 'Follow each take from review to scored'],
  ['light', 'earnings', 'Watch your earnings grow', 'Training and referral earnings, week by week'],
  ['deep', 'withdraw', 'Withdraw what you earn', 'To your bank in Nigeria or mobile money elsewhere, paid by our team'],
  ['light', 'licence', 'Your voice, licensed on your terms', 'Sign your contributor licence and share the certificate'],
  ['purple', 'ring', 'Everything one tap away', 'Tap the launcher for every part of the app'],
];

// App Store portrait screenshot: the words at the top, the iPhone below them, sized to the canvas.
const iosShot = (w, h, theme, scene, head, sub) => {
  const t = themes[theme];
  const size = Math.round(w * 0.066);
  const phoneTop = Math.round(h * 0.19), room = h - phoneTop - h * 0.035;
  const pw = Math.round(Math.min(w * 0.74, (room / (844 / 390 + 26 / 390))));
  return page(`<div style="width:${w}px;height:${h}px;background:${t.bg};position:relative;overflow:hidden">
    <div style="position:absolute;left:${w * 0.08}px;right:${w * 0.08}px;top:${h * 0.05}px;text-align:center">${headline(t, head, sub, size)}</div>
    <div style="position:absolute;left:50%;top:${phoneTop}px;transform:translateX(-50%)">${iphone(scene, pw)}</div></div>`, w, h);
};

// ---- Feature graphics, 1024 x 500-------------------------------------------------------------------------------

const featureCss = `.fg{width:1024px;height:500px;position:relative;overflow:hidden}`;
const features = [
  ['feature-graphic-1', `<div class="fg" style="background:${themes.deep.bg}">
    <div style="position:absolute;left:64px;top:104px;width:480px">${brand(themes.deep, 36)}
      <div style="margin-top:30px;font-size:48px;font-weight:900;line-height:1.06;color:#fff;letter-spacing:-1px">Earn by speaking your dialect</div>
      <div style="margin-top:16px;font-size:22px;color:#d9cbe8;font-weight:600">Record words and sentences in your own language.</div></div>
    <div style="position:absolute;right:76px;top:46px;transform:rotate(-6deg)">${phone('home', 300)}</div></div>`],
  ['feature-graphic-2', `<div class="fg" style="background:${themes.light.bg}">
    <div style="position:absolute;left:0;right:0;top:60px;display:flex;justify-content:center">${brand(themes.light, 34)}</div>
    <div style="position:absolute;left:0;right:0;top:144px;text-align:center;font-size:44px;font-weight:900;letter-spacing:-1px;color:${C.ink}">Your voice builds the dataset</div>
    <div style="position:absolute;left:90px;right:90px;top:262px;display:flex;justify-content:space-between">
      ${[['mic', 'Record'], ['chatbubbles', 'Converse'], ['ribbon', 'Get scored'], ['trending-up', 'Earn'], ['shield-checkmark', 'Licence'], ['wallet', 'Withdraw']]
        .map(([i, l]) => `<div style="display:flex;flex-direction:column;align-items:center;gap:12px"><div style="width:104px;height:104px;border-radius:30px;background:#fff;border:1px solid ${C.line};box-shadow:0 10px 26px rgba(79,16,128,.10);display:flex;align-items:center;justify-content:center"><div style="width:62px;height:62px;border-radius:19px;background:${C.accentSoft};display:flex;align-items:center;justify-content:center">${icon(i, 34, C.accent)}</div></div><span style="font-weight:800;font-size:19px">${l}</span></div>`).join('')}
    </div></div>`],
  ['feature-graphic-3', `<div class="fg" style="background:${themes.purple.bg}">
    <div style="position:absolute;left:64px;top:118px;width:470px">${brand(themes.purple, 34)}
      <div style="margin-top:28px;font-size:50px;font-weight:900;line-height:1.05;color:#fff;letter-spacing:-1px">Hold, speak, submit</div>
      <div style="margin-top:16px;font-size:22px;color:#eadcf7;font-weight:600">Every word in your dialect counts</div></div>
    <div style="position:absolute;right:120px;top:90px;width:320px;height:320px;display:flex;align-items:center;justify-content:center">
      ${[320, 250, 180].map((d, n) => `<div style="position:absolute;width:${d}px;height:${d}px;border-radius:50%;background:rgba(255,255,255,${[0.08, 0.12, 0.18][n]})"></div>`).join('')}
      <div style="position:relative;width:140px;height:140px;border-radius:70px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 18px 40px rgba(40,0,70,.35)">${icon('mic', 64, C.accent)}</div>
    </div></div>`],
];

const foldable = [[2160, 2160], [2160, 1620], [1200, 1920]];

// ---- Render --------------------------------------------------------------------------------------------------

// Which set: Google Play's (the default), the App Store's (--target=ios) or both (--target=all).
const target = (process.argv.find(a => a.startsWith('--target=')) ?? '--target=play').slice('--target='.length);
if (!['play', 'ios', 'all'].includes(target)) throw new Error(`Unknown --target=${target}: use play, ios or all.`);
const play = target !== 'ios', appStore = target !== 'play';

// App Store Connect's iPhone sizes, portrait.
const iosSizes = [['iphone-6.9in', 1320, 2868], ['iphone-6.5in', 1284, 2778]];
const playDirs = ['phone', 'tablet-7in', 'tablet-10in', 'chromebook', 'foldable', 'xr', 'feature-graphic'];

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
// Start each set from empty so images from an older run (or another app) never linger.
if (play) for (const dir of playDirs) { rmSync(join(out, dir), { recursive: true, force: true }); mkdirSync(join(out, dir), { recursive: true }); }
if (appStore) for (const [dir] of iosSizes) { rmSync(join(out, 'ios', dir), { recursive: true, force: true }); mkdirSync(join(out, 'ios', dir), { recursive: true }); }

const shoot = (html, w, h, target) => {
  const source = join(work, `${target.replace(/[\\/]/g, '_')}.html`);
  writeFileSync(source, html);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', `--window-size=${w},${h}`, `--screenshot=${join(out, target)}`, '--virtual-time-budget=4000', file(source)], { stdio: 'ignore' });
  if (!existsSync(join(out, target))) throw new Error(`Chrome did not write ${target}`);
  console.log(`${target}  ${w}x${h}`);
};

if (play) shots.forEach(([theme, scene, head, sub], n) => {
  const name = `${String(n + 1).padStart(2, '0')}-${scene}.png`;
  shoot(shot(1080, 1920, theme, scene, head, sub), 1080, 1920, `phone/${name}`);
  shoot(shot(1920, 1080, theme, scene, head, sub), 1920, 1080, `tablet-7in/${name}`);
  shoot(shot(2560, 1440, theme, scene, head, sub), 2560, 1440, `tablet-10in/${name}`);
  // Chromebooks: each side 1,080 to 7,680 px.
  shoot(shot(3840, 2160, theme, scene, head, sub), 3840, 2160, `chromebook/${name}`);
  // Foldables: each side 960 to 3,840 px; Play wants an unfolded 1:1, an unfolded 4:3 and the outer screen at 10:16.
  const [fw, fh] = foldable[n % foldable.length];
  shoot(shot(fw, fh, theme, scene, head, sub), fw, fh, `foldable/${name}`);
  // Android XR: 16:9, each side 720 to 7,680 px.
  shoot(xrShot(3840, 2160, scene, head, sub), 3840, 2160, `xr/${name}`);
});
if (play) for (const [name, body] of features) shoot(page(body, 1024, 500, featureCss), 1024, 500, `feature-graphic/${name}.png`);
if (appStore) {
  ios = true;
  shots.forEach(([theme, scene, head, sub], n) => {
    const name = `${String(n + 1).padStart(2, '0')}-${scene}.png`;
    for (const [dir, w, h] of iosSizes) shoot(iosShot(w, h, theme, scene, head, sub), w, h, `ios/${dir}/${name}`);
  });
  ios = false;
}
// Play's icon: 512 x 512, the app icon's mark (assets/icon.png) at three quarters of the width, centred on white, so
// it sits inside Play's rounded mask with room around it.
const playIcon = [
  'import sys',
  'from PIL import Image',
  'mark = Image.open(sys.argv[1]).convert("RGBA")',
  'mark = mark.crop(mark.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())',
  'side = 1536',
  'mark = mark.resize((side, round(mark.height * side / mark.width)), Image.LANCZOS)',
  'icon = Image.new("RGBA", (2048, 2048), "white")',
  'icon.alpha_composite(mark, ((2048 - mark.width) // 2, (2048 - mark.height) // 2))',
  'icon.convert("RGB").resize((512, 512), Image.LANCZOS).save(sys.argv[2])',
].join('\n');
if (play) {
  execFileSync('python', ['-c', playIcon, join(app, 'assets/icon.png'), join(out, 'icon-512.png')]);
  console.log('icon-512.png  512x512');
}
// Every image without transparency (Chrome sometimes keeps an alpha channel; Play's feature graphic refuses one).
const flatten = ['import glob, sys', 'from PIL import Image', 'for f in glob.glob(sys.argv[1] + "/**/*.png", recursive=True):', '    im = Image.open(f)', '    if im.mode != "RGB": im.convert("RGB").save(f)'].join('\n');
execFileSync('python', ['-c', flatten, out]);
rmSync(work, { recursive: true, force: true });
console.log(`Done: ${out}`);
