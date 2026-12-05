import { useMemo, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import DataTable, { type Column, type SortState } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import type { SheetSpec } from "../../../libs/excel";
import { exportExcel } from "../../../libs/excel";
import { fold } from "../../products/lib/catalog";
import ExportButton from "./ExportButton";
import KpiTiles, { type Kpi } from "./KpiTiles";
import TableCard from "./TableCard";

interface Footer {
  label: ReactNode;
  values: Record<string, ReactNode>;
}

interface Empty {
  icon: ReactNode;
  title: string;
  description?: string;
}

interface Side<Row> {
  title: string;
  subtitle: string;
  search: string;
  rows: Row[];
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  defaultSort?: SortState;
  footer?: Footer;
  empty: Empty;
  height: string;
  /** Chuỗi dùng để lọc theo ô tìm kiếm. */
  match: (row: Row) => string;
}

export interface MasterDetailReportProps<Header extends { id: string }, Line extends { id: string; headerId: string }> {
  kpis: Kpi[];
  header: Side<Header>;
  detail: Side<Line>;
  exportLabel: string;
  exportFileName: string;
  exportSheets: (headers: Header[], lines: Line[]) => SheetSpec[];
  showAll: string;
}

/**
 * Bảng kê hai tầng: bảng trên là chứng từ, bảng dưới là chi tiết.
 * Chọn một chứng từ để chỉ xem chi tiết của chứng từ đó; bấm lại để bỏ chọn.
 */
export default function MasterDetailReport<Header extends { id: string }, Line extends { id: string; headerId: string }>({
  kpis,
  header,
  detail,
  exportLabel,
  exportFileName,
  exportSheets,
  showAll,
}: MasterDetailReportProps<Header, Line>) {
  const [headerQuery, setHeaderQuery] = useState("");
  const [detailQuery, setDetailQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const headers = useMemo(() => {
    const q = fold(headerQuery.trim());
    return q ? header.rows.filter((row) => fold(header.match(row)).includes(q)) : header.rows;
  }, [header, headerQuery]);

  const lines = useMemo(() => {
    const q = fold(detailQuery.trim());
    return detail.rows.filter(
      (row) => (!selectedId || row.headerId === selectedId) && (!q || fold(detail.match(row)).includes(q)),
    );
  }, [detail, detailQuery, selectedId]);

  const selected = selectedId != null;

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles items={kpis} />

      <TableCard
        title={header.title}
        subtitle={header.subtitle}
        className={header.height}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox
              value={headerQuery}
              onChange={setHeaderQuery}
              placeholder={header.search}
              className="h-8! max-w-[280px]"
            />
            <ExportButton label={exportLabel} onClick={() => exportExcel(exportFileName, exportSheets(headers, lines))} />
          </div>
        }
      >
        <DataTable
          rows={headers}
          columns={header.columns}
          rowKey={header.rowKey}
          activeId={selectedId}
          onActivate={(id) => setSelectedId((current) => (current === id ? null : id))}
          defaultSort={header.defaultSort}
          footer={header.footer}
          empty={header.empty}
        />
      </TableCard>

      <TableCard
        title={detail.title}
        subtitle={detail.subtitle}
        className={`${detail.height} flex-1`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selected && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex h-8 items-center gap-1 rounded-md border border-gold/40 bg-gold/10 px-2.5 text-xs font-medium text-gold-deep outline-none hover:bg-gold/20 focus-visible:ring-2 focus-visible:ring-gold/40"
              >
                <X size={13} />
                {showAll}
              </button>
            )}
            <SearchBox
              value={detailQuery}
              onChange={setDetailQuery}
              placeholder={detail.search}
              className="h-8! max-w-[260px]"
            />
          </div>
        }
      >
        <DataTable
          rows={lines}
          columns={detail.columns}
          rowKey={detail.rowKey}
          defaultSort={detail.defaultSort}
          footer={detail.footer}
          empty={detail.empty}
        />
      </TableCard>
    </div>
  );
}
