import { useMemo, useState, type ReactNode } from "react";
import DataTable, { type Column, type SortState } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import type { SheetSpec } from "../../../libs/excel";
import { exportExcel } from "../../../libs/excel";
import { fold } from "../../products/lib/catalog";
import ExportButton from "./ExportButton";
import KpiTiles, { type Kpi } from "./KpiTiles";
import TableCard from "./TableCard";

export interface SummaryTableReportProps<Row> {
  kpis: Kpi[];
  title: string;
  subtitle: string;
  search: string;
  rows: Row[];
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  defaultSort?: SortState;
  footer?: { label: ReactNode; values: Record<string, ReactNode> };
  empty: { icon: ReactNode; title: string; description?: string };
  height?: string;
  match: (row: Row) => string;
  exportLabel: string;
  exportFileName: string;
  exportSheets: (rows: Row[]) => SheetSpec[];
}

/** Báo cáo tổng hợp một bảng: tìm kiếm, xuất Excel và dòng tổng ở cuối. */
export default function SummaryTableReport<Row>({
  kpis,
  title,
  subtitle,
  search,
  rows,
  columns,
  rowKey,
  defaultSort,
  footer,
  empty,
  height = "min-h-[620px]",
  match,
  exportLabel,
  exportFileName,
  exportSheets,
}: SummaryTableReportProps<Row>) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = fold(query.trim());
    return q ? rows.filter((row) => fold(match(row)).includes(q)) : rows;
  }, [match, query, rows]);

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles items={kpis} />
      <TableCard
        title={title}
        subtitle={subtitle}
        className={`${height} flex-1`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={query} onChange={setQuery} placeholder={search} className="h-8! max-w-[280px]" />
            <ExportButton
              label={exportLabel}
              onClick={() => exportExcel(exportFileName, exportSheets(filtered))}
            />
          </div>
        }
      >
        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={rowKey}
          defaultSort={defaultSort}
          footer={footer}
          empty={empty}
        />
      </TableCard>
    </div>
  );
}
