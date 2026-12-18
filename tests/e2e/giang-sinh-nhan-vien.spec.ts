import { test, expect, datDaKhaoSat } from "./fixtures";
import { dangMuaGiangSinh } from "../../app/nhan-vien/_giang-sinh/mua-le";

/**
 * BOD 13/12: khu nhân viên và quản trị có dải Giáng sinh mảnh trên cùng, tự tắt sau 26/12/2026.
 * Trang trí không được che hay chặn thao tác: lớp tuyết không nhận chạm, không tràn ngang, vẫn đăng nhập và bấm tab được.
 */
const BAT = dangMuaGiangSinh();
const dai = "[data-giang-sinh-dai]";

test.describe("Giáng sinh khu nhân viên và quản trị", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(60_000);
    await datDaKhaoSat(page);
  });

  test("ngoài mùa lễ thì không có trang trí", async ({ page }) => {
    test.skip(BAT, "đang trong mùa lễ");
    await page.goto("/nhan-vien");
    await expect(page.locator("#staff-email")).toBeVisible();
    await expect(page.locator(dai)).toHaveCount(0);
    await expect(page.locator("[data-giang-sinh]")).toHaveCount(0);
  });

  test("nhân viên: dải mảnh trên cùng, không chặn đăng nhập và bấm tab", async ({ page }) => {
    test.skip(!BAT, "hết mùa lễ, trang trí đã tự tắt");
    await page.goto("/nhan-vien");
    await expect(page.locator("#staff-email")).toBeVisible();
    const oDai = page.locator(dai);
    await expect(oDai).toBeVisible();
    await expect(oDai).toContainText("Giáng sinh");
    const hop = (await oDai.boundingBox())!;
    expect(hop.y).toBeLessThan(2);
    expect(hop.height).toBeLessThanOrEqual(48);
    // Nơ trên thẻ đăng nhập và tuyết nền chỉ là trang trí: không nhận chạm
    const the = page.locator("[data-the-dang-nhap]");
    await expect(the).toBeVisible();
    expect(await the.evaluate((el) => getComputedStyle(el, "::before").pointerEvents)).toBe("none");
    expect(await page.locator(".gs-nen").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    expect(await page.locator(".gs-tuyet").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    // Thêm dải không sinh thanh cuộn thừa: khung trang bên dưới bỏ min-h-dvh, chỉ lấp phần còn lại
    const minCao = await page.evaluate(() =>
      [...document.querySelectorAll(".gs-khung > :not(.gs-dai):not(.gs-nen)")].map((el) => getComputedStyle(el).minHeight),
    );
    expect(minCao.length).toBeGreaterThan(0);
    for (const m of minCao) expect(["0px", "auto"]).toContain(m);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
    await page.screenshot({ path: test.info().outputPath("dang-nhap.png") });

    // Đăng nhập và bấm tab như thường (Playwright sẽ báo lỗi nếu có lớp nào che nút)
    await page.locator("#staff-email").fill("booth@vive.vn");
    await page.locator("#staff-password").fill("1234");
    await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
    await expect(page).toHaveURL(/tab=thong-bao$/);
    // BOD 18/12: điện thoại dùng thanh dưới; dải lễ ở trên không che thanh dưới
    const tab = page.getByRole("navigation", { name: "Khu nhân viên" });
    await expect(tab).toBeVisible();
    await expect(page.locator(dai)).toBeVisible();
    const oHang = (await tab.boundingBox())!;
    const oDai2 = (await page.locator(dai).boundingBox())!;
    expect(oDai2.y + oDai2.height).toBeLessThanOrEqual(oHang.y);
    // Tuyết nền chỉ có ở màn đăng nhập, không chạy trên màn làm việc
    await expect(page.locator(".gs-nen")).toBeHidden();
    await page.screenshot({ path: test.info().outputPath("thong-bao.png") });
    await tab.getByRole("link", { name: "Ca trực" }).click();
    await expect(tab.getByRole("link", { name: "Ca trực" })).toHaveAttribute("aria-current", "page");
    await expect(page.locator(dai)).toBeVisible();
    await tab.getByRole("link", { name: "Khuyến mãi" }).click();
    await expect(page).toHaveURL(/\/nhan-vien\/khuyen-mai$/);
    await expect(page.locator(dai)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
  });

  test("quản trị: cũng có dải, form xác thực vẫn dùng được", async ({ page }) => {
    test.skip(!BAT, "hết mùa lễ, trang trí đã tự tắt");
    await page.goto("/quan-tri");
    await expect(page.locator("#admin-email")).toBeVisible();
    await expect(page.locator(dai)).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    await page.locator("#admin-email").fill("admin@vive.vn");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
  });

  test("người tắt chuyển động: tuyết đứng yên, tuyết nền ẩn", async ({ page }) => {
    test.skip(!BAT, "hết mùa lễ, trang trí đã tự tắt");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/nhan-vien");
    await expect(page.locator(dai)).toBeVisible();
    await expect(page.locator(".gs-nen")).toBeHidden();
    const ten = await page.locator(".gs-bong").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(ten).toBe("none");
  });
});
