import { useEffect, type RefObject } from "react";

/** While `open`, calls `onDismiss` on a pointer-down outside `ref` or on Escape. */
export default function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onDismiss();
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onDismiss();
    // Tài liệu chứa phần tử: hộp thoại có thể nằm trong cửa sổ riêng (DialogWindow).
    const doc = ref.current?.ownerDocument ?? document;
    doc.addEventListener("pointerdown", onPointerDown);
    doc.addEventListener("keydown", onKeyDown);
    return () => {
      doc.removeEventListener("pointerdown", onPointerDown);
      doc.removeEventListener("keydown", onKeyDown);
    };
  }, [ref, open, onDismiss]);
}
