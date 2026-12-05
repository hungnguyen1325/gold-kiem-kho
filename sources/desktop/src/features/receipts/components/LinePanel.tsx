import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { CornerDownLeft, Copy, Loader2, Minus, Plus, RotateCcw, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "../../../components/ui/Toast";
import type { GoldType } from "../../priceList/lib/types";
import { autoCodeHead, flatTree, inherited } from "../../products/lib/catalog";
import type { ProductGroup, Unit } from "../../products/lib/types";
import NumberInput from "../../sales/components/NumberInput";
import { card, inputBase, selectBase } from "../../sales/components/ui";
import { fmtExact, fmtWeight } from "../../sales/lib/format";
import { capitalOf, goldOf } from "../lib/receipt";
import type { LineDraft } from "../lib/types";

interface LinePanelProps {
  draft: LineDraft;
  onDraft: (draft: LineDraft) => void;
  /** Đang sửa một dòng đã có trong phiếu (nút chính thành "Cập nhật dòng", không có số lượng). */
  editing: boolean;
  /** Các dòng khác của phiếu: báo trùng mã hàng / mã vạch ngay trên màn hình. */
  others: LineDraft[];
  /** Số món còn thêm được vào phiếu (tối đa 500 món một phiếu). */
  room: number;
  groups: ProductGroup[];
  goldTypes: GoldType[];
  units: Unit[];
  /** Chỉ gọi khi dòng hợp lệ. `qty` > 1: thêm từng ấy món giống nhau, mã hàng và mã vạch tự tạo riêng từng món. */
  onSubmit: (qty: number) => void;
  onReset: () => void;
  /** Đang xin cấp mã: khóa nút thêm. */
  busy: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
}

const CODE_RE = /^[A-Za-z0-9_.-]*$/;
/** Ô bắt buộc: nền xanh lá nhạt. */
const must = "bg-emerald-50! border-emerald-200!";
const bad = "border-red-400! bg-red-50! focus:ring-red-200!";
/** Ô tự tính (chỉ hiện). */
const out = "flex h-8 items-center justify-end rounded-md border border-dashed border-line bg-ivory/60 px-2.5 text-sm font-semibold text-ink tabular-nums";
const box = `${inputBase} h-8!`;
const pick = `${selectBase} h-8!`;

/**
 * Panel nhập món hàng, chạy ngang dưới bảng (thay cho ô quét mã của Mua bán).
 * Các cột đi theo thứ tự nhập một món, Tab đi từ trái sang phải:
 *   ┌ HÀNG HÓA ──────────────────────────┐┌ TRỌNG LƯỢNG ┐┌ GIÁ BÁN ──┐┌ GIÁ VỐN ──────────┐┌ SỐ LƯỢNG ────┐
 *   │ Nhóm hàng*          Tuổi*   ĐVT*   ││ Tổng TLG*   ││ Tiền công ││ Giá mua           ││ [−]  1  [+]  │
 *   │ Tên hàng*           Tên trên HĐ    ││ TLG đá      ││ Tiền đá   ││ Công gốc  Đá gốc  ││ Thêm vào phiếu│
 *   │ Mã hàng  Mã vạch  Mã phụ  Ghi chú  ││ = TLG vàng  ││ Giá bán   ││ = Tiền vốn        ││ Làm mới       │
 *   └────────────────────────────────────┘└─────────────┘└───────────┘└───────────────────┘└───────────────┘
 * Enter ở bất kỳ ô nào = thêm vào phiếu (hoặc cập nhật dòng đang sửa).
 */
export default function LinePanel({ draft: d, onDraft, editing, others, room, groups, goldTypes, units, onSubmit, onReset, busy, nameRef }: LinePanelProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [qty, setQty] = useState(1);
  // Món mới / dòng khác: chưa báo lỗi cho tới khi bấm thêm; số lượng về 1.
  useEffect(() => {
    setSubmitted(false);
    setQty(1);
  }, [d.key]);

  const set = <K extends keyof LineDraft>(k: K, v: LineDraft[K]) => onDraft({ ...d, [k]: v });
  const typeOptions = goldTypes.filter((g) => g.active || g.id === d.goldTypeId);
  const unitOptions = units.filter((u) => u.active || u.id === d.unitId);
  const gold = goldOf(d);
  const many = !editing && qty > 1;
  // Nhiều bản sao: mỗi món một mã riêng nên mã hàng / mã vạch luôn để server tự tạo.
  const code = many ? "" : d.code.trim().toUpperCase();
  const barcode = many ? "" : d.barcode.trim();

  const errors = {
    groupId: !d.groupId ? t("products.dialog.groupRequired") : null,
    goldTypeId: !d.goldTypeId ? t("products.dialog.goldTypeRequired") : null,
    unitId: !d.unitId ? t("products.dialog.unitRequired") : null,
    name: !d.name.trim() ? t("products.dialog.nameRequired") : null,
    code: !CODE_RE.test(code)
      ? t("common.codeInvalid")
      : code && others.some((o) => o.code.trim().toUpperCase() === code)
        ? t("receipts.line.dupCode", { code })
        : null,
    barcode: barcode && others.some((o) => o.barcode.trim() === barcode) ? t("receipts.line.dupBarcode", { code: barcode }) : null,
    totalWeight: d.totalWeight <= 0 ? t("products.dialog.weightRequired") : null,
    stoneWeight: d.stoneWeight >= d.totalWeight && d.totalWeight > 0 ? t("receipts.line.stoneTooHeavy") : null,
    qty: editing ? null : qty < 1 ? t("receipts.panel.qtyRequired") : qty > room ? t("receipts.line.tooMany", { count: Math.max(room, 0) }) : null,
  };
  type Key = keyof typeof errors;
  const cls = (k: Key, base: string, required = false) => `${base} ${submitted && errors[k] ? bad : required ? must : ""}`;

  const submit = () => {
    setSubmitted(true);
    // Ô lỗi tô đỏ; lời nhắn qua toast.
    const first = Object.values(errors).find(Boolean);
    if (first) return toast.warning(first);
    onSubmit(editing ? 1 : qty);
  };

  const onGroup = (groupId: string) => {
    const preferred = groupId ? inherited(groups, groupId, "defaultGoldTypeId") : null;
    const goldTypeId = goldTypes.find((g) => g.id === preferred && g.active)?.id ?? d.goldTypeId;
    onDraft({ ...d, groupId, goldTypeId });
  };

  const groupName = groups.find((g) => g.id === d.groupId)?.name ?? "";
  const codeHead = groupName ? `${autoCodeHead(groupName)}…` : t("receipts.panel.autoShort");

  return (
    <form
      aria-label={t("receipts.panel.title")}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`${card} grid shrink-0 grid-cols-[minmax(340px,2.6fr)_minmax(118px,0.85fr)_minmax(124px,0.9fr)_minmax(210px,1.45fr)_164px] px-3 pt-2 pb-2.5`}
    >
      {/* 1 · món hàng là gì */}
      <Col title={t("receipts.panel.item")} first>
        <div className="grid grid-cols-4 gap-x-2.5 gap-y-1.5">
          <F label={`${t("products.col.group")} *`} span={2}>
            <select aria-label={t("products.col.group")} value={d.groupId} onChange={(e) => onGroup(e.target.value)} className={cls("groupId", pick, true)}>
              <option value="">{t("products.dialog.pickGroup")}</option>
              {flatTree(groups).map(({ group: g, depth }) => (
                <option key={g.id} value={g.id}>
                  {`${"   ".repeat(depth)}${g.name}`}
                </option>
              ))}
            </select>
          </F>
          <F label={`${t("products.col.karat")} *`}>
            <select aria-label={t("products.col.karat")} value={d.goldTypeId} onChange={(e) => set("goldTypeId", e.target.value)} className={`${cls("goldTypeId", pick, true)} font-semibold text-gold-deep`}>
              <option value="">—</option>
              {typeOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code}
                </option>
              ))}
            </select>
          </F>
          <F label={`${t("products.col.unit")} *`}>
            <select aria-label={t("products.col.unit")} value={d.unitId} onChange={(e) => set("unitId", e.target.value)} className={cls("unitId", pick, true)}>
              <option value="">—</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </F>

          <F label={`${t("products.col.name")} *`} span={2}>
            <input ref={nameRef} aria-label={t("products.col.name")} value={d.name} maxLength={255} onChange={(e) => set("name", e.target.value)} autoComplete="off" className={`${cls("name", box, true)} font-medium`} />
          </F>
          <F label={t("products.col.vatName")} span={2}>
            <input aria-label={t("products.col.vatName")} value={d.vatName ?? ""} maxLength={255} onChange={(e) => set("vatName", e.target.value || null)} placeholder={d.name} className={box} />
          </F>

          <F label={t("products.col.code")}>
            <input
              aria-label={t("products.col.code")}
              value={many ? "" : d.code}
              disabled={many}
              maxLength={50}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              placeholder={many ? t("receipts.panel.autoEach") : codeHead}
              title={many ? t("receipts.panel.autoEach") : t("receipts.panel.codeAuto")}
              autoComplete="off"
              spellCheck={false}
              className={`${cls("code", box)} font-semibold tracking-wide tabular-nums placeholder:font-normal`}
            />
          </F>
          <F label={t("products.col.barcode")}>
            <input
              aria-label={t("products.col.barcode")}
              value={many ? "" : d.barcode}
              disabled={many}
              maxLength={100}
              onChange={(e) => set("barcode", e.target.value)}
              placeholder={many ? t("receipts.panel.autoEach") : t("receipts.panel.autoShort")}
              title={many ? t("receipts.panel.autoEach") : t("products.dialog.barcodeAuto")}
              autoComplete="off"
              spellCheck={false}
              className={`${cls("barcode", box)} tabular-nums`}
            />
          </F>
          <F label={t("products.col.subCode")}>
            <input aria-label={t("products.col.subCode")} value={d.subCode ?? ""} maxLength={50} onChange={(e) => set("subCode", e.target.value.toUpperCase() || null)} autoComplete="off" className={`${box} tabular-nums`} />
          </F>
          <F label={t("products.note")}>
            <input aria-label={t("products.note")} value={d.note ?? ""} maxLength={500} onChange={(e) => set("note", e.target.value || null)} className={box} />
          </F>
        </div>
      </Col>

      {/* 2 · cân: tổng và đá, vàng tự tính */}
      <Col title={t("receipts.panel.weight")} hint={t("receipts.panel.weightUnit")}>
        <F label={`${t("products.col.total")} *`}>
          <NumberInput kind="weight" label={t("products.col.total")} value={d.totalWeight} onCommit={(v) => set("totalWeight", v)} live className={cls("totalWeight", box, true)} />
        </F>
        <F label={t("products.col.stone")}>
          <NumberInput kind="weight" label={t("products.col.stone")} value={d.stoneWeight} onCommit={(v) => set("stoneWeight", v)} live className={cls("stoneWeight", box)} />
        </F>
        <F label={`= ${t("products.col.gold")}`}>
          <output className={`${out} ${gold < 0 ? "text-red-600" : "text-gold-deep"}`}>{fmtWeight(gold)}</output>
        </F>
      </Col>

      {/* 3 · bán cho khách */}
      <Col title={t("receipts.panel.sell")}>
        <F label={t("products.col.labor")}>
          <NumberInput kind="money" label={t("products.col.labor")} value={d.laborFee} onCommit={(v) => set("laborFee", v)} live className={box} />
        </F>
        <F label={t("products.col.stoneFee")}>
          <NumberInput kind="money" label={t("products.col.stoneFee")} value={d.stoneFee} onCommit={(v) => set("stoneFee", v)} live className={box} />
        </F>
        <F label={t("products.col.price")} title={t("receipts.panel.priceHint")}>
          <NumberInput
            kind="money"
            label={t("products.col.price")}
            value={d.sellPrice ?? 0}
            onCommit={(v) => set("sellPrice", v > 0 ? v : null)}
            live
            className={`${box} border-gold/60! bg-gold/[0.07]! font-bold`}
          />
        </F>
      </Col>

      {/* 4 · mua vào từ nhà cung cấp */}
      <Col title={t("receipts.panel.cost")}>
        <F label={t("receipts.col.purchase")}>
          <NumberInput kind="money" label={t("receipts.col.purchase")} value={d.purchasePrice} onCommit={(v) => set("purchasePrice", v)} live className={box} />
        </F>
        <div className="grid grid-cols-2 gap-x-2.5">
          <F label={t("receipts.col.costLabor")}>
            <NumberInput kind="money" label={t("receipts.col.costLabor")} value={d.costLaborFee} onCommit={(v) => set("costLaborFee", v)} live className={box} />
          </F>
          <F label={t("receipts.col.costStone")}>
            <NumberInput kind="money" label={t("receipts.col.costStone")} value={d.costStoneFee} onCommit={(v) => set("costStoneFee", v)} live className={box} />
          </F>
        </div>
        <F label={`= ${t("products.col.capital")}`} title={t("receipts.panel.capitalHint")}>
          <output className={out}>
            {many && <span className="mr-auto text-xs font-normal text-stone-500">× {qty} = {fmtExact(capitalOf(d) * qty)}</span>}
            {fmtExact(capitalOf(d))}
          </output>
        </F>
      </Col>

      {/* 5 · bao nhiêu món giống nhau, rồi thêm */}
      <Col title={editing ? t("receipts.panel.editing") : t("receipts.panel.qty")}>
        {editing ? (
          <p className="flex h-[46px] items-center text-xs leading-snug text-stone-500">{t("receipts.panel.editingHint")}</p>
        ) : (
          <F label={t("receipts.panel.qtyLabel")} title={t("receipts.panel.qtyHint")}>
            <div className={`flex h-8 items-stretch overflow-hidden rounded-md border bg-white ${submitted && errors.qty ? "border-red-400 bg-red-50" : "border-line focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30"}`}>
              <StepBtn label={t("receipts.panel.qtyLess")} disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                <Minus size={14} />
              </StepBtn>
              <NumberInput kind="int" label={t("receipts.panel.qtyLabel")} value={qty} onCommit={(v) => setQty(v)} live className="h-full w-full min-w-0 bg-transparent px-1 text-center! text-sm font-bold text-ink outline-none" />
              <StepBtn label={t("receipts.panel.qtyMore")} onClick={() => setQty((q) => q + 1)}>
                <Plus size={14} />
              </StepBtn>
            </div>
          </F>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-auto flex h-9 items-center justify-center gap-1.5 rounded-md bg-gold px-3 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none transition-colors hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 active:translate-y-px disabled:opacity-70"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : editing ? <Save size={16} /> : many ? <Copy size={15} /> : <Plus size={17} strokeWidth={2.6} />}
          {editing ? t("receipts.panel.update") : many ? t("receipts.panel.addMany", { count: qty }) : t("receipts.panel.add")}
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-sm font-medium text-stone-600 outline-none hover:border-stone-300 hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
          >
            <RotateCcw size={14} />
            {editing ? t("receipts.panel.stopEdit") : t("receipts.panel.reset")}
          </button>
          <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight text-stone-400">
            <CornerDownLeft size={12} className="shrink-0" />
            Enter
          </span>
        </div>
      </Col>
    </form>
  );
}

/** Một cột của panel: tiêu đề nhỏ màu vàng, các ô xếp dọc; các cột sau có vạch ngăn bên trái. */
function Col({ title, hint, first, children }: { title: string; hint?: string; first?: boolean; children: ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-1.5 ${first ? "pr-3" : "border-l border-line px-3 last:pr-0"}`}>
      <h3 className="flex h-4 items-baseline gap-1.5 text-[11px] font-bold tracking-[0.08em] whitespace-nowrap text-gold-deep uppercase">
        {title}
        {hint && <span className="font-medium tracking-normal text-stone-400 normal-case">({hint})</span>}
      </h3>
      {children}
    </section>
  );
}

/** Ô có nhãn nhỏ phía trên. */
function F({ label, span = 1, title, children }: { label: string; span?: 1 | 2; title?: string; children: ReactNode }) {
  return (
    <label title={title} className={`flex min-w-0 flex-col gap-0.5 ${span === 2 ? "col-span-2" : ""}`}>
      <span className="truncate text-[11px] font-medium text-stone-500">{label}</span>
      {children}
    </label>
  );
}

function StepBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex w-8 shrink-0 items-center justify-center bg-ivory/70 text-stone-600 hover:bg-gold/20 hover:text-ink disabled:opacity-40 disabled:hover:bg-ivory/70"
    >
      {children}
    </button>
  );
}
