import PageStatus from "../../../components/ui/PageStatus";

/** Khung tải / lỗi của một báo cáo, cao bằng vùng nội dung để không nhảy trang. */
export default function ReportStatus({ status, error, onRetry }: { status: "loading" | "error"; error?: string; onRetry: () => void }) {
  return (
    <div className="flex h-[420px] items-center justify-center">
      <PageStatus status={status} error={error} onRetry={onRetry} />
    </div>
  );
}
