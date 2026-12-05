// Pitch-video cards: problem, solution/feature phone frames (with chips), sponsors, captions. Writes raw/cards/pitch_*.png
const { chromium } = require('playwright');
const fs = require('fs');
const font = (p) => 'data:font/ttf;base64,' + fs.readFileSync(p).toString('base64');
const FRED = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/fredoka/700Bold/Fredoka_700Bold.ttf');
const NUN = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf');
const NUN7 = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf');
const HIPPO = fs.readFileSync('/home/user/hack-pink/media/scripts/hippo.svg.part', 'utf8');
const img = (p) => 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');

const S = { x: 300, y: 70, w: 434, h: 940, r: 46 };
const B = { x: S.x - 16, y: S.y - 16, w: S.w + 32, h: S.h + 32, r: 62 };
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

const base = `@font-face{font-family:F;src:url(${FRED})}@font-face{font-family:N;src:url(${NUN})}@font-face{font-family:M;src:url(${NUN7})}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:transparent}
.brand{position:absolute;right:70px;top:54px;display:flex;align-items:center;gap:14px;font-family:F;font-size:44px;color:#D63A78}
h1{font-family:F;margin:0;color:#3D1428;letter-spacing:-1.5px}
.step{font-family:N;font-size:30px;color:#D63A78;letter-spacing:3px;text-transform:uppercase;margin-bottom:14px}
.badge{display:inline-block;margin-top:30px;font-family:N;font-size:30px;color:#fff;background:#F2508F;padding:14px 28px;border-radius:999px;box-shadow:0 10px 30px rgba(214,58,120,.3)}
.badge.mint{background:#1E8C6E}
.chips{display:flex;flex-wrap:wrap;gap:14px;margin-top:28px;max-width:900px}
.chip{font-family:N;font-size:28px;color:#A82B5D;background:#fff;border:3px solid #FFC2D9;padding:12px 22px;border-radius:999px}
.stat{display:flex;gap:18px;margin-top:28px}
.stat div{background:#fff;border-radius:28px;padding:18px 26px;box-shadow:0 10px 30px rgba(214,58,120,.12)}
.stat b{display:block;font-family:F;font-size:54px;color:#D63A78}
.stat span{font-family:N;font-size:24px;color:#7D5468}
p.t{font-family:M;font-size:40px;line-height:1.32;color:#7D5468;margin:24px 0 0;max-width:880px}`;
const brand = `<div class="brand"><svg width="64" height="64" viewBox="0 0 200 200">${HIPPO}</svg>Poo Peng</div>`;
const phoneSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" style="position:absolute;left:0;top:0">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF4F8"/><stop offset="1" stop-color="#FFD6E6"/></linearGradient>
  <pattern id="dots" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3" fill="#F2508F" opacity="0.07"/></pattern></defs>
  <path fill-rule="evenodd" fill="url(#bg)" d="M0 0H1920V1080H0Z ${rr(S.x, S.y, S.w, S.h, S.r)}"/>
  <path fill-rule="evenodd" fill="url(#dots)" d="M0 0H1920V1080H0Z ${rr(B.x, B.y, B.w, B.h, B.r)}"/>
  <path fill-rule="evenodd" fill="#2B0F1E" d="${rr(B.x, B.y, B.w, B.h, B.r)} ${rr(S.x, S.y, S.w, S.h, S.r)}"/>
  <path fill="none" stroke="#5A2440" stroke-width="3" d="${rr(B.x + 2, B.y + 2, B.w - 4, B.h - 4, B.r - 2)}"/></svg>`;

const phone = (c) => `${phoneSvg}${brand}<div style="position:absolute;left:860px;top:0;width:960px;height:1080px;display:flex;flex-direction:column;justify-content:center">
  <div class="step">${c.step}</div><h1 style="font-size:92px;line-height:1.02">${c.title}</h1><p class="t">${c.text}</p>
  ${c.stats ? `<div class="stat">${c.stats.map((s) => `<div><b>${s[0]}</b><span>${s[1]}</span></div>`).join('')}</div>` : ''}
  ${c.chips ? `<div class="chips">${c.chips.map((x) => `<span class="chip">${x}</span>`).join('')}</div>` : ''}
  ${c.badge ? `<div><span class="badge ${c.tone ?? ''}">${c.badge}</span></div>` : ''}</div>`;

const CARDS = {
  pitch_cap_safe: `<div style="position:absolute;left:0;right:0;bottom:110px;text-align:center"><span style="display:inline-block;font-family:F;font-size:96px;color:#fff;padding:18px 54px;border-radius:999px;background:rgba(242,80,143,.82);box-shadow:0 12px 50px rgba(122,30,69,.35)">Which blocks are actually safe?</span></div>`,
  pitch_problem: `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#FFF4F8,#FFD6E6)"></div>${brand}
    <div style="position:absolute;left:120px;top:150px;width:940px">
      <div class="step">The problem</div>
      <h1 style="font-size:96px;line-height:1.02">Moving to SF means guessing which blocks are safe.</h1>
      ${[
        ['🗺️', 'Crime data is buried in city dashboards'],
        ['🧵', 'Advice is scattered across years-old Reddit threads'],
        ['🚫', '“Sketchy area” apps were accused of profiling people'],
      ].map(([e, t]) => `<div style="display:flex;align-items:center;gap:22px;margin-top:30px;background:#fff;border-radius:30px;padding:22px 30px;box-shadow:0 10px 30px rgba(214,58,120,.12)"><span style="font-size:52px">${e}</span><span style="font-family:M;font-size:38px;color:#3D1428">${t}</span></div>`).join('')}
    </div>
    <img src="${img('/home/user/hack-pink/media/raw/cards/stinky.jpg')}" style="position:absolute;right:120px;top:210px;width:620px;height:620px;object-fit:cover;border-radius:60px;border:14px solid #fff;box-shadow:0 30px 80px rgba(122,30,69,.25);transform:rotate(3deg)">`,
  pitch_p2_solution: phone({ step: 'The solution', title: 'Meet Poo Peng 🦛', text: 'A cute, honest vibe check for all 41 San Francisco neighborhoods.', chips: ['🚨 Official crime stats', '💩 Poop Factor from SF 311', '🧾 Live local intel', '🔒 Private AI sidekick'] }),
  pitch_p3_crime: phone({ step: 'Crime stats', title: '🚨 Real SFPD data', text: 'Last 90 days of incident reports, compared per resident and per km² — big neighborhoods aren’t punished for being big.', stats: [['10,324', 'incidents'], ['2,066', 'violent'], ['816', 'car break-ins']], badge: 'Official data · DataSF' }),
  pitch_p4_poop: phone({ step: 'Poop Factor', title: '💩 The Poop Factor', text: 'Every human-waste and needle report from SF 311, plus anonymous neighbor ratings.', stats: [['13,734', 'poop reports'], ['714', 'needle reports'], ['27×', 'Tenderloin vs median']], badge: 'Names, addresses & plates removed privately' }),
  pitch_p5_receipts: phone({ step: 'Receipts', title: '🧾 Every score shows its receipts', text: 'Live local intel for every neighborhood, scoped to its real boundary.', chips: ['Reddit threads', 'Google Maps spots', 'Local news'], badge: 'Live web data by context.dev' }),
  pitch_p6_match: phone({ step: 'Vibe match', title: '💖 Your private match', text: 'Scored from official data, explained by AI. What you type never touches our database.', chips: ['🌙 Safe walks home', '🍜 Food scene', '🚇 Near work'], badge: 'Private AI · TrustedRouter', tone: 'mint' }),
  pitch_p7_private: phone({ step: 'Verified private', title: '🛡️ Don’t trust us. Check.', text: 'Live hardware attestation: Google-signed, Intel TDX, debug off, secure boot, code hash matches the published release.', badge: 'qwen4-max · no-store floor · fails closed', tone: 'mint' }),
  pitch_sponsors: `<div style="position:absolute;inset:0;background:rgba(255,240,246,.88)"></div>${brand}
    <div style="position:absolute;left:0;right:0;top:80px;text-align:center"><div class="step">Powered by</div><h1 style="font-size:80px">Built with our sponsors</h1></div>
    <div style="position:absolute;left:150px;right:150px;top:285px;display:grid;grid-template-columns:1fr 1fr;gap:34px">
      ${[
        ['🔒', 'TrustedRouter', 'Private AI', 'qwen4-max through a hardware-attested gateway · no-store floor that fails closed · Decide API · live attestation check'],
        ['🌐', 'context.dev', 'Live web data', 'Reddit, Google Maps and News parsers for all 41 neighborhoods · spots filtered to each real boundary'],
        ['🚤', 'boat.dev', 'Research agents', 'One sandbox per neighborhood runs an AI research agent that writes a cited brief · keys stay out of the sandbox'],
        ['🎬', 'Runware', 'Trailer', 'Every trailer shot generated with Wan 3.0 — one consistent pink hippo across five scenes'],
      ].map(([e, n, r, t]) => `<div style="background:#fff;border-radius:36px;padding:30px 36px;box-shadow:0 20px 60px rgba(214,58,120,.18);display:flex;gap:26px;align-items:flex-start">
        <div style="font-size:64px;line-height:1">${e}</div>
        <div><div style="font-family:F;font-size:52px;color:#D63A78;line-height:1.05">${n}</div>
        <div style="font-family:N;font-size:28px;color:#3D1428;margin-top:6px">${r}</div><div style="font-family:M;font-size:26px;line-height:1.35;color:#7D5468;margin-top:12px">${t}</div></div></div>`).join('')}
    </div>`,
  pitch_end: `<div style="position:absolute;left:100px;top:230px;width:980px">
      <h1 style="font-family:F;font-size:190px;line-height:1;margin:0;color:#F2508F;-webkit-text-stroke:10px #fff;paint-order:stroke fill;text-shadow:0 14px 50px rgba(214,58,120,.45)">Poo Peng</h1>
      <p style="font-family:F;font-size:58px;margin:26px 0 0;color:#fff;white-space:nowrap;text-shadow:0 4px 24px rgba(122,30,69,.65)">Know the vibe before you move.</p>
      <span style="display:inline-block;margin-top:26px;font-family:N;font-size:34px;color:#7A1E45;background:rgba(255,255,255,.88);padding:12px 26px;border-radius:999px">🚨 Crime stats · 💩 Poop Factor · 🔒 Private AI</span>
    </div>
    <div style="position:absolute;left:0;right:0;bottom:46px;text-align:center;font-family:N;font-size:29px;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.5)">Private AI by TrustedRouter · Live web data by context.dev · Research agents on boat.dev · Video: Runware Wan 3.0</div>`,
};

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [name, html] of Object.entries(CARDS)) {
    await pg.setContent(`<html><head><style>${base}</style></head><body>${html}</body></html>`);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(150);
    await pg.screenshot({ path: `raw/cards/${name}.png`, omitBackground: true });
    console.log('card', name);
  }
  await b.close();
})();
