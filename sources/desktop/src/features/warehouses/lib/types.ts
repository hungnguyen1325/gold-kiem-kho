/** Kho, quầy; khớp WarehouseResponse của backend (features/inventory/dtos). */
export interface Warehouse {
  /** uuid kho. */
  id: string;
  /** uuid chi nhánh sở hữu kho (không đổi sau khi lưu). */
  branchId: string;
  /** uuid nhóm kho (dùng chung cho mọi chi nhánh); null = chưa phân nhóm. */
  groupId: string | null;
  code: string;
  name: string;
  address: string | null;
  description: string | null;
  active: boolean;
  createdAt: string;
  /** Tên người tạo; null nếu không rõ. */
  createdBy: string | null;
  updatedAt: string;
  /** Tên người sửa gần nhất. */
  updatedBy: string | null;
}

/** Dữ liệu gửi khi thêm / sửa kho (WarehouseRequest). Sửa phải gửi lại đúng chi nhánh và mã cũ. */
export interface WarehouseInput {
  branchId: string;
  groupId: string | null;
  code: string;
  name: string;
  address: string | null;
  description: string | null;
  active: boolean;
}

/** Nhóm kho (một cấp), dùng chung cho mọi chi nhánh; khớp WarehouseGroupResponse. */
export interface WarehouseGroup {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

/** Dữ liệu gửi khi thêm / sửa nhóm kho (WarehouseGroupRequest). Sửa phải gửi lại đúng mã cũ. */
export interface WarehouseGroupInput {
  code: string;
  name: string;
  description: string | null;
}
