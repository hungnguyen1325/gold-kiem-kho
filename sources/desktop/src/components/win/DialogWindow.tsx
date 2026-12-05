import { isTauri } from "@tauri-apps/api/core";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { getCurrentWindow, Window as AppWindow } from "@tauri-apps/api/window";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Khung của hộp thoại, tùy hiển thị trong cửa sổ riêng hay lớp phủ trên cửa sổ chính. */
export interface DialogFrame {
  className: string;
  style: CSSProperties;
  /** Đang là cửa sổ riêng: titlebar hệ thống đã có tiêu đề và nút đóng. */
  windowed: boolean;
}

interface DialogWindowProps {
  /** Tiêu đề trên titlebar của cửa sổ. */
  title: string;
  /** Bề rộng nội dung, px. */
  width: number;
  onClose: () => void;
  /** Nội dung hộp thoại: phần tử gốc nhận `className` / `style` của khung. */
  children: (frame: DialogFrame) => ReactNode;
}

const OVERLAY_CARD =
  "animate-popover-in flex max-h-full flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-[0_30px_80px_-24px_rgb(19_41_75/0.6)]";
const WINDOW_CARD = "flex w-full flex-col overflow-hidden bg-paper";
/** Chờ cửa sổ con sẵn sàng tối đa chừng này; quá thì hiện dạng lớp phủ. */
const READY_TIMEOUT_MS = 3000;

let seq = 0;
let openWindows = 0;

/** Thân tài liệu của các cửa sổ hộp thoại đang mở, cái mở sau cùng ở cuối. */
let openBodies: HTMLElement[] = [];
const bodyListeners = new Set<() => void>();
function setOpenBodies(next: HTMLElement[]) {
  openBodies = next;
  bodyListeners.forEach((l) => l());
}

/**
 * Thân tài liệu của cửa sổ hộp thoại trên cùng (null nếu không có): thông báo hiện ở đó
 * để không bị cửa sổ hộp thoại che.
 */
export function useTopDialogBody(): HTMLElement | null {
  return useSyncExternalStore(
    (l) => {
      bodyListeners.add(l);
      return () => bodyListeners.delete(l);
    },
    () => openBodies[openBodies.length - 1] ?? null,
  );
}

/**
 * Hộp thoại. Trong app desktop: một cửa sổ riêng có titlebar của hệ thống (thuộc cửa sổ chính,
 * cửa sổ chính bị khóa tới khi đóng). Nội dung vẫn là React của cửa sổ chính, render sang bằng
 * portal (src-tauri/src/dialogs.rs). Ngoài Tauri hoặc khi không mở được cửa sổ: lớp phủ như cũ.
 */
export default function DialogWindow(props: DialogWindowProps) {
  const [windowed, setWindowed] = useState(isTauri);
  return windowed ? <WindowedDialog {...props} onFail={() => setWindowed(false)} /> : <OverlayDialog {...props} />;
}

function OverlayDialog({ width, onClose, children }: DialogWindowProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      {children({ className: OVERLAY_CARD, style: { width: `min(${width}px, 100%)` }, windowed: false })}
    </div>,
    document.body,
  );
}

interface Host {
  win: Window;
  root: HTMLElement;
  app: AppWindow;
}

function WindowedDialog({ title, width, onClose, onFail, children }: DialogWindowProps & { onFail: () => void }) {
  const [host, setHost] = useState<Host | null>(null);
  // Nội dung cao hơn màn hình: khung cao bằng cửa sổ, phần thân tự cuộn.
  const [capped, setCapped] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  const latest = useRef({ title, onClose, onFail });
  latest.current = { title, onClose, onFail };

  // Mở cửa sổ một lần cho cả vòng đời hộp thoại.
  useEffect(() => {
    const label = `dlg-${Date.now().toString(36)}-${++seq}`;
    const child = window.open(`about:blank#${label}`, label, `width=${width},height=200`);
    if (!child) return void latest.current.onFail();

    let disposed = false;
    let app: AppWindow | null = null;
    let unlisten: (() => void) | undefined;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latest.current.onClose();
    const main = getCurrentWindow();
    if (openWindows++ === 0) void main.setEnabled(false);

    void (async () => {
      const doc = await whenReady(child, label);
      app = await AppWindow.getByLabel(label);
      if (disposed) return;
      if (!doc || !app) {
        child.close();
        return latest.current.onFail();
      }
      prepareDocument(doc, latest.current.title);
      const root = doc.createElement("div");
      root.className = "flex min-h-0 flex-col";
      doc.body.appendChild(root);
      child.addEventListener("keydown", onKey);
      // Nút đóng trên titlebar: để hộp thoại tự quyết đóng (như bấm Bỏ qua).
      unlisten = await app.onCloseRequested((e) => {
        e.preventDefault();
        latest.current.onClose();
      });
      if (disposed) return unlisten();
      setHost({ win: child, root, app });
    })();

    return () => {
      disposed = true;
      unlisten?.();
      child.removeEventListener("keydown", onKey);
      if (app) void app.destroy();
      else child.close();
      if (--openWindows === 0) {
        void main.setEnabled(true).then(() => main.setFocus());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!host) return;
    const body = host.win.document.body;
    setOpenBodies([...openBodies, body]);
    return () => setOpenBodies(openBodies.filter((b) => b !== body));
  }, [host]);

  useEffect(() => {
    if (!host) return;
    host.win.document.title = title;
    void host.app.setTitle(title);
  }, [host, title]);

  // Cửa sổ ôm theo nội dung (tối đa 90% màn hình); lần đầu đặt xong cỡ mới hiện ra.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!host || !frame) return;
    const maxHeight = Math.floor(host.win.screen.availHeight * 0.9);
    const fit = () => {
      const height = frame.offsetHeight;
      if (height >= maxHeight) setCapped(true);
      void host.app.setSize(new LogicalSize(width, Math.max(120, Math.min(height, maxHeight)))).then(async () => {
        if (shown.current) return;
        shown.current = true;
        const focused = host.win.document.activeElement as HTMLElement | null;
        await host.app.center();
        await host.app.show();
        await host.app.setFocus();
        // autoFocus đã chạy khi cửa sổ còn ẩn: đặt lại con trỏ vào ô đó.
        focused?.focus();
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [host, width]);

  if (!host) return null;
  return createPortal(
    <div ref={frameRef} className="flex flex-col" style={{ maxHeight: capped ? "100vh" : undefined, height: capped ? "100vh" : undefined }}>
      {children({ className: WINDOW_CARD, style: capped ? { height: "100%" } : {}, windowed: true })}
    </div>,
    host.root,
  );
}

/** Đợi tài liệu của cửa sổ con (about:blank cùng nguồn) sẵn sàng để ghi vào; null nếu quá hạn. */
async function whenReady(child: Window, label: string): Promise<Document | null> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      if (child.closed) return null;
      const doc = child.document;
      if (doc?.body && child.location.hash === `#${label}`) return doc;
    } catch {
      // Chưa gắn xong (khác nguồn tạm thời): thử lại.
    }
    await new Promise((r) => setTimeout(r, 16));
  }
  return null;
}

/** Chép CSS, font, lớp của trang chính sang cửa sổ con để hộp thoại hiển thị giống hệt. */
function prepareDocument(doc: Document, title: string) {
  doc.title = title;
  doc.documentElement.lang = document.documentElement.lang;
  doc.documentElement.className = document.documentElement.className;
  const base = doc.createElement("base");
  base.href = document.baseURI;
  doc.head.appendChild(base);
  for (const node of document.head.querySelectorAll('style, link[rel="stylesheet"]')) {
    doc.head.appendChild(doc.importNode(node, true));
  }
  doc.body.className = `${document.body.className} m-0 overflow-hidden bg-paper`;
}
