import type { TFunction } from "i18next";
import { ApiError, NetworkError } from "../../../libs/api";

/** Câu báo lỗi cho người dùng: lỗi từ server dùng thông báo của server. */
export function errorText(err: unknown, t: TFunction): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof NetworkError) return t("branches.error.network");
  return t("branches.error.unknown");
}
