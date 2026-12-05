import type { Product, ProductGroup } from "./types";

/** "04/12/2026" */
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
/** "04/12/2026 14:05" */
export const fmtDateTime = (iso: string) => `${fmtDate(iso)} ${new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

/** The group and every group under it. */
export function subtree(groups: ProductGroup[], id: string): Set<string> {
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

/** "Vàng tây › Nhẫn" */
export function groupPath(groups: ProductGroup[], id: string): string[] {
  const path: string[] = [];
  let g = groups.find((x) => x.id === id);
  while (g) {
    path.unshift(g.name);
    g = groups.find((x) => x.id === g!.parentId);
  }
  return path;
}

/** Nearest value up the group chain (the group's own, else its parent's…). */
export function inherited<K extends keyof ProductGroup>(groups: ProductGroup[], id: string, key: K): ProductGroup[K] | null {
  let g = groups.find((x) => x.id === id);
  while (g) {
    if (g[key] !== null && g[key] !== "") return g[key];
    g = groups.find((x) => x.id === g!.parentId);
  }
  return null;
}

/** Groups in tree order, with their depth (for indented selects). */
export function flatTree(groups: ProductGroup[]): { group: ProductGroup; depth: number }[] {
  const out: { group: ProductGroup; depth: number }[] = [];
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

/** Lower case without Vietnamese marks, so "nhan" finds "Nhẫn". */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

/** Code, sub-code, barcode or name contains the text ("LIKE"). */
export function matches(p: Product, query: string) {
  const q = fold(query.trim());
  return !q || [p.code, p.subCode ?? "", p.barcode, p.name].some((s) => fold(s).includes(q));
}

/**
 * Đầu mã hàng tự tạo (server tạo phần còn lại): chữ cái đầu mỗi từ trong tên nhóm (bỏ dấu, tối đa 4) + năm tháng yyMM,
 * vd. "Nhẫn trơn" tháng 12/2026 → "NT2612". Mã đủ 10 ký tự, phần sau là ký tự ngẫu nhiên.
 */
export function autoCodeHead(groupName: string, date = new Date()) {
  const initials = fold(groupName)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w[0].toUpperCase())
    .join("");
  return `${initials || "SP"}${String(date.getFullYear()).slice(2)}${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Next free code of a group: PREFIX-00001 style, after the highest number already used. */
export function nextCode(prefix: string, products: Pick<Product, "code">[]) {
  const re = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`, "i");
  let max = 0;
  let width = 5;
  for (const p of products) {
    const m = re.exec(p.code);
    if (m) {
      max = Math.max(max, Number(m[1]));
      width = Math.max(width, m[1].length);
    }
  }
  return `${prefix}-${String(max + 1).padStart(width, "0")}`;
}

export const fmtTransactionDate = (date: string, time?: string | null) => fmtDate(date) + (time ? " " + (time.length === 5 ? time + ":00" : time.slice(0, 8)) : "");
