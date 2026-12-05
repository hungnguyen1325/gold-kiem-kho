import { useState } from "react";
import { PencilLine, Trash2 } from "lucide-react";
import { authRequest } from "../../libs/api";
import EmployeeSelect from "../../features/employees/components/EmployeeSelect";
import { errorText } from "../../features/branches/lib/errors";
import { useTranslation } from "react-i18next";
import { inputBase } from "../../features/sales/components/ui";
import Modal from "./Modal";
import DialogFooter from "./DialogFooter";
import ToolButton from "./ToolButton";
import useConfirm from "./useConfirm";
import { useToast } from "./Toast";

interface Header {
  id: string; date: string; transactionTime?: string | null;
  employeeId?: string | null; employeeName?: string | null; note?: string | null;
}

export default function DocumentSearchActions({ path, selected, disabled, onChanged, onEdit }: {
  path: string; selected: Header | null; disabled?: boolean;
  onChanged: () => Promise<unknown>; onEdit?: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Header | null>(null);
  const [confirm, setConfirm] = useConfirm([selected?.id]);
  const remove = async () => {
    if (!selected || busy) return;
    if (!confirm) return setConfirm(true);
    setConfirm(false);
    setBusy(true);
    try {
      await authRequest(path + "/" + selected.id, { method: "DELETE" });
      toast.success("Đã xóa phiếu");
      await onChanged();
    } catch (e) { toast.error(errorText(e, t)); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!draft || busy) return;
    if (!draft.date || !draft.employeeId) return toast.warning("Chọn ngày và nhân viên phụ trách");
    setBusy(true);
    try {
      await authRequest(path + "/" + draft.id, { method: "PATCH", body: {
        date: draft.date, transactionTime: draft.transactionTime || null,
        employeeId: draft.employeeId, note: draft.note?.trim() || null,
      } });
      setDraft(null);
      toast.success("Đã cập nhật phiếu");
      await onChanged();
    } catch (e) { toast.error(errorText(e, t)); }
    finally { setBusy(false); }
  };
  return <>
    <ToolButton title="Sửa phiếu" disabled={!selected || disabled || busy} onClick={() => onEdit ? onEdit() : setDraft(selected ? { ...selected } : null)}><PencilLine size={16} />Sửa</ToolButton>
    <ToolButton title={confirm ? "Bấm lần nữa để xác nhận xóa phiếu" : "Xóa phiếu"} danger={confirm} disabled={!selected || disabled || busy} onClick={() => void remove()}><Trash2 size={16} />{confirm ? "Xác nhận xóa" : "Xóa"}</ToolButton>
    {draft && <Modal title="Sửa thông tin phiếu" icon={<PencilLine size={18} />} width={600} onClose={() => { if (!busy) setDraft(null); }} onSubmit={() => void save()} footer={<DialogFooter error={null} saving={busy} onClose={() => { if (!busy) setDraft(null); }} />}>
      <fieldset disabled={busy} className="grid grid-cols-2 gap-4 p-5">
        <label className="text-sm">Ngày giao dịch<input type="date" className={inputBase} value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })} /></label>
        <label className="col-span-2 text-sm">Nhân viên phụ trách<EmployeeSelect value={draft.employeeId} name={draft.employeeName} disabled={busy} onChange={id => setDraft({ ...draft, employeeId: id })} /></label>
        <label className="col-span-2 text-sm">Ghi chú<textarea maxLength={500} className={inputBase} value={draft.note ?? ""} onChange={e => setDraft({ ...draft, note: e.target.value })} /></label>
      </fieldset>
    </Modal>}
  </>;
}
