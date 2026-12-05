import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchBranches } from "../actions/branches";
import type { Branch } from "./types";

interface BranchContextValue {
  /** Chi nhánh đang hoạt động (có thể rỗng). */
  branches: Branch[];
  /** Chi nhánh đang chọn; null = tất cả chi nhánh (mặc định). */
  selected: Branch | null;
  /** Chọn theo id; null = tất cả chi nhánh. */
  select: (id: string | null) => void;
  /** Lần tải gần nhất bị lỗi. */
  error: boolean;
  reload: () => Promise<void>;
}

const BranchContext = createContext<BranchContextValue | null>(null);

/** Danh sách chi nhánh + chi nhánh đang làm việc, dùng chung cho mọi module trong phiên đăng nhập. */
export function BranchProvider({ children }: { children: ReactNode }) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    try {
      setBranches(await fetchBranches(true));
      setError(false);
    } catch {
      setError(true); // giữ danh sách cũ; "Tất cả chi nhánh" vẫn dùng được
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Chi nhánh đang chọn bị xóa / ngừng hoạt động: về "Tất cả chi nhánh".
  const selected = useMemo(() => branches.find((b) => b.id === selectedId) ?? null, [branches, selectedId]);

  const value = useMemo(
    () => ({ branches, selected, select: setSelectedId, error, reload }),
    [branches, selected, error, reload],
  );
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used inside <BranchProvider>");
  return ctx;
}
