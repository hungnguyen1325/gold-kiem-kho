import { useEffect, useState } from "react";
import { employeesApi, type Employee } from "../api";

/** UUID identifies the responsible employee; the saved name remains visible for old records. */
export default function EmployeeSelect({ value, name, onChange, disabled = false, compact = false }: {
  value?: string | null; name?: string | null; onChange: (id: string) => void; disabled?: boolean; compact?: boolean;
}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let stale = false;
    setError(false);
    employeesApi.list().then(rows => { if (!stale) setEmployees(rows); }).catch(() => { if (!stale) setError(true); });
    return () => { stale = true; };
  }, [attempt]);
  useEffect(() => {
    if (!disabled && !value && !name) {
      const first = employees.find(e => e.status === "ACTIVE");
      if (first) onChange(first.id);
    }
  }, [disabled, value, name, employees, onChange]);
  return <span className="relative flex w-full min-w-0 flex-col">
    <select aria-label="Nhân viên phụ trách" value={value ?? ""} disabled={disabled} onChange={e => onChange(e.target.value)} title={employees.find(e => e.id === value)?.fullName || name || undefined} className={compact ? "h-6 w-full min-w-0 truncate border-0 bg-transparent p-0 pr-4 text-sm leading-6 font-medium outline-none disabled:cursor-default" : "h-9 w-full min-w-0 truncate rounded-md border border-line bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-gold/40 disabled:bg-ivory"}>
      <option value="">{name || (disabled ? "" : "Chọn nhân viên phụ trách")}</option>
      {value && !employees.some(e => e.id === value) && <option value={value}>{name || value}</option>}
      {employees.filter(e => e.status === "ACTIVE" || e.id === value).map(e => <option key={e.id} value={e.id}>{e.fullName || e.username} · {e.username}</option>)}
    </select>
    {error && <button type="button" title="Không tải được nhân viên. Bấm để thử lại." onClick={() => setAttempt(a => a + 1)} className={compact ? "absolute inset-0 truncate bg-paper text-left text-xs text-red-700" : "mt-1 text-left text-xs text-red-700"}>Không tải được · Thử lại</button>}
  </span>;
}
