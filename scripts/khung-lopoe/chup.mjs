// Chụp chuỗi ảnh khung điện thoại LOPOE: node chup.mjs <file p.json> <thư mục ra>
import { chromium } from "playwright";
import fs from "fs";
const [, , fileP, out] = process.argv;
const ps = JSON.parse(fs.readFileSync(fileP, "utf8"));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await ctx.newPage();
const loi = []; pg.on("pageerror", (e) => loi.push(e.message));
await pg.goto("http://localhost:3000/new-arrival?ba-chieu=1", { waitUntil: "load" });
await pg.addStyleTag({ content: "[data-mo-dau],[data-khoi],[data-nhom-nhan],[data-tien-trinh],header,nav,[data-toast]{visibility:hidden!important}" });
await pg.evaluate(() => { const s = document.querySelector("#lopoe"); scrollTo(0, s.getBoundingClientRect().top + scrollY + 10); });
await pg.waitForFunction(() => window.__vt !== undefined, null, { timeout: 60000 });
await pg.waitForTimeout(3000);
const cv = pg.locator("#lopoe canvas");
const nhan = [];
for (let i = 0; i < ps.length; i++) {
  await pg.evaluate((p) => { window.__p = p; window.__vt = undefined; }, ps[i]);
  await pg.waitForFunction(() => window.__vt !== undefined);
  await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await pg.waitForTimeout(40);
  await cv.screenshot({ path: `${out}/${String(i).padStart(4, "0")}.png` });
  nhan.push(await pg.evaluate(() => window.__vt));
  if (i % 50 === 0) console.log(i, "/", ps.length);
}
fs.writeFileSync(`${out}/vt.json`, JSON.stringify(nhan));
console.log("loi", loi.slice(0, 3));
await b.close();
