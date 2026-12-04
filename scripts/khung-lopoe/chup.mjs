// Chụp chuỗi ảnh khung điện thoại LOPOE: node chup.mjs <file p.json> <thư mục ra>
import { chromium } from "playwright";
import fs from "fs";
import yaml from "js-yaml";
const [, , fileP, out] = process.argv;
const ps = JSON.parse(fs.readFileSync(fileP, "utf8"));
fs.mkdirSync(out, { recursive: true });
// Bảng p của chuỗi khung là tiến trình CẢNH (mốc gốc 0,53–0,62 của đoạn 4 hoạt chất, xem MOC_CANH_AMP trong components/cuon-3d/phat-khung.ts).
// window.__p là tiến trình CUỘN (yaml nới đoạn amp-thanh-phan thành [a, b]) nên phải đổi ngược bằng pTuCanh, không thì khung sau mốc 0,53 lệch nhịp.
const amp = yaml.load(fs.readFileSync("data/thu-nghiem/lopoe-3d.yaml", "utf8")).khoi.find((k) => k.id === "amp-thanh-phan");
const A = amp?.a ?? 0.53, B = amp?.b ?? 0.62, MA = 0.53, MB = 0.62;
const pTuCanh = (pc) => (pc <= MA ? (pc * A) / MA : pc < MB ? A + ((pc - MA) * (B - A)) / (MB - MA) : Math.min(1, B + ((pc - MB) * (1 - B)) / (1 - MB)));
// KHUNG_URL: trang có khối #lopoe (mặc định /new-arrival; khi chiến dịch LOPOE đã hết hạn thì dùng trang chủ "/"). KHUNG_CHROME: đường dẫn Chromium nếu Playwright không tự tìm thấy.
const URL_TRANG = `http://localhost:3000${process.env.KHUNG_URL || "/new-arrival"}`;
const b = await chromium.launch({ executablePath: process.env.KHUNG_CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await ctx.newPage();
const loi = []; pg.on("pageerror", (e) => loi.push(e.message));
await pg.goto(`${URL_TRANG}${URL_TRANG.includes("?") ? "&" : "?"}ba-chieu=1`, { waitUntil: "load" });
await pg.addStyleTag({ content: "[data-mo-dau],[data-khoi],[data-nhom-nhan],[data-tien-trinh],header,nav,[data-toast]{visibility:hidden!important}" });
await pg.evaluate(() => { const s = document.querySelector("#lopoe"); scrollTo(0, s.getBoundingClientRect().top + scrollY + 10); });
await pg.waitForFunction(() => window.__vt !== undefined, null, { timeout: 60000 });
await pg.waitForTimeout(3000);
// #180: chuỗi ảnh xoay thân ampoule nạp lười; chờ đủ ảnh rồi mới chụp, không thì khung bị giữ ở ảnh gần nhất đã nạp
await pg.waitForFunction(() => { const x = window.__lopoeXoay; return !x || !x.bat || x.daNap >= x.so; }, null, { timeout: 120000 });
console.log("xoay", JSON.stringify(await pg.evaluate(() => window.__lopoeXoay ?? null)));
const cv = pg.locator("#lopoe canvas");
const nhan = [];
for (let i = 0; i < ps.length; i++) {
  await pg.evaluate((p) => { window.__p = p; window.__vt = undefined; }, pTuCanh(ps[i]));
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
