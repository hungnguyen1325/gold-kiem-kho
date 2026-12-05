import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "../../branches/lib/errors";

export interface AsyncData<T> {
  status: "loading" | "ready" | "error";
  data: T;
  error: string;
  reload: () => void;
}

/**
 * Tải dữ liệu cho một báo cáo. `deps` là các giá trị mà `load` dùng (chi nhánh, kỳ xem…):
 * khi chúng đổi, dữ liệu được tải lại và trang hiện trạng thái đang tải.
 */
export function useAsyncData<T>(initial: T, load: () => Promise<T>, deps: unknown[]): AsyncData<T> {
  const { t } = useTranslation();
  const initialRef = useRef(initial);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; data: T; error: string }>({
    status: "loading",
    data: initial,
    error: "",
  });
  const [nonce, setNonce] = useState(0);

  // `load` đã đóng gói đủ giá trị đầu vào; deps do nơi gọi khai báo.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, status: "loading", error: "" }));
    run().then(
      (data) => {
        if (alive) setState({ status: "ready", data, error: "" });
      },
      (err) => {
        if (alive) setState({ status: "error", data: initialRef.current, error: errorText(err, t) });
      },
    );
    return () => {
      alive = false;
    };
  }, [run, nonce, t]);

  return { ...state, reload: () => setNonce((n) => n + 1) };
}
