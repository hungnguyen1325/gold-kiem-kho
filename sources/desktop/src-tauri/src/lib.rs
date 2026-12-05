mod config;
mod dialogs;
mod exporting;
mod printing;

use tauri::WebviewWindowBuilder;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Cửa sổ chính khai báo trong tauri.conf.json ("create": false), tạo ở đây để gắn
        // bộ xử lý window.open: hộp thoại của giao diện mở thành cửa sổ riêng (dialogs.rs).
        .setup(|app| {
            let config = app
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "main")
                .cloned()
                .expect("tauri.conf.json thiếu cửa sổ main");
            let handle = app.handle().clone();
            WebviewWindowBuilder::from_config(app.handle(), &config)?
                .on_new_window(move |url, features| dialogs::on_new_window(&handle, url, features))
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            config::get_config,
            printing::inspect_printing,
            printing::print_labels,
            exporting::save_excel
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
