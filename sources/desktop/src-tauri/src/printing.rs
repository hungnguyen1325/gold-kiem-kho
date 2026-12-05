//! In tem bằng BarTender.
//!
//! Cùng cách chạy với ứng dụng intem_sad:
//! - đọc các mẫu `.btw` trong thư mục `template/tem` cạnh ứng dụng;
//! - ghi dữ liệu tem ra `data.csv` (tạo file nếu chưa có, ghi đè lần in sau);
//! - gọi `bartend.exe /F=<mẫu> /D=<csv> /P /X /MIN=1`.
//!
//! Mẫu được chọn là mẫu đã in nhiều lần nhất (lưu trong `print-usage.json` ở thư mục
//! dữ liệu ứng dụng); nếu chưa in lần nào thì lấy mẫu đầu tiên theo tên.

use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    process::Command,
    sync::Mutex,
};
use tauri::Manager;

static PRINT_LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrintEnvironment {
    bartender: String,
    directory: String,
    templates: Vec<String>,
    /// Mẫu sẽ dùng khi bấm in: mẫu in nhiều nhất, hoặc mẫu đầu tiên.
    template: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrintResult {
    template: String,
    csv_path: String,
}

#[derive(Default, Serialize, Deserialize)]
struct PrintUsage {
    #[serde(default)]
    counts: HashMap<String, u64>,
    #[serde(default)]
    last: Option<String>,
}

fn usage_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("print-usage.json"))
        .or_else(|| {
            std::env::current_exe()
                .ok()
                .and_then(|exe| exe.parent().map(|dir| dir.join("print-usage.json")))
        })
}

fn read_usage(app: &tauri::AppHandle) -> PrintUsage {
    usage_path(app)
        .and_then(|path| fs::read(path).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn write_usage(app: &tauri::AppHandle, usage: &PrintUsage) -> Result<(), String> {
    let path = usage_path(app).ok_or_else(|| "Không tìm thấy thư mục lưu cấu hình in.".to_string())?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Không tạo được thư mục cấu hình in: {e}"))?;
    }
    let bytes = serde_json::to_vec_pretty(usage).map_err(|e| e.to_string())?;
    fs::write(&path, bytes).map_err(|e| format!("Không ghi được print-usage.json: {e}"))
}

fn template_directory(app: &tauri::AppHandle, directory: &str) -> Result<PathBuf, String> {
    if !directory.trim().is_empty() {
        return PathBuf::from(directory.trim())
            .canonicalize()
            .map_err(|_| "Thư mục mẫu tem không tồn tại.".into());
    }

    let mut candidates = Vec::new();
    if let Ok(resources) = app.path().resource_dir() {
        candidates.push(resources.join("template/tem"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            candidates.push(parent.join("template/tem"));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        for parent in cwd.ancestors() {
            candidates.push(parent.join("template/tem"));
            candidates.push(parent.join("src-tauri/template/tem"));
        }
    }
    candidates
        .into_iter()
        .find(|path| path.is_dir())
        .ok_or_else(|| "Chưa tìm thấy thư mục template/tem cạnh ứng dụng.".into())
}

fn bartender_path(raw: &str) -> Option<PathBuf> {
    let valid = |path: &Path| {
        path.is_file()
            && path
                .file_name()
                .is_some_and(|name| name.to_string_lossy().eq_ignore_ascii_case("bartend.exe"))
    };
    if !raw.trim().is_empty() {
        let path = PathBuf::from(raw.trim());
        return valid(&path).then_some(path);
    }
    for root in ["ProgramFiles", "ProgramFiles(x86)"] {
        if let Some(root) = std::env::var_os(root) {
            for version in [
                "BarTender Suite",
                "BarTender 2024",
                "BarTender 2022",
                "BarTender 2021",
                "BarTender 2019",
                "BarTender 2016",
                "BarTender 10.1",
                "BarTender",
            ] {
                let path = PathBuf::from(&root)
                    .join("Seagull")
                    .join(version)
                    .join("bartend.exe");
                if valid(&path) {
                    return Some(path);
                }
            }
        }
    }
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let path = dir.join("bartend.exe");
            if valid(&path) {
                return Some(path);
            }
        }
    }
    None
}

fn preferred_template(usage: &PrintUsage, templates: &[String]) -> Option<String> {
    if templates.is_empty() {
        return None;
    }
    let count = |template: &String| usage.counts.get(template).copied().unwrap_or(0);
    let max = templates.iter().map(count).max().unwrap_or(0);
    if max > 0 {
        // Hòa số lần in: ưu tiên mẫu vừa in gần nhất.
        if let Some(last) = &usage.last {
            if templates.contains(last) && count(last) == max {
                return Some(last.clone());
            }
        }
        return templates.iter().find(|template| count(template) == max).cloned();
    }
    if let Some(last) = &usage.last {
        if templates.contains(last) {
            return Some(last.clone());
        }
    }
    templates.first().cloned()
}

fn safe_file_stem(value: &str) -> String {
    let stem: String = value
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .collect();
    let stem = stem.trim_matches('-').to_string();
    if stem.is_empty() {
        "tem".into()
    } else {
        stem
    }
}

fn write_csv(
    app: &tauri::AppHandle,
    directory: &Path,
    receipt_no: Option<&str>,
    csv: &str,
) -> Result<PathBuf, String> {
    // Ghi cạnh mẫu tem như intem_sad; nếu thư mục chỉ đọc (bản cài đặt) thì ghi vào dữ liệu ứng dụng.
    let preferred = directory.join("data.csv");
    match fs::write(&preferred, csv) {
        Ok(()) => Ok(preferred),
        Err(primary_error) => {
            let fallback_dir = app
                .path()
                .app_data_dir()
                .map(|dir| dir.join("labels"))
                .map_err(|e| format!("Không tìm thấy thư mục dữ liệu ứng dụng: {e}"))?;
            fs::create_dir_all(&fallback_dir)
                .map_err(|e| format!("Không tạo được thư mục CSV: {e}"))?;
            let name = match receipt_no.map(str::trim).filter(|no| !no.is_empty()) {
                Some(no) => format!("{}.csv", safe_file_stem(no)),
                None => "data.csv".into(),
            };
            let fallback = fallback_dir.join(name);
            fs::write(&fallback, csv).map_err(|fallback_error| {
                format!(
                    "Không ghi được file CSV ({}: {primary_error}; {}: {fallback_error})",
                    preferred.display(),
                    fallback.display()
                )
            })?;
            Ok(fallback)
        }
    }
}

/// Đọc mẫu tem trong `template/tem` và chọn mẫu in nhiều nhất.
#[tauri::command]
pub fn inspect_printing(
    app: tauri::AppHandle,
    directory: String,
    bartender: String,
) -> Result<PrintEnvironment, String> {
    let directory = template_directory(&app, &directory)?;
    let mut templates: Vec<String> = fs::read_dir(&directory)
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .filter(|entry| {
            entry.path().is_file()
                && entry
                    .path()
                    .extension()
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("btw"))
        })
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    templates.sort();

    let usage = read_usage(&app);
    let template = preferred_template(&usage, &templates).unwrap_or_default();
    Ok(PrintEnvironment {
        directory: directory.to_string_lossy().into_owned(),
        templates,
        template,
        bartender: bartender_path(&bartender)
            .map(|path| path.to_string_lossy().into_owned())
            .unwrap_or_default(),
    })
}

/// Ghi CSV rồi gửi lệnh in sang BarTender. Trả về mẫu đã dùng và đường dẫn CSV.
#[tauri::command]
pub async fn print_labels(
    app: tauri::AppHandle,
    directory: String,
    bartender: String,
    template: String,
    csv: String,
    receipt_no: Option<String>,
) -> Result<PrintResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = PRINT_LOCK
            .try_lock()
            .map_err(|_| "Một lệnh in khác đang chạy. Vui lòng chờ.".to_string())?;

        let directory = template_directory(&app, &directory)?
            .canonicalize()
            .map_err(|e| e.to_string())?;
        let template_path = directory
            .join(&template)
            .canonicalize()
            .map_err(|_| "Mẫu tem không tồn tại.".to_string())?;
        if template_path.parent() != Some(directory.as_path())
            || !template_path.is_file()
            || !template_path
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("btw"))
        {
            return Err("Chỉ được in mẫu .btw trong thư mục đã chọn.".into());
        }

        if csv.len() > 5_000_000 || !csv.starts_with('\u{feff}') {
            return Err("Dữ liệu in không hợp lệ.".into());
        }

        // Xuất CSV trước: bấm In tem là luôn có file dữ liệu, kể cả khi BarTender chưa cài.
        let csv_path = write_csv(&app, &directory, receipt_no.as_deref(), &csv)?;
        let executable = bartender_path(&bartender).ok_or(
            "Không tìm thấy BarTender (bartend.exe) trên máy. Vui lòng cài đặt BarTender.",
        )?;

        let mut command = Command::new(executable);
        command.args([
            format!("/F={}", template_path.display()),
            format!("/D={}", csv_path.display()),
            "/P".into(),
            "/X".into(),
            "/MIN=1".into(),
        ]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }
        let status = command
            .status()
            .map_err(|e| format!("Không khởi chạy được BarTender: {e}"))?;
        if !status.success() {
            return Err(format!(
                "BarTender báo lỗi ({status}). Kiểm tra mẫu tem và máy in."
            ));
        }

        // Chỉ ghi nhận lượt dùng sau khi BarTender chạy thành công.
        let mut usage = read_usage(&app);
        *usage.counts.entry(template.clone()).or_insert(0) += 1;
        usage.last = Some(template.clone());
        // Lỗi ghi thống kê không làm hỏng lệnh in.
        let _ = write_usage(&app, &usage);

        Ok(PrintResult {
            template,
            csv_path: csv_path.to_string_lossy().into_owned(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}
