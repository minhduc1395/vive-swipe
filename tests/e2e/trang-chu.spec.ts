import * as fs from "node:fs";
import * as path from "node:path";
import { test, expect, datDaKhaoSat } from "./fixtures";
import { HIEN_NEW_ARRIVAL } from "@/lib/dieu-huong";
import { DOANH_NGHIEP } from "@/lib/data";

// Trang chủ có khối WebGL: trên máy CI (đồ họa phần mềm) điều hướng sau khi cảnh 3D tải có thể chậm vài giây
const expectCham = expect.configure({ timeout: 15000 });

const CU_CHUAN_9_CO = [
  { name: "360x780", width: 360, height: 780 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "820x1180", width: 820, height: 1180 },
  { name: "1180x820", width: 1180, height: 820 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1920x1080", width: 1920, height: 1080 },
] as const;

test.describe("W050 · Trang chủ mới / theo landing v3", () => {
  test.beforeEach(async () => {
    test.setTimeout(180000); // khối LOPOE 3D: WebGL phần mềm trên máy CI biên dịch shader chậm
  });

  test("1. Trang chủ / mới đủ 6 khối + dải + footer + số liệu từ data/, /new-arrival còn nguyên, không lỗi console", async ({
    page,
  }) => {
    const loiConsole: string[] = [];
    page.on("pageerror", (err) => {
      if (!err.message.includes("due to access control checks")) {
        loiConsole.push(`pageerror: ${err.message}`);
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          !text.includes("supabase.e2e.test") &&
          !text.includes("due to access control checks")
        ) {
          loiConsole.push(`console.error: ${text}`);
        }
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expectCham(page).toHaveURL(/^http:\/\/[^/]+\/$/);

    await expect(page.getByRole("heading", { name: /VIVE/i, level: 1 })).toBeVisible();
    await expect(page.getByText("K-Beauty Experience").first()).toBeVisible();
    await expect(page.locator(".tc-v3 .dai")).toBeVisible();

    for (const selector of [
      "#cua-hang",
      "#lopoe",
      "#chon-loc",
      ".luoi",
      "#qua-lopoe",
      "#hang-combo",
      "#ghe-vive",
      "footer",
    ]) {
      await expect(page.locator(selector).first()).toBeVisible();
    }

    // DIR-040: ô lớn hiện mô tả (xem test 1b), giá và quà chỉ còn ở hàng trượt, lấy từ data/deals.yaml
    await expect(page.locator("#qua-lopoe")).toContainText("800K"); // QA-003: mốc hóa đơn 800K thay KM-08
    // 12/12: combo đợt 11/12–03/01 (MIND-CB1..3, LOPOE mua 2 tính tiền 1) + Uniura DC-05
    for (const gia of ["1150K", "1100K", "600K", "249K", "419K", "549K", "396K"]) {
      await expect(page.locator("#hang-combo .the-combo .gia", { hasText: gia })).toHaveCount(1);
    }
    await expect(page.locator("#hang-combo .the-combo .qua").first()).toContainText("Số lượng có hạn");
    await expect(page.locator("#hang-combo .the-combo")).toHaveCount(7);
    // Huy hiệu Hwahae gắn khối giải thưởng Ampoule, không còn "Winner" ở sữa rửa mặt
    await expect(page.locator('#lopoe [data-khoi="amp-giai-thuong"] img[alt*="Hwahae"]')).toHaveCount(1);
    await expect(page.locator("#lopoe")).not.toContainText("Winner");
    await expect(page.locator("#ghe-vive")).toContainText("10:00 – 21:00");

    // /new-arrival vẫn giữ nguyên landing chiến dịch LOPOE 3D (BOD 30/11: New Arrival tạm ẩn thì bỏ qua)
    if (HIEN_NEW_ARRIVAL) {
      await page.goto("/new-arrival");
      await expectCham(page).toHaveURL(/\/new-arrival/);
      await expect(page.getByRole("heading", { name: /LOPOE/i, level: 1 })).toBeVisible();
    }

    expect(loiConsole).toEqual([]);
  });

  test("1b. DIR-040: 8 ô lớn hiện đúng chữ mô tả, không giá/quà; hàng trượt giữ giá, quà và tên combo mới", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    // 12/12: combo đợt 14–29/11 đã bỏ, thay bằng combo đợt 11/12–03/01
    const CHU_O: Record<string, string> = {
      "combo-ruem": "Nước cân bằng + kem chống nắng nâng tông.",
      "lopoe-mua-2": "Sữa rửa mặt LOPOE Better Balance.Ampoule và kem dưỡng cũng mua 2 tính tiền 1.",
      "combo-jeeara": "Nước cân bằng + kem chống nắng.",
      repiel: "Làm dịu da nhạy cảm.",
      tiela: "Dưỡng thể nước hoa Tiela.",
      "combo-ruem-toc": "Cặp dầu gội và dầu xả 400ml.",
      lalarecipe: "Combo sáng da Vita C.",
      "deal-mat-na": "Mặt nạ thạch cấp ẩm nhanh",
    };
    for (const cu of ["combo-lopoe-bo3", "combo-lopoe-kem-amp", "deal-pdrn", "combo-vampire-glow", "combo-lopoe-2srm"]) {
      await expect(page.locator(`#${cu}`)).toHaveCount(0);
    }
    for (const [id, chu] of Object.entries(CHU_O)) {
      const o = page.locator(`#${id}`);
      await expect(o.locator(".hien > p").first()).toHaveText(chu);
      await expect(o.locator("p.dong-nho")).toHaveCount(0);
      expect(((await o.locator(".hien").first().innerText()).match(/\d[\d.]*\s?(K|đ)\b/g)) ?? []).toHaveLength(0);
    }
    await expect(page.locator("#combo-ruem h2")).toHaveText("Combo RUEM");

    // Thẻ trượt: trước 11/12 (ngày giả lập mặc định 25/11) combo đợt mới dẫn về danh mục nhãn, nên lấy mọi thẻ
    const truot = page.locator("#hang-combo a.the-combo");
    for (const gia of ["1150K", "1100K", "600K", "249K", "419K", "549K", "396K"]) {
      await expect(truot.locator(".gia", { hasText: gia }).first()).toHaveCount(1);
    }
    await expect(truot.filter({ hasText: "Dầu gội + Dầu xả 400ml" })).toHaveCount(1);
    await expect(truot.filter({ hasText: "JEEARA" })).toHaveCount(1);
    for (const cu of ["Bộ 3 LOPOE", "Glow Vitamin C", "Keo Ong Dưỡng Ẩm", "Vampire Glow", "Zombie", "PDRN"]) {
      await expect(truot.filter({ hasText: cu })).toHaveCount(0);
    }
  });

  test("2. Bấm từng nút trên dải khuyến mãi và khối 1–6 tới đúng URL (sap_co hiện toast)", async ({
    page,
  }) => {
    // Dải thông báo (#173) không còn nút: chỉ là chữ, không link
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator(".tc-v3 .dai a")).toHaveCount(0);

    await page.setViewportSize({ width: 1440, height: 900 });
    await datDaKhaoSat(page);

    // Khối 1: Ghé cửa hàng -> #ghe-vive cùng trang
    await page.goto("/");
    await page.locator('#cua-hang a:has-text("Ghé cửa hàng")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/#ghe-vive$/);

    // Khối 1: Xem sản phẩm -> /danh-muc
    await page.goto("/");
    await page.locator('#cua-hang a:has-text("Xem sản phẩm")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/danh-muc$/);

    // Khối 2: Mua -> /danh-muc?thuong-hieu=LOPOE
    await page.goto("/");
    await page.locator('#lopoe [data-mo-dau] a:has-text("Mua")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/danh-muc\?/);
    expect(new URL(page.url()).searchParams.get("thuong-hieu")).toBe("LOPOE");

    // Khối 2: Tìm hiểu thêm -> /new-arrival (BOD 30/11: New Arrival tạm ẩn thì nút này không có)
    await page.goto("/");
    if (HIEN_NEW_ARRIVAL) {
      await page.locator('#lopoe [data-mo-dau] a:has-text("Tìm hiểu thêm")').evaluate((el: HTMLElement) => el.click());
      await expectCham(page).toHaveURL(/\/new-arrival$/);
    } else {
      await expect(page.locator('#lopoe [data-mo-dau] a[href="/new-arrival"]')).toHaveCount(0);
    }

    // Khối 2 cuối đoạn 3D: Xem combo -> neo #lopoe-mua-2 (12/12: LOPOE mua 2 tính tiền 1)
    await page.goto("/");
    await page.locator('#lopoe [data-khoi="ket"] a:has-text("Xem combo")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/#lopoe-mua-2$/);

    // Hàng combo trượt: thẻ Uniura -> /deal?id=DC-05
    await page.goto("/");
    await page.locator('#hang-combo a.the-combo[href*="DC-05"]').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/deal\?id=DC-05/);

    // Khối 3: Logo thương hiệu Medicube và Rep!el
    await page.goto("/");
    await page.locator("#chon-loc").scrollIntoViewIfNeeded();
    const linkMedicube = page.locator('#chon-loc a[aria-label="Medicube"]');
    await expect(linkMedicube).toHaveAttribute("href", "/danh-muc?thuong-hieu=Medicube");
    await linkMedicube.evaluate((el: HTMLElement) => el.click()); // hàng logo đang chạy: bấm thẳng phần tử, không theo tọa độ
    await expectCham(page).toHaveURL(/\/danh-muc\?/);
    expect(new URL(page.url()).searchParams.get("thuong-hieu")).toBe("Medicube");

    await page.goto("/");
    await page.locator("#chon-loc").scrollIntoViewIfNeeded();
    const linkRepiel = page.locator('#chon-loc a[aria-label="Rep!el"]');
    await expect(linkRepiel).toHaveAttribute("href", "/danh-muc?thuong-hieu=Rep%21el");
    await linkRepiel.evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/danh-muc\?/);
    expect(new URL(page.url()).searchParams.get("thuong-hieu")).toBe("Rep!el");

    // Khối 4 Personal color: Tìm hiểu thêm -> /personal-color
    await page.goto("/");
    await page.locator('#personal-color a:has-text("Tìm hiểu thêm")').evaluate((el: HTMLElement) => el.click()); // WebKit cuộn mượt làm lệch tọa độ
    await expectCham(page).toHaveURL(/\/personal-color$/);

    // Khối 4 Check-in: Xem quà (sap_co) -> hiện toast, URL không đổi
    await page.goto("/");
    const nutXemQua = page.locator('#check-in button[data-sap-co="true"]');
    await expect(nutXemQua).toBeVisible();
    const toast = page.locator('[role="status"]');
    // Nút toast cần JS: bấm lại tới khi trang hydrate xong
    await expect(async () => {
      await nutXemQua.evaluate((el: HTMLElement) => el.click());
      await expect(toast).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20000 });
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(toast).toContainText("Tính năng sắp ra mắt");

    // Khối 4 Combo RUEM: trong đợt 11/12–03/01 -> /deal?id=MIND-CB2, trước đợt -> danh mục RUEM (#202)
    await page.goto("/");
    await expect(page.locator("#combo-ruem a.tc-btn")).toHaveAttribute(
      "href",
      /^\/(deal\?id=MIND-CB2|danh-muc\?thuong-hieu=RUEM)$/
    );

    // Khối 4 Mặt nạ Uniura: Xem deal -> /deal?id=DC-05
    await page.goto("/");
    await page.locator('#deal-mat-na a:has-text("Xem deal")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/deal\?/);
    expect(new URL(page.url()).searchParams.get("id")).toBe("DC-05");

    // Khối 5 Quà LOPOE: Xem deal -> /deal?id=BAC-HOA-DON (QA-003)
    await page.goto("/");
    await page.locator('#qua-lopoe a:has-text("Xem deal")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/deal\?/);
    expect(new URL(page.url()).searchParams.get("id")).toBe("BAC-HOA-DON");

    // Khối 6 Ghé VIVE: Chỉ đường (link ngoài đúng doanh_nghiep.ban_do + tab mới + noopener) và Giữ hàng -> /gio
    await page.goto("/");
    const nutChiDuong = page.locator('#ghe-vive a:has-text("Chỉ đường")');
    await expect(nutChiDuong).toHaveAttribute("href", DOANH_NGHIEP.ban_do!);
    await expect(nutChiDuong).toHaveAttribute("target", "_blank");
    const rel = await nutChiDuong.getAttribute("rel");
    expect(rel).toContain("noopener");

    await page.locator('#ghe-vive a:has-text("Giữ hàng")').evaluate((el: HTMLElement) => el.click());
    await expectCham(page).toHaveURL(/\/gio$/);
  });

  test("3. Hiệu ứng: 24 mảnh ghép, 16 logo chạy, LOPOE cuộn 3D và prefers-reduced-motion", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.locator("#ghep .manh")).toHaveCount(24);
    await expect(page.locator(".tuong-logo .nhom")).toHaveCount(2);
    await expect(page.locator(".tuong-logo .nhom").first().locator("a")).toHaveCount(16);

    // Khối LOPOE 3D: đoạn dính dài, có canvas; cuộn tới giữa rồi lên lại không lỗi
    const lopoe = page.locator("#lopoe");
    const cao = await lopoe.evaluate((el) => el.getBoundingClientRect().height);
    expect(cao).toBeGreaterThan(900 * 10);
    await expect(lopoe.locator("canvas")).toHaveCount(1);
    await lopoe.evaluate((el: HTMLElement) => window.scrollTo(0, el.offsetTop + el.offsetHeight * 0.4));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    expect(pageErrors).toEqual([]);

    // Giảm chuyển động: bản tĩnh, không canvas, đủ chữ
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#lopoe canvas")).toHaveCount(0);
    await expect(page.locator("#lopoe")).toContainText("pH 5.5");

    const anim = await page.locator(".tuong-logo .chay").evaluate((el) => {
      const cs = getComputedStyle(el);
      return { name: cs.animationName, duration: cs.animationDuration };
    });
    expect(anim.name === "none" || anim.duration === "0s").toBe(true);
  });

  test("4. Không cuộn ngang ở 9 cỡ màn hình và chụp ảnh 390, 820, 1440 vào test-results/screenshots/w050", async ({
    page,
  }) => {
    for (const vp of CU_CHUAN_9_CO) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      await page.waitForTimeout(150);
      const cuonNgang = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(
        cuonNgang,
        `Trang chủ / bị cuộn ngang ở ${vp.name} (${vp.width}x${vp.height})`
      ).toBe(false);
    }

    const dir = path.join(process.cwd(), "test-results", "screenshots", "w050");
    fs.mkdirSync(dir, { recursive: true });
    for (const moc of [
      { label: "390", width: 390, height: 844 },
      { label: "820", width: 820, height: 1180 },
      { label: "1440", width: 1440, height: 900 },
    ]) {
      await page.setViewportSize({ width: moc.width, height: moc.height });
      await page.goto("/");
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(dir, `${moc.label}_home.png`) });

      for (const idKhoi of [
        "#lopoe",
        "#chon-loc",
        "#personal-color",
        "#combo-ruem",
        "#qua-lopoe",
        "#hang-combo",
        "#ghe-vive",
      ]) {
        await page.locator(idKhoi).scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
      }
      // Trang dài hơn giới hạn ảnh chụp toàn trang (khối 3D 1500vh): chụp từng khối thay cho fullPage
      for (const idKhoi of ["#lopoe", "#lopoe-mua-2", "#hang-combo"]) {
        await page.locator(idKhoi).evaluate((el: HTMLElement) => el.scrollIntoView({ block: "start" }));
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(dir, `${moc.label}_${idKhoi.slice(1)}.png`),
        });
      }
    }
  });
});
