/**
 * Nén ảnh ở máy trước khi tải lên (#205): thu cạnh dài, JPEG, tới khi ≤ 300 KB.
 * Chỉ chạy trong trình duyệt. Trả data URL `data:image/jpeg;base64,...`.
 */
import { ANH_TOI_DA_BYTE } from "@/lib/ca/nhap-hang";

export async function nenAnh(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, hong) => {
      const i = new window.Image();
      i.onload = () => ok(i);
      i.onerror = () => hong(new Error("Không đọc được ảnh"));
      i.src = url;
    });
    let canh = 1280;
    for (let lan = 0; lan < 8; lan++) {
      const tl = Math.min(1, canh / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * tl));
      c.height = Math.max(1, Math.round(img.naturalHeight * tl));
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      const du = c.toDataURL("image/jpeg", lan < 4 ? 0.8 - lan * 0.1 : 0.5);
      if (((du.length - du.indexOf(",") - 1) * 3) / 4 <= ANH_TOI_DA_BYTE) return du;
      if (lan >= 3) canh = Math.round(canh * 0.75);
    }
    throw new Error("Ảnh quá lớn, chụp lại gần hơn");
  } finally {
    URL.revokeObjectURL(url);
  }
}
