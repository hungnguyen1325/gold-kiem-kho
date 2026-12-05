import { useCallback, useEffect, useState } from "react";
import { Loader2, PencilLine, Ruler, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CODE_RE } from "../../../components/ui/CodeGroupDialog";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import { useToast } from "../../../components/ui/Toast";
import { errorText } from "../../branches/lib/errors";
import { ActiveField, CodeField, TextField, useSubmit } from "../../partners/components/fields";
import { unitsApi } from "../actions/catalog";
import type { Unit } from "../lib/types";

/**
 * "Đơn vị tính" (Chiếc, Đôi, Bộ…), dùng chung mọi chi nhánh: danh sách bên trên, form thêm / sửa bên dưới.
 * Đơn vị đã có hàng dùng thì không xóa được, chỉ ngừng dùng.
 */
export default function UnitsDialog({ onChanged, onClose }: { onChanged: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [active, setActive] = useState(true);
  // Nút xóa của một dòng hỏi lại một lần; tự bỏ sau 3,5 giây.
  const [armedId, setArmedId] = useState<string | null>(null);
  useEffect(() => {
    if (!armedId) return;
    const id = setTimeout(() => setArmedId(null), 3500);
    return () => clearTimeout(id);
  }, [armedId]);
  const { submitted, setSubmitted, saving, serverError, submit } = useSubmit();

  const load = useCallback(async () => {
    try {
      setUnits(await unitsApi.list());
    } catch (err) {
      setLoadError(errorText(err, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);

  const reset = (u: Unit | null) => {
    setEditing(u);
    setCode(u?.code ?? "");
    setName(u?.name ?? "");
    setActive(u?.active ?? true);
    setSubmitted(false);
  };

  const isNew = editing === null;
  const errors = {
    code: !isNew ? null : !code.trim() ? t("common.codeRequired") : !CODE_RE.test(code.trim()) ? t("common.codeInvalid") : null,
    name: !name.trim() ? t("common.nameRequired") : null,
  };
  const save = () =>
    submit(!errors.code && !errors.name, async () => {
      const input = { code: isNew ? code.trim().toUpperCase() : editing.code, name: name.trim(), sortOrder: null, active };
      const saved = isNew ? await unitsApi.create(input) : await unitsApi.update(editing.id, input);
      toast.success(t(isNew ? "common.added" : "common.saved"), { description: `${saved.code} · ${saved.name}` });
      reset(null);
      await load();
      onChanged();
    });
  const remove = async (u: Unit) => {
    if (armedId !== u.id) return setArmedId(u.id);
    setArmedId(null);
    try {
      await unitsApi.remove(u.id);
      toast.success(t("common.deleted", { name: u.name }));
      if (editing?.id === u.id) reset(null);
      await load();
      onChanged();
    } catch (err) {
      toast.error(errorText(err, t));
    }
  };

  const th = "sticky top-0 z-10 border-b border-line bg-ivory px-3 py-1.5 text-left text-[11px] font-semibold tracking-[0.04em] text-stone-500 uppercase";
  const firstError = submitted ? (errors.code ?? errors.name) : null;

  return (
    <Modal
      title={t("products.units.title")}
      subtitle={t("common.shared")}
      icon={<Ruler size={18} />}
      width={560}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <DialogFooter
          error={firstError ?? serverError ?? loadError}
          hint={isNew ? t("products.units.hintNew") : t("products.units.hintEdit", { code: editing.code })}
          saving={saving}
          onClose={onClose}
          submitLabel={isNew ? t("products.units.add") : t("common.save")}
          extra={
            !isNew && (
              <button type="button" onClick={() => reset(null)} className="flex h-9 items-center rounded-md border border-line bg-white px-3.5 text-sm text-ink hover:border-gold">
                {t("products.units.new")}
              </button>
            )
          }
        />
      }
    >
      <div className="max-h-[300px] min-h-[160px] overflow-y-auto border-b border-line">
        {units === null ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
            <Loader2 size={18} className="animate-spin text-gold-deep" />
            {t("common.loading")}
          </p>
        ) : (
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className={`${th} w-[110px]`}>{t("common.code")}</th>
                <th className={th}>{t("common.name")}</th>
                <th className={`${th} w-[130px]`}>{t("common.status")}</th>
                <th className={`${th} w-[88px]`} />
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.id} className={`${u.id === editing?.id ? "bg-gold/12" : "hover:bg-ivory/70"} ${u.active ? "text-ink" : "text-stone-400"}`}>
                  <td className="border-b border-line/60 px-3 py-1.5 font-semibold tracking-wide">{u.code}</td>
                  <td className="border-b border-line/60 px-3 py-1.5">{u.name}</td>
                  <td className="border-b border-line/60 px-3 py-1.5 text-xs">{u.active ? t("priceList.inUse") : t("priceList.notInUse")}</td>
                  <td className="border-b border-line/60 px-2 py-1 text-right whitespace-nowrap">
                    <button type="button" onClick={() => reset(u)} title={t("common.edit")} aria-label={t("common.edit")} className="rounded p-1.5 text-stone-500 hover:bg-white hover:text-ink">
                      <PencilLine size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(u)}
                      title={armedId === u.id ? t("common.confirm") : t("common.delete")}
                      aria-label={t("common.delete")}
                      className={`rounded p-1.5 ${armedId === u.id ? "bg-red-600 text-white" : "text-stone-500 hover:bg-white hover:text-red-600"}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {units?.length === 0 && <p className="py-8 text-center text-sm text-stone-500">{t("products.units.empty")}</p>}
      </div>
      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_max-content] gap-x-3 gap-y-2.5 px-5 py-3">
        <CodeField id="unit-code" value={code} onChange={setCode} locked={!isNew} invalid={submitted && !!errors.code} placeholder={isNew ? "CHIEC" : undefined} />
        <TextField id="unit-name" label={`${t("common.name")} *`} value={name} onChange={setName} max={100} invalid={submitted && !!errors.name} className="col-span-2" />
        <ActiveField id="unit-active" value={active} onChange={setActive} activeLabel={t("priceList.inUse")} inactiveLabel={t("priceList.notInUse")} />
      </div>
    </Modal>
  );
}
