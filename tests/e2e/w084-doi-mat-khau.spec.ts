import { test, expect, datDaKhaoSat } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

async function datKhoang(context: BrowserContext, baseURL: string | undefined, ten: string) {
  const url = baseURL ?? "http://localhost:3000";
  const khoang = `${ten}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await context.addCookies([{ name: "vive_ca_dev_khoang", value: khoang, url }]);
}

async function dangNhap(page: Page, email: string) {
  await page.goto("/nhan-vien/ca");
  await page.locator("input#staff-email").fill(email);
  await page.locator("input#staff-password").fill("1234");
  await page.getByRole("button", { name: "Đăng nhập quầy" }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible({ timeout: 15_000 });
}

test.describe("W084 · Quản trị đặt lại mật khẩu & Quên mật khẩu ẩn", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    await datDaKhaoSat(page);
    await datKhoang(context, baseURL, "w084");
  });

  test("quản trị vào Cài đặt → Tài khoản nhân viên đặt lại được mật khẩu cho nhân viên khác", async ({ page }) => {
    await dangNhap(page, "admin@vive.vn");
    await page.goto("/nhan-vien/ca/quan-ly?tab=cai-dat");
    const khu = page.getByRole("region", { name: "Tài khoản nhân viên" });
    await expect(khu).toBeVisible({ timeout: 15_000 });
    await expect(khu.getByText("Tài khoản của bạn")).toBeVisible();

    await khu.getByRole("button", { name: "Đặt lại mật khẩu" }).first().click();
    const hop = page.getByRole("dialog", { name: /Đặt lại mật khẩu/ });
    await expect(hop).toBeVisible();

    await hop.getByLabel("Mật khẩu tạm mới").fill("tam12345");
    await hop.getByLabel("Nhập lại mật khẩu mới").fill("tam12345");
    await hop.getByRole("button", { name: "Xác nhận đặt lại" }).click();

    await expect(hop).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Đã đặt lại mật khẩu cho" })).toBeVisible();
  });
});
