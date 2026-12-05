//! Lưu file Excel do giao diện tạo ra.
//!
//! WebView của Tauri không xử lý kiểu tải file của trình duyệt (`<a download>`), nên giao diện
//! gửi nội dung file (thân yêu cầu dạng byte) cùng tên file (header `x-file-name`, đã
//! encodeURIComponent) sang đây. File được ghi vào thư mục Downloads (trùng tên thì thêm
//! " (2)", " (3)"…), rồi mở Explorer chọn sẵn file vừa lưu.

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{ipc::InvokeBody, Manager};

fn decode_name(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = |c: u8| (c as char).to_digit(16);
            if let (Some(hi), Some(lo)) = (hex(bytes[i + 1]), hex(bytes[i + 2])) {
                out.push((hi * 16 + lo) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Tên file an toàn cho Windows, luôn có đuôi .xlsx.
fn safe_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| if c.is_control() || r#"\/:*?"<>|"#.contains(c) { '-' } else { c })
        .collect();
    let trimmed = cleaned.trim().trim_end_matches('.');
    let stem = trimmed.strip_suffix(".xlsx").unwrap_or(trimmed).trim();
    format!("{}.xlsx", if stem.is_empty() { "export" } else { stem })
}

/// Đường dẫn chưa có file: "a.xlsx", "a (2).xlsx", "a (3).xlsx"…
fn unique_path(dir: &Path, file_name: &str) -> PathBuf {
    let first = dir.join(file_name);
    if !first.exists() {
        return first;
    }
    let stem = file_name.strip_suffix(".xlsx").unwrap_or(file_name);
    (2..)
        .map(|n| dir.join(format!("{stem} ({n}).xlsx")))
        .find(|p| !p.exists())
        .expect("luôn tìm được tên chưa dùng")
}

fn reveal(path: &Path) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = std::process::Command::new("explorer")
            .raw_arg(format!("/select,\"{}\"", path.display()))
            .spawn();
    }
    #[cfg(not(windows))]
    {
        let _ = path;
    }
}

/// Ghi file Excel vào Downloads, trả về đường dẫn đầy đủ.
#[tauri::command]
pub fn save_excel(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("Dữ liệu file Excel không hợp lệ".into());
    };
    if data.is_empty() {
        return Err("File Excel rỗng".into());
    }
    let name = request
        .headers()
        .get("x-file-name")
        .and_then(|v| v.to_str().ok())
        .map(decode_name)
        .unwrap_or_default();

    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().document_dir())
        .or_else(|_| app.path().home_dir())
        .map_err(|e| format!("Không tìm thấy thư mục Downloads: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Không tạo được thư mục {}: {e}", dir.display()))?;

    let path = unique_path(&dir, &safe_name(&name));
    fs::write(&path, data).map_err(|e| format!("Không ghi được {}: {e}", path.display()))?;
    reveal(&path);
    Ok(path.display().to_string())
}
