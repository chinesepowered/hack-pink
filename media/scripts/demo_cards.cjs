// Renders 1920x1080 demo-video frames: pink background, phone bezel with a transparent rounded
// screen hole (the screen recording goes underneath), and a caption panel on the right.
const { chromium } = require('playwright');
const fs = require('fs');

const font = (p) => 'data:font/ttf;base64,' + fs.readFileSync(p).toString('base64');
const FRED = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/fredoka/700Bold/Fredoka_700Bold.ttf');
const NUN = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf');
const NUN5 = font('/home/user/hack-pink/app/node_modules/@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf');
const HIPPO = fs.readFileSync('/home/user/hack-pink/media/scripts/hippo.svg.part', 'utf8');

// Screen rect (must match compose step): recording scaled to 434x940 at (300,70)
const S = { x: 300, y: 70, w: 434, h: 940, r: 46 };
const B = { x: S.x - 16, y: S.y - 16, w: S.w + 32, h: S.h + 32, r: 62 };
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

const SEGS = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const css = `@font-face{font-family:F;src:url(${FRED})}@font-face{font-family:N;src:url(${NUN})}@font-face{font-family:M;src:url(${NUN5})}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:transparent}
.panel{position:absolute;left:860px;top:0;width:960px;height:1080px;display:flex;flex-direction:column;justify-content:center}
.brand{position:absolute;right:70px;top:54px;display:flex;align-items:center;gap:14px;font-family:F;font-size:44px;color:#D63A78}
.step{font-family:N;font-size:30px;color:#D63A78;letter-spacing:3px;text-transform:uppercase;margin-bottom:14px}
h1{font-family:F;font-size:92px;line-height:1.02;margin:0;color:#3D1428;letter-spacing:-1.5px}
p{font-family:M;font-size:40px;line-height:1.32;color:#7D5468;margin:26px 0 0;max-width:880px}
.badge{display:inline-block;margin-top:34px;font-family:N;font-size:30px;color:#fff;background:#F2508F;padding:14px 28px;border-radius:999px;box-shadow:0 10px 30px rgba(214,58,120,.3)}
.badge.mint{background:#1E8C6E}
.stat{display:flex;gap:18px;margin-top:30px}
.stat div{background:#fff;border-radius:28px;padding:18px 26px;box-shadow:0 10px 30px rgba(214,58,120,.12)}
.stat b{display:block;font-family:F;font-size:54px;color:#D63A78}
.stat span{font-family:N;font-size:24px;color:#7D5468}`;

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const seg of SEGS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" style="position:absolute;left:0;top:0">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF4F8"/><stop offset="1" stop-color="#FFD6E6"/></linearGradient>
        <pattern id="dots" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3" fill="#F2508F" opacity="0.07"/></pattern>
      </defs>
      <path fill-rule="evenodd" fill="url(#bg)" d="M0 0H1920V1080H0Z ${rr(S.x, S.y, S.w, S.h, S.r)}"/>
      <path fill-rule="evenodd" fill="url(#dots)" d="M0 0H1920V1080H0Z ${rr(B.x, B.y, B.w, B.h, B.r)}"/>
      <path fill-rule="evenodd" fill="#2B0F1E" d="${rr(B.x, B.y, B.w, B.h, B.r)} ${rr(S.x, S.y, S.w, S.h, S.r)}"/>
      <path fill="none" stroke="#5A2440" stroke-width="3" d="${rr(B.x + 2, B.y + 2, B.w - 4, B.h - 4, B.r - 2)}"/>
    </svg>`;
    const stats = (seg.stats ?? []).map((s) => `<div><b>${s[0]}</b><span>${s[1]}</span></div>`).join('');
    const html = `<html><head><style>${css}</style></head><body>${svg}
      <div class="brand"><svg width="64" height="64" viewBox="0 0 200 200">${HIPPO}</svg>Poo Peng</div>
      <div class="panel">
        <div class="step">${seg.step}</div>
        <h1>${seg.title}</h1>
        <p>${seg.text}</p>
        ${stats ? `<div class="stat">${stats}</div>` : ''}
        ${seg.badge ? `<div><span class="badge ${seg.badgeTone ?? ''}">${seg.badge}</span></div>` : ''}
      </div></body></html>`;
    await pg.setContent(html);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(120);
    await pg.screenshot({ path: `raw/cards/demo_${seg.id}.png`, omitBackground: true });
    console.log('card', seg.id);
  }
  await b.close();
})();
