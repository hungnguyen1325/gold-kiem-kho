import type { BranchGroup } from "./types";

/** Id của nhóm và mọi nhóm con cháu. */
export function subtree(groups: BranchGroup[], id: string): Set<string> {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of groups) {
      if (g.parentId && ids.has(g.parentId) && !ids.has(g.id)) {
        ids.add(g.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Tên các nhóm từ gốc tới nhóm `id` (vd. ["Miền Nam", "TP.HCM"]). */
export function groupPath(groups: BranchGroup[], id: string | null): string[] {
  const path: string[] = [];
  let g = groups.find((x) => x.id === id);
  while (g) {
    path.unshift(g.name);
    g = groups.find((x) => x.id === g!.parentId);
  }
  return path;
}

/** Danh sách nhóm theo thứ tự cây (cha trước con), kèm độ sâu: dùng cho ô chọn nhóm. */
export function flattenTree(groups: BranchGroup[]): { group: BranchGroup; depth: number }[] {
  const out: { group: BranchGroup; depth: number }[] = [];
  const walk = (parentId: string | null, depth: number) =>
    groups
      .filter((g) => g.parentId === parentId)
      .forEach((g) => {
        out.push({ group: g, depth });
        walk(g.id, depth + 1);
      });
  walk(null, 0);
  return out;
}
