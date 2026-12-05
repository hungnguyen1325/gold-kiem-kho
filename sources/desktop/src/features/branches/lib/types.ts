/** Chi nhánh, khớp BranchResponse của backend (features/organization/dtos). */
export interface Branch {
  /** uuid chi nhánh. */
  id: string;
  /** uuid nhóm chi nhánh; null = chưa phân nhóm. */
  groupId: string | null;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxCode: string | null;
  /** Chi nhánh chính (chỉ một). */
  main: boolean;
  active: boolean;
  createdAt: string;
  /** Tên người tạo (họ tên hoặc tên đăng nhập); null nếu không rõ. */
  createdBy: string | null;
  updatedAt: string;
  /** Tên người sửa gần nhất. */
  updatedBy: string | null;
}

/** Dữ liệu gửi khi thêm / sửa chi nhánh (BranchRequest). */
export interface BranchInput {
  groupId: string | null;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxCode: string | null;
  active: boolean;
}

/** Nhóm chi nhánh, dạng phẳng (BranchGroupResponse); cây dựng theo parentId. */
export interface BranchGroup {
  id: string;
  /** null = nhóm gốc. */
  parentId: string | null;
  name: string;
  sortOrder: number;
}
