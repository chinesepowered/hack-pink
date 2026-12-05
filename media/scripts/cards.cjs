// Renders transparent 1920x1080 caption cards with the app's fonts.
const { chromium } = require('playwright');
const fs = require('fs');
const FRED = 'data:font/ttf;base64,' + fs.readFileSync('/home/user/hack-pink/app/node_modules/@expo-google-fonts/fredoka/700Bold/Fredoka_700Bold.ttf').toString('base64');
const NUN = 'data:font/ttf;base64,' + fs.readFileSync('/home/user/hack-pink/app/node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf').toString('base64');
const css = `@font-face{font-family:F;src:url(${FRED})} @font-face{font-family:N;src:url(${NUN})}
html,body{margin:0;width:1920px;height:1080px;background:transparent;overflow:hidden}
.lower{position:absolute;left:0;right:0;bottom:110px;text-align:center}
.cap{display:inline-block;font-family:F;font-size:96px;color:#fff;padding:18px 54px;border-radius:999px;background:rgba(242,80,143,.82);box-shadow:0 12px 50px rgba(122,30,69,.35);letter-spacing:-1px}
.sub{display:block;margin-top:18px;font-family:N;font-size:40px;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.45)}
.logo{position:absolute;left:100px;top:230px;width:980px}
.logo h1{font-family:F;font-size:190px;line-height:1;margin:0;color:#F2508F;-webkit-text-stroke:10px #fff;paint-order:stroke fill;text-shadow:0 14px 50px rgba(214,58,120,.45)}
.logo p{font-family:F;font-size:58px;white-space:nowrap;margin:26px 0 0;color:#fff;text-shadow:0 4px 24px rgba(122,30,69,.65)}
.logo .pill{display:inline-block;margin-top:26px;font-family:N;font-size:34px;color:#7A1E45;background:rgba(255,255,255,.88);padding:12px 26px;border-radius:999px}
.spons{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-family:N;font-size:30px;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.5)}`;
const cards = {
  cap1: `<div class="lower"><span class="cap">Moving to San Francisco?</span></div>`,
  cap2: `<div class="lower"><span class="cap">Not every block is the same…</span></div>`,
  cap3: `<div class="lower"><span class="cap">Poo Peng checks the receipts</span><span class="sub">Real SFPD crime data · SF 311 poop reports · live local intel</span></div>`,
  cap4: `<div class="lower"><span class="cap">Find the neighborhood that fits you</span></div>`,
  end: `<div class="logo"><h1>Poo Peng</h1><p>Know the vibe before you move.</p><span class="pill">🚨 Crime stats · 💩 Poop Factor · 🔒 Private AI</span></div><div class="spons">Private AI by TrustedRouter · Live web data by context.dev · TiDB · Video: Runware Wan 3.0</div>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [name, html] of Object.entries(cards)) {
    await p.setContent(`<html><head><style>${css}</style></head><body>${html}</body></html>`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `raw/cards/${name}.png`, omitBackground: true });
  }
  await b.close();
  console.log('cards ok');
})();
