import { invoke } from "@tauri-apps/api/core";

/** Cấu hình ứng dụng do Rust cung cấp (src-tauri/src/config.rs, command `get_config`). */
export interface AppConfig {
  app: { name: string; version: string };
  system: { theme: string; language: string };
  api: {
    /** Gốc API backend, gồm cả /api, không có "/" ở cuối. */
    appUrl: string;
    vatUrl: string;
  };
}

let cached: Promise<AppConfig> | null = null;

/** Lấy cấu hình một lần rồi dùng lại; lỗi thì lần sau hỏi lại Rust. */
export function getConfig(): Promise<AppConfig> {
  cached ??= invoke<AppConfig>("get_config").catch((err) => {
    cached = null;
    throw err;
  });
  return cached;
}
