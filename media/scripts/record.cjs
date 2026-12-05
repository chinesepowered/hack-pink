// Records each demo segment of the Poo Peng web build at phone size, timed to the narration.
// Usage: node record.cjs <baseUrl> <outDir> <durations.json> [onlySegment]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [, , BASE, OUT, DUR_FILE, ONLY] = process.argv;
const DUR = JSON.parse(fs.readFileSync(DUR_FILE, 'utf8')); // { s2_crime: 21.2, ... }
fs.mkdirSync(OUT, { recursive: true });

const W = 434, H = 940;
const wait = (p, ms) => p.waitForTimeout(ms);

async function tapMap(p, x, y) {
  await p.mouse.move(x, y, { steps: 8 });
  await p.mouse.down();
  await p.mouse.up();
}
const SHAPES = require('/home/user/hack-pink/app/assets/data/sf-shapes.json');
/** Tap a neighborhood by its label point (always inside its polygon), wherever the map is on screen. */
async function tapHood(p, id) {
  const svgs = p.locator('svg');
  const n = await svgs.count();
  let best = null;
  for (let i = 0; i < n; i++) {
    const bb = await svgs.nth(i).boundingBox();
    if (bb && (!best || bb.width * bb.height > best.width * best.height)) best = bb;
  }
  const h = SHAPES.hoods.find((x) => x.id === id);
  const [vx, vy, vw, vh] = SHAPES.viewBox;
  await tapMap(p, best.x + ((h.label[0] - vx) / vw) * best.width, best.y + ((h.label[1] - vy) / vh) * best.height);
}
async function smoothScroll(p, total, steps = 24, pause = 40) {
  await p.mouse.move(W / 2, H / 2);
  for (let i = 0; i < steps; i++) {
    await p.mouse.wheel(0, total / steps);
    await p.waitForTimeout(pause);
  }
}

const SEGMENTS = {
  async s1_hook(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await wait(p, 2500);
      await p.getByText('Poop Factor').first().click();
      await wait(p, 1800);
      await p.getByText('Crime').first().click();
      await wait(p, 4000);
    };
  },
  async s2_crime(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await p.getByText('Poop Factor').first().click();
      await wait(p, 300);
      await p.getByText('Crime').first().click(); // replays the light-up sweep
      await wait(p, 5200);
      await tapHood(p, 'mission');
      await wait(p, 4200);
      await smoothScroll(p, 330, 20, 50);
      await wait(p, 4500);
      await smoothScroll(p, -330, 16, 40);
      await wait(p, 3000);
    };
  },
  async s3_poop(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    await p.getByText('Poop Factor').first().click();
    await wait(p, 1200);
    return async () => {
      await wait(p, 2500);
      await tapHood(p, 'tenderloin');
      await wait(p, 3500);
      await p.getByText('Rate it').first().click();
      await wait(p, 1800);
      await p.getByText('Watch your step', { exact: true }).last().click();
      await wait(p, 900);
      await p.getByText('Open drug use').first().click();
      await wait(p, 400);
      await p.getByText('Poop on the sidewalk').first().click();
      await wait(p, 500);
      const box = p.getByPlaceholder(/What should someone moving here know/);
      await box.scrollIntoViewIfNeeded();
      await box.click();
      await p.keyboard.type('My neighbor Kevin at 455 Eddy St says lock your car. Hyde & Eddy is rough after 10pm.', { delay: 28 });
      await wait(p, 600);
      await p.getByText('Post anonymously').first().click();
      await p.getByText(/Posted anonymously|Held for a quick check/).first().waitFor({ timeout: 30000 });
      await wait(p, 6000);
    };
  },
  async s4_receipts(p) {
    await p.goto(`${BASE}/hood/mission`, { waitUntil: 'domcontentloaded' });
    await p.getByText('Poo Peng’s take').waitFor({ timeout: 120000 });
    await p.getByText(/murals|Mission|taco/i).nth(2).waitFor({ timeout: 60000 }).catch(() => {});
    await wait(p, 1500);
    return async () => {
      await wait(p, 1500);
      await smoothScroll(p, 520, 26, 45);
      await wait(p, 2600);
      await smoothScroll(p, 640, 26, 45);
      await wait(p, 3200);
      await smoothScroll(p, 640, 26, 45);
      await wait(p, 2800);
      await smoothScroll(p, 700, 26, 45);
      await wait(p, 3000);
    };
  },
  async s5_match(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await p.getByText('For me').first().click();
      await wait(p, 900);
      await p.getByText('Start →').first().click();
      await wait(p, 1200);
      for (const c of ['Safe walking at night', 'Food scene', 'Easy transit']) {
        await p.getByText(c).first().click();
        await wait(p, 350);
      }
      await p.getByText('I walk home late').first().click();
      await wait(p, 500);
      await p.getByText('Find my match').first().click();
      await p.getByText('Your top matches').first().waitFor({ timeout: 60000 });
      await wait(p, 1500);
      await smoothScroll(p, 420, 20, 40);
      await wait(p, 4000);
    };
  },
  async s6_private(p) {
    await p.goto(`${BASE}/trust`, { waitUntil: 'domcontentloaded' });
    await p.getByText('Live gateway check').waitFor({ timeout: 120000 });
    await p.getByText('Secure boot on').waitFor({ timeout: 30000 });
    return async () => {
      await wait(p, 2500);
      await smoothScroll(p, 380, 24, 60);
      await wait(p, 3500);
      await p.getByText('Check again').first().click();
      await wait(p, 3500);
      await smoothScroll(p, 520, 24, 60);
      await wait(p, 5000);
    };
  },
  // ---------- pitch cut (shorter, faster segments) ----------
  async p2_solution(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await wait(p, 3200);
      await p.getByText('Poop Factor').first().click();
      await wait(p, 3600);
      await p.getByText('For me').first().click();
      await wait(p, 3200);
    };
  },
  async p3_crime(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await p.getByText('Poop Factor').first().click();
      await wait(p, 250);
      await p.getByText('Crime').first().click();
      await wait(p, 3800);
      await tapHood(p, 'mission');
      await wait(p, 3600);
      await smoothScroll(p, 300, 18, 40);
      await wait(p, 2500);
    };
  },
  async p4_poop(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    await p.getByText('Poop Factor').first().click();
    await wait(p, 1500);
    return async () => {
      await wait(p, 1500);
      await tapHood(p, 'tenderloin');
      await wait(p, 2200);
      await p.getByText('Rate it').first().click();
      await wait(p, 1300);
      await p.getByText('Watch your step', { exact: true }).last().click();
      await wait(p, 500);
      await p.getByText('Poop on the sidewalk').first().click();
      await wait(p, 300);
      const box = p.getByPlaceholder(/What should someone moving here know/);
      await box.scrollIntoViewIfNeeded();
      await box.click();
      await p.keyboard.type('Kevin at 455 Eddy St says lock your car after 10pm.', { delay: 20 });
      await wait(p, 300);
      await p.getByText('Post anonymously').first().click();
      await p.getByText(/Posted anonymously|Held for a quick check/).first().waitFor({ timeout: 30000 });
      await wait(p, 3000);
    };
  },
  async p5_receipts(p) {
    await p.goto(`${BASE}/hood/mission`, { waitUntil: 'domcontentloaded' });
    await p.getByText('Poo Peng’s take').waitFor({ timeout: 120000 });
    await wait(p, 1500);
    return async () => {
      await wait(p, 600);
      await smoothScroll(p, 900, 22, 35);
      await wait(p, 1700);
      await smoothScroll(p, 640, 20, 35);
      await wait(p, 2200);
      await smoothScroll(p, 640, 20, 35);
      await wait(p, 1800);
      await smoothScroll(p, 650, 20, 35);
      await wait(p, 1200);
    };
  },
  async p6_match(p) {
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.getByText('SF neighborhood vibe check').waitFor({ timeout: 120000 });
    return async () => {
      await p.getByText('For me').first().click();
      await wait(p, 450);
      await p.getByText('Start →').first().click();
      await wait(p, 900);
      for (const c of ['Safe walking at night', 'Food scene', 'Easy transit']) {
        await p.getByText(c).first().click();
        await wait(p, 220);
      }
      await p.getByText('I walk home late').first().click();
      await wait(p, 250);
      await p.getByText('Find my match').first().click();
      await p.getByText('Your top matches').first().waitFor({ timeout: 60000 });
      await wait(p, 600);
      await smoothScroll(p, 430, 16, 30);
      await wait(p, 2500);
    };
  },
  async p7_private(p) {
    await p.goto(`${BASE}/trust`, { waitUntil: 'domcontentloaded' });
    await p.getByText('Live gateway check').waitFor({ timeout: 120000 });
    await p.getByText('Secure boot on').waitFor({ timeout: 30000 });
    return async () => {
      await wait(p, 2600);
      await smoothScroll(p, 210, 20, 50);
      await wait(p, 3200);
      await p.getByText('Check again').first().click();
      await wait(p, 4000);
    };
  },
};

(async () => {
  const browser = await chromium.launch();
  const meta = {};
  for (const [id, fn] of Object.entries(SEGMENTS)) {
    if (ONLY && id !== ONLY) continue;
    const ctx = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      recordVideo: { dir: path.join(OUT, "tmp"), size: { width: W, height: H } },
    });
    const p = await ctx.newPage();
    const t0 = Date.now();
    const act = await fn(p);
    const start = (Date.now() - t0) / 1000; // trim everything before the page was ready
    await act();
    const need = (DUR[id] ?? 10) + 1.2;
    const elapsed = (Date.now() - t0) / 1000 - start;
    if (elapsed < need) await p.waitForTimeout((need - elapsed) * 1000);
    const video = p.video();
    await ctx.close();
    const file = path.join(OUT, `${id}.webm`);
    await video.saveAs(file);
    meta[id] = { file, start: Math.round(start * 100) / 100, actionSeconds: Math.round(elapsed * 10) / 10 };
    console.log(id, JSON.stringify(meta[id]));
  }
  fs.writeFileSync(path.join(OUT, ONLY ? `meta_${ONLY}.json` : 'meta.json'), JSON.stringify(meta, null, 2));
  await browser.close();
})();
