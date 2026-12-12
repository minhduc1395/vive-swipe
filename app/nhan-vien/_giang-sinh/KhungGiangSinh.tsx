import "./giang-sinh.css";
import { dangMuaGiangSinh, loiChucGiangSinh } from "./mua-le";

/** Số bông tuyết: ít để nhẹ máy, chỉ chạy transform và opacity. */
const BONG_TRONG_DAI = 10;
const BONG_NEN = 12;

/** Nơ ruy băng đỏ, tự vẽ (ý tưởng: ruy băng và nơ đỏ của mùa lễ). */
export function NoRuyBang({ className = "gs-no" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      <path d="M22.5 17c-3 5-6.5 11-10.5 16.5l6.2-2.3 2.8 4.3c.8-6.5 2.2-12.5 4.5-18z" fill="#8C1A26" />
      <path d="M25.5 17c3 5 6.5 11 10.5 16.5l-6.2-2.3-2.8 4.3c-.8-6.5-2.2-12.5-4.5-18z" fill="#8C1A26" />
      <path d="M23 14.5C17.5 5 7.5 1.5 4.2 6.2 1.2 10.5 5 18.5 23 17.5z" fill="#B3202E" />
      <path d="M25 14.5C30.5 5 40.5 1.5 43.8 6.2 46.8 10.5 43 18.5 25 17.5z" fill="#B3202E" />
      <path d="M21.5 15.2C16 9.5 10 7.5 7.8 9.8 6 11.8 9.5 15.2 21.5 16z" fill="#8C1A26" opacity=".55" />
      <path d="M26.5 15.2C32 9.5 38 7.5 40.2 9.8 42 11.8 38.5 15.2 26.5 16z" fill="#8C1A26" opacity=".55" />
      <rect x="19.5" y="11.5" width="9" height="9" rx="3" fill="#C8303F" />
      <path d="M21.5 13.5h5" stroke="#F1C9CD" strokeWidth="1" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

function NgoiSao() {
  return (
    <svg className="gs-sao" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 1.5c.9 5.3 3.2 7.6 8.5 8.5-5.3.9-7.6 3.2-8.5 8.5-.9-5.3-3.2-7.6-8.5-8.5 5.3-.9 7.6-3.2 8.5-8.5z"
        fill="currentColor"
      />
      <circle cx="19.5" cy="18.5" r="1.6" fill="currentColor" opacity=".8" />
      <circle cx="4.5" cy="19.5" r="1.1" fill="currentColor" opacity=".6" />
    </svg>
  );
}

/**
 * Khung mùa lễ bọc quanh khu nhân viên và quản trị: một dải lời chúc mảnh trên cùng, tuyết rất nhẹ.
 * Server component thuần, không có JS chạy ở trình duyệt. Ngoài mùa lễ thì trả lại nguyên trang.
 * Không che ô nhập, nút hay số liệu: dải nằm trên cùng và trôi đi khi cuộn, lớp tuyết không nhận chạm.
 */
export function KhungGiangSinh({ children }: { children: React.ReactNode }) {
  const bayGio = new Date();
  if (!dangMuaGiangSinh(bayGio)) return <>{children}</>;
  const loi = loiChucGiangSinh(bayGio);
  return (
    <div className="gs-khung" data-giang-sinh="bat">
      <div className="gs-dai" data-giang-sinh-dai>
        <span className="gs-tuyet" aria-hidden="true">
          {Array.from({ length: BONG_TRONG_DAI }, (_, i) => (
            <i key={i} className="gs-bong" />
          ))}
        </span>
        <NoRuyBang />
        <span className="gs-loi">
          <span className="gs-loi-chinh">{loi.chinh}</span>
          <span className="gs-loi-phu">{loi.phu}</span>
        </span>
        <NgoiSao />
      </div>
      <div className="gs-nen" aria-hidden="true">
        {Array.from({ length: BONG_NEN }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      {children}
    </div>
  );
}
