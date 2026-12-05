import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Coins, History, PencilLine, Plus, Trash2, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import AddButton from "../../components/ui/AddButton";
import { auditColumns, statusColumn } from "../../components/ui/columns";
import DataTable, { type Column } from "../../components/ui/DataTable";
import ListTitle from "../../components/ui/ListTitle";
import PageStatus from "../../components/ui/PageStatus";
import SearchBox from "../../components/ui/SearchBox";
import ToolButton from "../../components/ui/ToolButton";
import { useToast } from "../../components/ui/Toast";
import useConfirm from "../../components/ui/useConfirm";
import { errorText } from "../branches/lib/errors";
import { fmtDateTime, fold } from "../products/lib/catalog";
import { card } from "../sales/components/ui";
import { fmtMoney } from "../sales/lib/format";
import { goldTypesApi, updatePrices } from "./actions/goldTypes";
import GoldTypeDialog from "./components/GoldTypeDialog";
import PriceHistoryDialog from "./components/PriceHistoryDialog";
import PriceUpdateDialog from "./components/PriceUpdateDialog";
import { feedPriceBoard } from "./lib/feed";
import { PRICE_KEYS, type GoldType, type GoldTypeInput, type PriceBoardInput } from "./lib/types";

/**
 * Bảng giá vàng: mỗi tuổi vàng một dòng với giá mua / bán (lẻ, sỉ) đang áp dụng, đồng / chỉ.
 *   [Bảng giá vàng  🔍]  ────────── [Lịch sử giá] [Sửa] [Xóa] [+ Thêm tuổi vàng] [↗ Cập nhật giá]
 * Tuổi vàng dùng chung mọi chi nhánh. Đổi giá ghi thêm một dòng lịch sử, không sửa giá cũ.
 */
export default function PriceList() {
  const { t } = useTranslation();
  const toast = useToast();
  const [types, setTypes] = useState<GoldType[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ goldType: GoldType | null } | null>(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [history, setHistory] = useState<GoldType | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useConfirm([activeId]);

  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const list = await goldTypesApi.list();
      setTypes(list);
      feedPriceBoard(list);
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

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return types.filter((g) => !q || [g.code, g.name].some((s) => fold(s).includes(q)));
  }, [types, query]);
  const active = types.find((g) => g.id === activeId) ?? null;
  const lastUpdate = types.reduce<string | null>((m, g) => (g.price && (!m || g.price.effectiveAt > m) ? g.price.effectiveAt : m), null);

  const saveType = async (input: GoldTypeInput) => {
    const editing = dialog?.goldType;
    const saved = editing ? await goldTypesApi.update(editing.id, input) : await goldTypesApi.create(input);
    toast.success(t(editing ? "common.saved" : "common.added"), { description: `${saved.code} · ${saved.name}` });
    setDialog(null);
    setActiveId(saved.id);
    await load();
  };
  const savePrices = async (input: PriceBoardInput) => {
    await updatePrices(input);
    toast.success(t("priceList.update.done", { count: input.items.length }));
    setUpdateOpen(false);
    await load();
  };
  const remove = async () => {
    if (!active) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    setBusy(true);
    try {
      await goldTypesApi.remove(active.id);
      toast.success(t("common.deleted", { name: active.name }));
      setActiveId(null);
      await load();
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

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

  const money = (k: (typeof PRICE_KEYS)[number], strong: boolean): Column<GoldType> => ({
    key: k,
    header: t(`priceList.col.${k}`),
    width: 140,
    align: "right",
    sortValue: (g) => g.price?.[k],
    render: (g) => (g.price ? <span className={strong ? "font-semibold" : "text-stone-600"}>{fmtMoney(g.price[k])}</span> : <span className="text-stone-300">—</span>),
  });
  const columns: Column<GoldType>[] = [
    { key: "order", header: "#", width: 52, align: "center", sortValue: (g) => g.sortOrder, render: (g) => <span className="text-stone-400 tabular-nums">{g.sortOrder}</span> },
    { key: "code", header: t("common.code"), width: 100, sortValue: (g) => g.code, render: (g) => <span className="font-bold tracking-wide text-gold-deep">{g.code}</span> },
    { key: "name", header: t("common.name"), sortValue: (g) => g.name, render: (g) => <span className="font-medium">{g.name}</span>, title: (g) => g.name, minWidth: 140 },
    {
      key: "purity",
      header: t("priceList.col.purity"),
      width: 100,
      align: "right",
      sortValue: (g) => g.purity,
      render: (g) => <span className="tabular-nums">{g.purity.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</span>,
    },
    money("retailBuyPrice", true),
    money("retailSellPrice", true),
    money("wholesaleBuyPrice", false),
    money("wholesaleSellPrice", false),
    {
      key: "effectiveAt",
      header: t("priceList.col.effectiveAt"),
      width: 140,
      align: "center",
      sortValue: (g) => (g.price ? Date.parse(g.price.effectiveAt) : null),
      render: (g) => <span className="text-stone-500 tabular-nums">{g.price ? fmtDateTime(g.price.effectiveAt) : t("priceList.noPrice")}</span>,
    },
    { key: "priceBy", header: t("priceList.col.priceBy"), width: 140, sortValue: (g) => g.price?.createdBy, render: (g) => <span className="text-stone-600">{g.price?.createdBy}</span> },
    statusColumn<GoldType>(t),
    ...auditColumns<GoldType>(t),
  ];

  return (
    <div className="flex h-full min-h-[480px] min-w-[1080px] p-2.5">
      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
          <ListTitle
            path={[t("priceList.title")]}
            subtitle={lastUpdate ? t("priceList.subtitle", { count: rows.length, at: fmtDateTime(lastUpdate) }) : t("priceList.subtitleNone", { count: rows.length })}
            picked={0}
            onUnpick={() => undefined}
          />
          <SearchBox value={query} onChange={setQuery} placeholder={t("priceList.search")} className="mr-auto ml-4" />
          <ToolButton onClick={() => active && setHistory(active)} disabled={!active} title={t("priceList.history")}>
            <History size={16} />
            {t("priceList.history")}
          </ToolButton>
          <ToolButton onClick={() => active && setDialog({ goldType: active })} disabled={!active || busy} title={t("common.edit")}>
            <PencilLine size={16} />
            {t("common.edit")}
          </ToolButton>
          <ToolButton onClick={() => void remove()} disabled={!active || busy} danger={confirmDelete} title={t("common.delete")}>
            <Trash2 size={16} />
            {confirmDelete ? t("common.confirm") : t("common.delete")}
          </ToolButton>
          <ToolButton onClick={() => setDialog({ goldType: null })} disabled={busy} title={t("priceList.add")}>
            <Plus size={16} />
            {t("priceList.add")}
          </ToolButton>
          <AddButton onClick={() => setUpdateOpen(true)} disabled={busy || !types.some((g) => g.active)} icon={<TrendingUp size={17} strokeWidth={2.4} />}>
            {t("priceList.update")}
          </AddButton>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(g) => g.id}
          storageKey="priceList"
          activeId={activeId}
          onActivate={setActiveId}
          dimmed={(g) => !g.active}
          empty={{ icon: <Coins size={26} />, title: t("priceList.empty"), description: t("priceList.empty.desc") }}
        />
      </section>

      {dialog && <GoldTypeDialog goldType={dialog.goldType} onSave={saveType} onClose={() => setDialog(null)} />}
      {updateOpen && <PriceUpdateDialog types={types} onSave={savePrices} onClose={() => setUpdateOpen(false)} />}
      {history && <PriceHistoryDialog goldType={history} onClose={() => setHistory(null)} />}
    </div>
  );
}
