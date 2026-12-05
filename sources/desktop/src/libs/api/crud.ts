import { authRequest } from "./session";

/** Các lời gọi danh sách / thêm / sửa / xóa của một tài nguyên REST (vd. "/customers"). */
export interface Crud<T, I> {
  list: (query?: Record<string, string | null | undefined>) => Promise<T[]>;
  create: (input: I) => Promise<T>;
  update: (id: string, input: I) => Promise<T>;
  remove: (id: string) => Promise<void>;
}

export function crud<T, I>(path: string): Crud<T, I> {
  return {
    list: (query) => {
      const q = Object.entries(query ?? {}).filter((e): e is [string, string] => !!e[1]);
      return authRequest<T[]>(q.length ? `${path}?${new URLSearchParams(q)}` : path);
    },
    create: (input) => authRequest<T>(path, { method: "POST", body: input }),
    update: (id, input) => authRequest<T>(`${path}/${id}`, { method: "PUT", body: input }),
    remove: (id) => authRequest<void>(`${path}/${id}`, { method: "DELETE" }),
  };
}
