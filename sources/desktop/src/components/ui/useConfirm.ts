import { useEffect, useState } from "react";

/**
 * Nút hỏi lại một lần (vd. Xóa → "Bấm lần nữa"): `armed` bật ở lần bấm đầu, tự tắt sau 3,5 giây
 * hoặc khi một giá trị trong `resetOn` đổi.
 */
export default function useConfirm(resetOn: unknown[] = []) {
  const [armed, setArmed] = useState(false);
  useEffect(() => setArmed(false), resetOn);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(id);
  }, [armed]);
  return [armed, setArmed] as const;
}
