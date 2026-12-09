"use client";

import { useState } from "react";

interface Props {
  anh: string[];
  video: string | null;
  ten: string;
  nhanKhongCoAnh: string;
  nhanVideo: string;
  nhanAnh: string;
}

export function ThuVienAnhQr({
  anh,
  video,
  ten,
  nhanKhongCoAnh,
  nhanVideo,
  nhanAnh,
}: Props) {
  const coNhieu = anh.length > 1 || (Boolean(video) && anh.length > 0);
  const [chonVideo, setChonVideo] = useState(false);
  const [chiSo, setChiSo] = useState(0);
  const anhHienTai = anh[chiSo] ?? anh[0] ?? null;

  return (
    <div className="w-full">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-vien bg-kem">
        {chonVideo && video ? (
          <video
            src={video}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          />
        ) : anhHienTai ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={anhHienTai}
            alt={ten}
            className="h-full w-full object-contain p-4"
          />
        ) : video ? (
          <video
            src={video}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm text-xam">
            {nhanKhongCoAnh}
          </div>
        )}
      </div>

      {coNhieu && (
        <div className="mt-3 flex flex-wrap gap-2">
          {anh.map((src, idx) => {
            const dangChon = !chonVideo && chiSo === idx;
            return (
              <button
                key={src}
                type="button"
                aria-label={`${nhanAnh} ${idx + 1}`}
                onClick={() => {
                  setChonVideo(false);
                  setChiSo(idx);
                }}
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center overflow-hidden rounded-xl border bg-kem p-1 transition-colors ${
                  dangChon
                    ? "border-den ring-1 ring-den"
                    : "border-vien hover:border-xam"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  className="h-10 w-10 object-contain"
                />
              </button>
            );
          })}
          {video && (
            <button
              type="button"
              onClick={() => setChonVideo(true)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                chonVideo
                  ? "border-den bg-den text-trang"
                  : "border-vien bg-kem text-den hover:border-xam"
              }`}
            >
              {nhanVideo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
