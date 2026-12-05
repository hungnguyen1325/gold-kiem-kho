//! Cấu hình ứng dụng (tạm thời viết cứng trong mã).
//! Frontend lấy qua command `get_config` (src/libs/api/config.ts).
//! Sau này sẽ đọc từ file / biến môi trường và bảo vệ cấu hình; khi đó chỉ cần sửa file này.

use serde::Serialize;

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub app: AppInfo,
    pub system: SystemConfig,
    pub api: ApiConfig,
}

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: &'static str,
    pub version: &'static str,
}

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct SystemConfig {
    pub theme: &'static str,
    pub language: &'static str,
}

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct ApiConfig {
    /// Gốc API backend, gồm cả context-path (/api). Không có dấu "/" ở cuối.
    pub app_url: &'static str,
    pub vat_url: &'static str,
}

pub const CONFIG: AppConfig = AppConfig {
    app: AppInfo {
        name: "Gold Kiem Kho",
        version: "1.0.0",
    },
    system: SystemConfig {
        theme: "light",
        language: "en",
    },
    api: ApiConfig {
        app_url: "http://localhost:8080/api",
        vat_url: "https://localhost:8081",
    },
};

/// Trả cấu hình cho frontend: `invoke("get_config")`.
#[tauri::command]
pub fn get_config() -> AppConfig {
    CONFIG
}
