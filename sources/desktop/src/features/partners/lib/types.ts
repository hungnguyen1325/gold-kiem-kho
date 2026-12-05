import type { CodeGroup, CodeGroupInput } from "../../../components/ui/CodeGroupDialog";

/** Nhóm khách hàng / nhóm nhà cung cấp (một cấp, dùng chung mọi chi nhánh); khớp PartnerGroupResponse. */
export type PartnerGroup = CodeGroup;
export type PartnerGroupInput = CodeGroupInput;

export type Gender = "MALE" | "FEMALE" | "OTHER";

/** Phần chung của khách hàng và nhà cung cấp: thuộc một chi nhánh, mã không đổi sau khi lưu. */
export interface PartnerRow {
  id: string;
  branchId: string;
  groupId: string | null;
  code: string;
  active: boolean;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

/** Khách hàng; khớp CustomerResponse (features/partner/dtos). */
export interface Customer extends PartnerRow {
  fullName: string;
  phone: string | null;
  email: string | null;
  gender: Gender | null;
  /** yyyy-MM-dd */
  birthDate: string | null;
  address: string | null;
  idCardNumber: string | null;
  idCardIssuedDate: string | null;
  idCardIssuedPlace: string | null;
  taxCode: string | null;
  note: string | null;
}

/** Gửi khi thêm / sửa khách (CustomerRequest). Thêm mới bỏ trống mã = lấy số điện thoại. */
export type CustomerInput = Omit<Customer, "id" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">;

/** Nhà cung cấp; khớp SupplierResponse. */
export interface Supplier extends PartnerRow {
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxCode: string | null;
  note: string | null;
}

export type SupplierInput = Omit<Supplier, "id" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">;
