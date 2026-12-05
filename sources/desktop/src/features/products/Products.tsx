import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Ellipsis, PackagePlus, PanelLeftClose, PanelLeftOpen, PencilLine, Ruler, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconActionPrint } from "../../components/icons/ActionIcons";
import { INK } from "../../components/icons/BrandIcons";
import ExportMenu from "../../components/ui/ExportMenu";
import ListTitle from "../../components/ui/ListTitle";
import PageStatus from "../../components/ui/PageStatus";
import SearchBox from "../../components/ui/SearchBox";
import { exportTable } from "../../components/ui/tableExcel";
import { useToast } from "../../components/ui/Toast";
import ToolButton from "../../components/ui/ToolButton";
import TreeToggle from "../../components/ui/TreeToggle";
import useConfirm from "../../components/ui/useConfirm";
import useDismiss from "../../components/ui/useDismiss";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { suppliersApi } from "../partners/actions/partners";
import type { Supplier } from "../partners/lib/types";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType } from "../priceList/lib/types";
import { inspectPrinting, isDesktop, sendPrint } from "../printing/lib/printing";
import { card } from "../sales/components/ui";
import { markTagsPrinted, productGroupsApi, productsApi, unitsApi } from "./actions/catalog";
import GroupTree from "./components/GroupTree";
import ProductDialog from "./components/ProductDialog";
import ProductGroupDialog from "./components/ProductGroupDialog";
import ProductTable, { productExcelColumns } from "./components/ProductTable";
import UnitsDialog from "./components/UnitsDialog";
import { matches, subtree } from "./lib/catalog";
import type { Product, ProductGroup, ProductGroupInput, ProductInput, Unit } from "./lib/types";

/**
 * Danh mục hàng hóa.
 *   ┌ Nhóm hàng ─┐ ┌ Vàng tây › Nhẫn  [🔍 tìm kiếm] ──────── [Sửa] [Xóa] [Thêm HĐ nhập kho → Nhập hàng] [Mở rộng ▾] ┐
 *   │            │ │ table (check boxes, sticky totals)                                            │
 *   └ + ✎ 🗑 ────┘ └───────────────────────────────────────────────────────────────────────────────┘
 * Nhóm hàng dùng chung mọi chi nhánh; hàng thuộc riêng chi nhánh: bảng lọc theo chi nhánh đang chọn trên header.
 */
/** `onOpenReceipts`: mở trang Nhập hàng (lập hóa đơn nhập kho). */
export default function Products({ onOpenReceipts }: { onOpenReceipts?: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();
  const headerId = headerBranch?.id ?? null;

  const [groups, setGroups] = useState<ProductGroup[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [goldTypes, setGoldTypes] = useState<GoldType[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ product: Product } | null>(null);
  const [groupDialog, setGroupDialog] = useState<{ group: ProductGroup | null; parentId: string | null } | null>(null);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const [g, p, gt, u, s] = await Promise.all([
        productGroupsApi.list(),
        productsApi.list(),
        goldTypesApi.list(),
        unitsApi.list(),
        suppliersApi.list(),
      ]);
      setGroups(g);
      setProducts(p);
      setGoldTypes(gt);
      setUnits(u);
      setSuppliers(s);
      loaded.current = true;
      setStatus("ready");
    } catch (err) {
      if (loaded.current) toast.error(errorText(err, t));
      else {
        setLoadError(errorText(err, t));
        setStatus("error");
      }
    }
  }, [t, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (groupId && status === "ready" && !groups.some((g) => g.id === groupId)) setGroupId(null);
  }, [groups, groupId, status]);
  useEffect(() => setChecked(new Set()), [headerId, groupId, query]);
  const [confirmDelete, setConfirmDelete] = useConfirm([activeId, checked]);

  // Hàng của chi nhánh đang chọn, nhóm đang chọn (cả nhóm con) và khớp từ khóa.
  const rows = useMemo(() => {
    const ids = groupId ? subtree(groups, groupId) : null;
    return products.filter((p) => (!headerId || p.branchId === headerId) && (!ids || ids.has(p.groupId)) && matches(p, query));
  }, [products, groups, groupId, headerId, query]);

  // Nhóm đã có hàng (mọi chi nhánh): không nhận nhóm con.
  const withProducts = useMemo(() => new Set(products.map((p) => p.groupId)), [products]);

  // Dòng đã tích còn đang hiện: các nút hàng loạt dùng các dòng này.
  const picked = rows.filter((p) => checked.has(p.id));
  // Xuất "toàn bộ": mọi món của chi nhánh đang chọn trên header (bỏ qua nhóm và từ khóa).
  const branchProducts = useMemo(() => products.filter((p) => !headerId || p.branchId === headerId), [products, headerId]);
  const active = products.find((p) => p.id === activeId) ?? null;
  const toDelete = (picked.length ? picked : active ? [active] : []).filter((p) => p.status === "DRAFT");
  const usable = branches.filter((b) => b.active);
  const suggestBranch = usable.find((b) => b.id === headerId)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? null;
  const resetSelection = () => setChecked(new Set());

  /** Chạy một thao tác gọi API: báo lỗi bằng toast; trả về thành công hay không. */
  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(errorText(err, t));
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const printTags = async (items: Product[]) => {
    if (!items.length) return;
    if (!isDesktop()) {
      toast.warning(t("printing.tags.desktopOnly"));
      return;
    }
    setBusy(true);
    try {
      const environment = await inspectPrinting();
      if (!environment.template) {
        toast.warning(t("printing.tags.noTemplate"), { description: environment.directory });
        return;
      }
      const result = await sendPrint(environment, items, { suppliers, goldTypes });
      await markTagsPrinted(items.map((p) => p.id));
      toast.success(t("products.printed", { count: items.length }), {
        description: `${t("printing.tags.template", { template: result.template })} · ${t("printing.tags.csv", { path: result.csvPath })}`,
      });
      await load();
    } catch (err) {
      toast.error(t("printing.tags.failed"), {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };
  const onSave = async (input: ProductInput, more: boolean) => {
    if (!dialog) return;
    const saved = await productsApi.update(dialog.product.id, input);
    toast.success(t("products.saved"), { description: `${saved.code} · ${saved.name}` });
    setActiveId(saved.id);
    if (!more) setDialog(null);
    await load();
  };
  const remove = async () => {
    if (!toDelete.length) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    const items = toDelete;
    await run(
      async () => {
        for (const p of items) await productsApi.remove(p.id);
      },
      items.length === 1 ? t("common.deleted", { name: items[0].name }) : t("common.deletedMany", { count: items.length }),
    );
    resetSelection();
    if (activeId && items.some((p) => p.id === activeId)) setActiveId(null);
  };

  const saveGroup = async (input: ProductGroupInput) => {
    const editing = groupDialog?.group;
    const saved = editing ? await productGroupsApi.update(editing.id, input) : await productGroupsApi.create(input);
    toast.success(t(editing ? "common.groups.saved" : "common.groups.added", { name: saved.name }));
    setGroupDialog(null);
    setGroupId(saved.id);
    await load();
  };

  const selectGroup = useCallback((id: string | null) => {
    setGroupId(id);
    setChecked(new Set());
  }, []);

  if (status !== "ready") {
    return (
      <PageStatus
        status={status}
        error={loadError}
        onRetry={() => {
          setStatus("loading");
          void load();
        }}
      />
    );
  }

  const draftPicked = picked.length > 0 && toDelete.length < picked.length;

  return (
    <div className="flex h-full min-h-[600px] min-w-[1080px] gap-2.5 p-2.5">
      {treeOpen ? (
        <GroupTree
          groups={groups}
          withProducts={withProducts}
          selected={groupId}
          onSelect={selectGroup}
          onAdd={(parentId) => setGroupDialog({ group: null, parentId })}
          onEdit={(g) => setGroupDialog({ group: g, parentId: g.parentId })}
          onDelete={(id) => run(() => productGroupsApi.remove(id), t("common.groups.deleted"))}
          onHide={() => setTreeOpen(false)}
        />
      ) : (
        <TreeToggle label={t("products.groups")} onShow={() => setTreeOpen(true)} />
      )}

      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
        {/* title + actions */}
        <div className="flex shrink-0 items-center gap-1 border-b border-line py-2 pr-2 pl-4">
          <ListTitle title={t("products.list")} picked={picked.length} onUnpick={resetSelection} />

          {/* Search sits in the top bar, the only filter besides the group tree. */}
          <SearchBox value={query} onChange={setQuery} placeholder={t("products.search")} className="mr-auto ml-4 max-w-[360px]" />

          <ExportMenu
            checked={picked.length}
            total={branchProducts.length}
            onExport={(scope) => exportTable(t("products.list"), productExcelColumns(t, groups, units, goldTypes), scope === "checked" ? picked : branchProducts)}
          />
          <ToolButton onClick={() => active && setDialog({ product: active })} disabled={!active || busy} title={t("common.edit")}>
            <PencilLine size={16} />
            {t("common.edit")}
          </ToolButton>
          <ToolButton
            onClick={() => void remove()}
            disabled={!toDelete.length || busy}
            danger={confirmDelete}
            title={draftPicked ? t("products.deleteDraftOnly") : t("products.delete.hint")}
          >
            <Trash2 size={16} />
            {confirmDelete ? t("common.confirm") : t("common.delete")}
            {toDelete.length > 1 && <span className="text-xs tabular-nums opacity-80">({toDelete.length})</span>}
          </ToolButton>
          {/* Danh mục chỉ hiển thị hàng; thêm hàng mới qua hóa đơn nhập kho ở trang Nhập hàng. */}
          <button
            type="button"
            onClick={onOpenReceipts}
            disabled={!onOpenReceipts}
            title={t("products.receipt.hint")}
            className="ml-1 flex h-9 items-center gap-1.5 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-gold/50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
          >
            <PackagePlus size={17} />
            {t("products.receipt.add")}
          </button>
          <MoreMenu
            items={[
              {
                icon: <IconActionPrint size={16} ink={INK} />,
                label: t("products.printPicked"),
                count: picked.length,
                disabled: !picked.length || busy,
                onClick: () => printTags(picked),
              },
              {
                icon: <Ruler size={16} className="text-stone-600" />,
                label: t("products.units.title"),
                onClick: () => setUnitsOpen(true),
              },
              {
                icon: treeOpen ? <PanelLeftClose size={16} className="text-stone-500" /> : <PanelLeftOpen size={16} className="text-stone-500" />,
                label: t(treeOpen ? "products.groups.hide" : "products.groups.show"),
                onClick: () => setTreeOpen((o) => !o),
              },
            ]}
          />
        </div>

        <ProductTable
          rows={rows}
          groups={groups}
          goldTypes={goldTypes}
          units={units}
          checked={checked}
          onCheck={(id) => {
            setChecked((c) => {
              const n = new Set(c);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              return n;
            });
          }}
          onCheckAll={(on) => setChecked(on ? new Set(rows.map((p) => p.id)) : new Set())}
          activeId={activeId}
          onActivate={setActiveId}
          onOpen={(id) => {
            const product = products.find((p) => p.id === id);
            if (product) setDialog({ product });
          }}
        />
      </section>

      {dialog && (
        <ProductDialog
          branches={branches}
          groups={groups}
          goldTypes={goldTypes}
          units={units}
          suppliers={suppliers}
          products={products}
          product={dialog.product}
          defaultBranchId={suggestBranch}
          defaultGroupId={groupId}
          onSave={onSave}
          onClose={() => setDialog(null)}
        />
      )}
      {groupDialog && (
        <ProductGroupDialog
          groups={groups}
          withProducts={withProducts}
          goldTypes={goldTypes}
          group={groupDialog.group}
          defaultParentId={groupDialog.parentId}
          onSave={saveGroup}
          onClose={() => setGroupDialog(null)}
        />
      )}
      {unitsOpen && <UnitsDialog onChanged={() => void load()} onClose={() => setUnitsOpen(false)} />}
    </div>
  );
}

interface MoreItem {
  icon: ReactNode;
  label: string;
  count?: number;
  disabled?: boolean;
  onClick: () => void;
}

/** "Mở rộng": the less used actions, in a drop-down. */
function MoreMenu({ items }: { items: MoreItem[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("products.more")}
        title={t("products.more")}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 ${
          open ? "bg-ink text-paper" : "text-stone-700 hover:bg-ivory hover:text-ink"
        }`}
      >
        <Ellipsis size={17} />
        {/* Narrow windows: the dots alone. */}
        <span className="hidden min-[1400px]:inline">{t("products.more")}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul
          role="menu"
          className="animate-popover-in absolute top-full right-0 z-40 mt-1.5 w-64 origin-top-right overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-[0_24px_60px_-20px_rgb(19_41_75/0.5)]"
        >
          {items.map((it, i) => (
            <li key={i} role="none">
              <button
                type="button"
                role="menuitem"
                autoFocus={i === 0}
                disabled={it.disabled}
                onClick={() => {
                  it.onClick();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink outline-none hover:bg-ivory focus-visible:bg-ivory disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <span className="flex w-5 justify-center">{it.icon}</span>
                <span className="flex-1">{it.label}</span>
                {it.count !== undefined && it.count > 0 && <span className="text-xs text-stone-500 tabular-nums">{it.count}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
