"use client";

import { useEffect, useRef, useState } from "react";

/** Hàng thẻ trượt ngang của trang chủ: biết đang ở đầu/cuối hàng và trượt 2 thẻ mỗi lần bấm mũi tên. */
/** `soThe`: số thẻ đang hiện; đổi thì gắn lại theo dõi (hàng có thể chỉ hiện sau khi tải dữ liệu). */
export function useTruotNgang(chonThe: string, soThe: number) {
  const hangRef = useRef<HTMLDivElement>(null);
  const [dau, setDau] = useState(true);
  const [cuoi, setCuoi] = useState(false);

  useEffect(() => {
    const el = hangRef.current;
    if (!el) return;
    const capNhat = () => {
      setDau(el.scrollLeft <= 4);
      setCuoi(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    };
    capNhat();
    el.addEventListener("scroll", capNhat, { passive: true });
    window.addEventListener("resize", capNhat);
    return () => {
      el.removeEventListener("scroll", capNhat);
      window.removeEventListener("resize", capNhat);
    };
  }, [soThe]);

  const truot = (huong: 1 | -1) => {
    const el = hangRef.current;
    if (!el) return;
    const the = el.querySelector<HTMLElement>(chonThe);
    const buoc = (the?.offsetWidth ?? 320) + 12;
    el.scrollBy({ left: huong * buoc * 2, behavior: "smooth" });
  };

  return { hangRef, dau, cuoi, truot };
}
