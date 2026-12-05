//! Hộp thoại của giao diện thành cửa sổ riêng, dùng titlebar của hệ thống.
//!
//! Giao diện gọi `window.open("about:blank#dlg-…")` (xem components/win/DialogWindow.tsx), rồi render
//! nội dung hộp thoại vào cửa sổ mới bằng React portal. Cửa sổ con dùng chung môi trường WebView2
//! với cửa sổ chính (`window_features`), nên hai bên cùng một ngữ cảnh JS: state và callback của
//! hộp thoại giữ nguyên.

use std::sync::atomic::{AtomicU32, Ordering};

use tauri::webview::{NewWindowFeatures, NewWindowResponse, Url};
use tauri::{AppHandle, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};

static SEQ: AtomicU32 = AtomicU32::new(0);

/// Nhãn cửa sổ lấy từ `#dlg-…` của URL (giao diện cần biết nhãn để đặt tiêu đề, kích thước).
fn dialog_label(url: &Url) -> String {
    url.fragment()
        .filter(|f| f.starts_with("dlg-") && f.len() <= 64 && f.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
        .map(str::to_owned)
        .unwrap_or_else(|| format!("dlg-{}", SEQ.fetch_add(1, Ordering::Relaxed)))
}

/// Xử lý `window.open` của cửa sổ chính: chỉ mở cửa sổ hộp thoại (about:blank), còn lại từ chối.
pub fn on_new_window<R: Runtime>(app: &AppHandle<R>, url: Url, features: NewWindowFeatures) -> NewWindowResponse<R> {
    if url.scheme() != "about" {
        return NewWindowResponse::Deny;
    }
    let Some(main) = app.get_webview_window("main") else {
        return NewWindowResponse::Deny;
    };
    let built = WebviewWindowBuilder::new(app, dialog_label(&url), WebviewUrl::External(url.clone()))
        .window_features(features)
        .title("")
        .decorations(true)
        .resizable(true)
        .minimizable(false)
        .maximizable(false)
        .skip_taskbar(true)
        // Giao diện đặt kích thước theo nội dung rồi mới hiện, tránh nháy.
        .visible(false)
        .center()
        // Cửa sổ con thuộc cửa sổ chính: luôn nằm trên, đóng theo cửa sổ chính.
        .parent(&main)
        .and_then(|b| b.build());
    match built {
        Ok(window) => NewWindowResponse::Create { window },
        Err(err) => {
            eprintln!("không mở được cửa sổ hộp thoại: {err}");
            NewWindowResponse::Deny
        }
    }
}
