import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { SAN_PHAM, DEALS } from "../../lib/data";

export const MOCK_USER_ID = "mock-user-e2e-id";

export const MOCK_SESSION = {
  access_token: "mock-access-token-e2e",
  token_type: "bearer",
  expires_in: 3600,
  refresh_token: "mock-refresh-token-e2e",
  user: {
    id: MOCK_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "",
    app_metadata: { provider: "anonymous", providers: ["anonymous"] },
    user_metadata: {},
    created_at: "2026-11-18T00:00:00.000Z",
    updated_at: "2026-11-18T00:00:00.000Z",
    is_anonymous: true,
  },
};

export const MOCK_DEALS_SUPABASE = DEALS.map((d) => ({
  id: d.id,
  het_qua: d.het_qua ?? false,
  bat_dau: d.bat_dau,
  ket_thuc: d.ket_thuc,
  du_lieu: d,
}));

export interface LuotQuetRecord {
  khach_id: string;
  san_pham_id: string;
  hanh_dong: string;
  nguon?: string;
  tao_luc: string;
  vi_tri?: number;
}

export interface MockSupabaseOptions {
  chanRest?: boolean | (() => boolean);
  chanAuth?: boolean | (() => boolean);
  onInsertLuotQuet?: (records: LuotQuetRecord[]) => void;
}

/**
 * Đăng ký page.route chặn toàn bộ kết nối Supabase (cả auth và rest),
 * trả về dữ liệu mẫu có ảnh và session giả lập để E2E độc lập hoàn toàn với database thật.
 */
export async function caiDatMockSupabase(
  page: Page,
  options?: MockSupabaseOptions
) {
  await page.route(
    (url) =>
      url.hostname === "supabase.e2e.test" ||
      url.pathname.includes("/auth/v1") ||
      url.pathname.includes("/rest/v1"),
    async (route) => {
      const req = route.request();
      const url = req.url();
      const pathname = new URL(url).pathname;
      const method = req.method();

      // 1. Chặn Auth endpoints (/auth/v1/**)
      if (pathname.includes("/auth/v1")) {
        const isAuthBlocked =
          typeof options?.chanAuth === "function"
            ? options.chanAuth()
            : Boolean(options?.chanAuth);

        if (isAuthBlocked) {
          await route.abort("failed");
          return;
        }

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(MOCK_SESSION),
        });
        return;
      }

      // 2. Chặn REST endpoints (/rest/v1/**)
      if (pathname.includes("/rest/v1")) {
        const isRestBlocked =
          typeof options?.chanRest === "function"
            ? options.chanRest()
            : Boolean(options?.chanRest);

        if (isRestBlocked) {
          await route.abort("failed");
          return;
        }

        if (method === "GET") {
          if (pathname.includes("/san_pham")) {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify(SAN_PHAM),
            });
            return;
          }
          if (pathname.includes("/deal")) {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify(MOCK_DEALS_SUPABASE),
            });
            return;
          }
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([]),
          });
          return;
        }

        // POST / PATCH / PUT / DELETE (luot_quet, su_kien, khach...)
        if (pathname.includes("/luot_quet") && method === "POST") {
          try {
            const postData = req.postDataJSON();
            if (options?.onInsertLuotQuet && Array.isArray(postData)) {
              options.onInsertLuotQuet(postData as LuotQuetRecord[]);
            }
          } catch {
            // bỏ qua nếu parse lỗi
          }
        }

        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify([]),
        });
        return;
      }

      // Mặc định cho các endpoint khác trên host supabase giả lập
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
    }
  );
}

/**
 * Nhận biết WebGL vẽ bằng phần mềm (SwiftShader / llvmpipe / softpipe...), thường gặp ở CI.
 * Trả về tên renderer và cờ phanMem. Không đọc được renderer thì coi là phần mềm
 * (an toàn: chỉ ghi số, không assert ngưỡng hiệu năng).
 */
export async function doWebGl(page: Page): Promise<{ renderer: string; phanMem: boolean }> {
  return page.evaluate(() => {
    let renderer = "khong-doc-duoc";
    try {
      const gl = document.createElement("canvas").getContext("webgl") as WebGLRenderingContext | null;
      if (gl) {
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      }
    } catch {
      // bỏ qua
    }
    return { renderer, phanMem: renderer === "khong-doc-duoc" || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer) };
  });
}

export async function datDaKhaoSat(page: Page) {
  try {
    await page.context().addCookies([
      {
        name: "vive_da_khao_sat",
        value: "true",
        domain: "localhost",
        path: "/",
      },
    ]);
  } catch {
    // ignore
  }
  await page.addInitScript(() => {
    window.localStorage.setItem("vive_da_khao_sat", "true");
    document.cookie = "vive_da_khao_sat=true; path=/; max-age=2592000";
  });
}

export const test = base.extend<{ mockSupabase: void }>({
  mockSupabase: [
    async ({ page }, use) => {
      await caiDatMockSupabase(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect };

const CO_BAT_DANG_NHAP = (process.env.NEXT_PUBLIC_DANG_NHAP_EMAIL ?? "1") === "1";

/** W091: đăng nhập email (mock) + điền hồ sơ, để vào được /giu-hang khi bật cờ đăng nhập. */
export async function dangNhapHoSoGiuHang(page: Page, testInfo: TestInfo, sdt: string) {
  if (!CO_BAT_DANG_NHAP) return;
  const uid = `gh-${testInfo.project.name}-${sdt}`;
  await giaLapAuthEmail(page, uid, "gh@vive.vn");

  await page.goto("/dang-nhap");
  await page.getByRole("textbox", { name: "Email" }).fill("gh@vive.vn");
  await page.getByRole("button", { name: "Gửi mã" }).click();
  await page.getByLabel("Mã 6 số").fill("123456");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL(/\/tai-khoan(\/ho-so)?$/);
  if (page.url().endsWith("/tai-khoan/ho-so")) {
    await page.locator('input[name="ten"]').fill("Phan Minh Đức");
    await page.locator('input[name="ngaySinh"]').fill("1997-04-15");
    await page.locator('input[name="sdt"]').fill(sdt);
    await page.locator('input[name="dongYChinhSach"]').check();
    await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await page.waitForURL(/\/tai-khoan$/);
  }
}

/** BOD 18/12: thanh dưới khu nhân viên (điện thoại) — ô chính là link. */
export const oDuoiNv = (page: Page, ten: string) =>
  page.getByRole("navigation", { name: "Khu nhân viên" }).getByRole("link", { name: ten, exact: true });

/** Mở tấm "Thêm" của thanh dưới và bấm một mục (Lịch trực, Sổ tay, Quản lý, Giữ hàng, Đổi mật khẩu, Đăng xuất). */
export async function bamTrongThemNv(page: Page, ten: string, role: "button" | "link" = "button") {
  await page.getByRole("navigation", { name: "Khu nhân viên" }).getByRole("button", { name: "Thêm", exact: true }).click();
  await page.getByRole("dialog", { name: "Menu thêm Ca làm việc" }).getByRole(role, { name: ten, exact: true }).click();
}

/** Giả lập Supabase Auth email + mã 6 số (mã nào cũng đúng) cho người dùng `uid`. */
export async function giaLapAuthEmail(page: Page, uid: string, email: string) {
  const token = `mock-user:${uid}`;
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
        return json(200, { ...MOCK_SESSION.user, new_email: email });
      }
      if (path.endsWith("/otp") && method === "POST") return json(200, {});
      if (path.endsWith("/verify") && method === "POST") {
        return json(200, {
          ...MOCK_SESSION,
          access_token: token,
          user: {
            ...MOCK_SESSION.user,
            id: uid,
            email,
            is_anonymous: false,
            app_metadata: { provider: "email", providers: ["email"] },
          },
        });
      }
      if (path.endsWith("/logout")) return route.fulfill({ status: 204, body: "" });
      return route.fallback();
    }
  );
}
