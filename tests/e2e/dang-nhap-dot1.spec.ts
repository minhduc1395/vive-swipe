import { test, expect, datDaKhaoSat, MOCK_SESSION } from "./fixtures";
import type { Page } from "@playwright/test";
import { KHOA_GIO_HANG } from "@/lib/kho-luu-tru";

// Ảnh chụp 390px để đính PR (trước đây trỏ vào máy riêng của Antigravity, CI không ghi được).
const ARTIFACT_DIR = "test-results/w091-anh";
const MA_DUNG = "123456";
const CO_BAT = (process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL ?? "1") === "1";

async function caiDatAuthEmailRieng(page: Page, userId: string, accessToken: string) {
  let emailMoi = "";
  await page.route(
    (url) => url.pathname.includes("/auth/v1/"),
    async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const method = req.method();
      const json = (status: number, body: unknown) =>
        route.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify(body),
        });

      if (path.endsWith("/user") && method === "PUT") {
        emailMoi = (req.postDataJSON() as { email?: string }).email ?? "";
        return json(200, { ...MOCK_SESSION.user, new_email: emailMoi });
      }
      if (path.endsWith("/otp") && method === "POST") return json(200, {});
      if (path.endsWith("/verify") && method === "POST") {
        const body = req.postDataJSON() as {
          token?: string;
          email?: string;
        };
        if (body.token !== MA_DUNG) {
          return json(403, {
            code: 403,
            error_code: "otp_expired",
            msg: "Token has expired or is invalid",
          });
        }
        const user = {
          ...MOCK_SESSION.user,
          id: userId,
          email: body.email ?? emailMoi,
          is_anonymous: false,
          app_metadata: { provider: "email", providers: ["email"] },
        };
        return json(200, { ...MOCK_SESSION, access_token: accessToken, user });
      }
      if (path.endsWith("/logout")) return route.fulfill({ status: 204, body: "" });
      return route.fallback();
    }
  );
}

test.describe("W091 · Đăng nhập khách đợt 1", () => {
  test.skip(!CO_BAT, "Chạy khi NEXT_PUBLIC_DANG_NHAP_EMAIL=1");

  test.beforeEach(async ({ page }) => {
    await datDaKhaoSat(page);
  });

  test("1. Chưa đăng nhập vào /giu-hang thấy 'Đăng nhập để giữ hàng', không thấy form", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/quet");
    await page.evaluate((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify([{ loai: "san_pham", sanPhamId: "LOPOE-CF", soLuong: 1 }])
      );
    }, KHOA_GIO_HANG);

    await page.goto("/giu-hang");
    await expect(page.getByTestId("khoi-dang-nhap-giu-hang")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Đăng nhập để giữ hàng" })
    ).toBeVisible();
    await expect(page.locator("input#ten")).toHaveCount(0);
    await expect(page.locator("input#sdt")).toHaveCount(0);

    const linkDangNhap = page
      .getByTestId("khoi-dang-nhap-giu-hang")
      .getByRole("link", { name: "Đăng nhập" });
    await expect(linkDangNhap).toHaveAttribute(
      "href",
      "/dang-nhap?tiep=/giu-hang"
    );

    if (testInfo.project.name === "iphone-13") {
      await page.screenshot({
        path: `${ARTIFACT_DIR}/giu-hang-can-dang-nhap-390.png`,
      });
    }
  });

  test("2. Đăng nhập → đưa tới hồ sơ → điền thông tin → quay lại giữ hàng tự điền sẵn tên & SĐT", async ({
    page,
  }, testInfo) => {
    const uid = `w091-e2e-${testInfo.project.name}`;
    const token = `mock-user:${uid}`;
    const sdt = testInfo.project.name === "iphone-13" ? "0903111222" : "0903333444";
    const email = `khach.${testInfo.project.name}@gmail.com`;

    await caiDatAuthEmailRieng(page, uid, token);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/quet");
    await page.evaluate((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify([{ loai: "san_pham", sanPhamId: "LOPOE-CF", soLuong: 1 }])
      );
    }, KHOA_GIO_HANG);

    await page.goto("/giu-hang");
    await page
      .getByTestId("khoi-dang-nhap-giu-hang")
      .getByRole("link", { name: "Đăng nhập" })
      .click();
    await expect(page).toHaveURL(/\/dang-nhap\?tiep=(\/|%2F)giu-hang/);

    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByRole("button", { name: "Gửi mã" }).click();
    await page.getByLabel("Mã 6 số").fill(MA_DUNG);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

    // Thiếu hồ sơ -> đưa tới /tai-khoan/ho-so?tiep=/giu-hang
    await expect(page).toHaveURL(/\/tai-khoan\/ho-so\?tiep=%2Fgiu-hang/);
    await expect(
      page.getByRole("heading", { name: "Hồ sơ của bạn" })
    ).toBeVisible();

    if (testInfo.project.name === "iphone-13") {
      await page.screenshot({ path: `${ARTIFACT_DIR}/ho-so-390.png` });
    }

    await page.locator('input[name="ten"]').fill("Nguyễn Minh Anh");
    await page.locator('input[name="ngaySinh"]').fill("1998-05-20");
    await page.locator('input[name="sdt"]').fill(sdt);
    // Chưa tích đồng ý chính sách thì nút Lưu bị khoá (BOD 19/12)
    const nutLuu = page.getByRole("button", { name: "Lưu hồ sơ" });
    await expect(nutLuu).toBeDisabled();
    await page.locator('input[name="dongYChinhSach"]').check();
    await expect(nutLuu).toBeEnabled();
    await nutLuu.click();

    // Quay lại /giu-hang và tự điền sẵn tên + SĐT
    await expect(page).toHaveURL(/\/giu-hang$/);
    await expect(page.locator("input#ten")).toHaveValue("Nguyễn Minh Anh");
    await expect(page.locator("input#sdt")).toHaveValue(sdt);

    // Kiểm tra trang /tai-khoan hiện tên, ngày sinh và SĐT đã che
    await page.goto("/tai-khoan");
    await expect(page.getByTestId("ten-tai-khoan")).toHaveText("Nguyễn Minh Anh");
    await expect(page.getByTestId("ngay-sinh-tai-khoan")).toHaveText("20/05/1998");
    await expect(page.getByTestId("sdt-tai-khoan")).toHaveText(
      `******${sdt.slice(-4)}`
    );
    await expect(
      page.getByRole("link", { name: "Sửa hồ sơ" })
    ).toHaveAttribute("href", "/tai-khoan/ho-so");

    if (testInfo.project.name === "iphone-13") {
      await page.screenshot({ path: `${ARTIFACT_DIR}/tai-khoan-ho-so-390.png` });
    }
  });

  test("3 & 4. Chưa đăng nhập quẹt bình thường; thích lần đầu mời đăng nhập, bấm Để sau không hiện lại", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/quet");

    const nutThich = page.getByRole("button", { name: "Thích" }).first();
    await expect(nutThich).toBeVisible();

    // Thích lần 1 -> hiện lời mời nhẹ
    await nutThich.click();
    const loiMoi = page.getByTestId("moi-dang-nhap-khi-thich");
    await expect(loiMoi).toBeVisible();
    await expect(
      loiMoi.getByText("Đăng nhập để lưu món đã thích lâu dài")
    ).toBeVisible();

    if (testInfo.project.name === "iphone-13") {
      await page.screenshot({ path: `${ARTIFACT_DIR}/moi-dang-nhap-390.png` });
    }

    // Bấm "Để sau" để đóng
    await loiMoi.getByRole("button", { name: "Để sau", exact: true }).click();
    await expect(loiMoi).toHaveCount(0);

    // Chờ hiệu ứng bay thẻ lần 1 kết thúc (~400ms) rồi thích tiếp lần 2 -> không hiện lại, quẹt vẫn chạy bình thường
    await page.waitForTimeout(500);
    await nutThich.click();
    await expect(page.getByTestId("moi-dang-nhap-khi-thich")).toHaveCount(0);

    await expect
      .poll(async () => {
        const ds = await page.evaluate(() =>
          JSON.parse(window.localStorage.getItem("vive_da_thich") || "[]")
        );
        return ds.length;
      })
      .toBeGreaterThanOrEqual(2);
  });
});
