import { crud } from "../../../libs/api";
import type { Customer, CustomerInput, PartnerGroup, PartnerGroupInput, Supplier, SupplierInput } from "../lib/types";

/** /customers: khách chưa xóa của mọi chi nhánh (lọc ?branchId=&keyword=). Xóa là xóa mềm. */
export const customersApi = crud<Customer, CustomerInput>("/customers");
/** /customer-groups: nhóm khách hàng dùng chung; không xóa được nhóm còn khách. */
export const customerGroupsApi = crud<PartnerGroup, PartnerGroupInput>("/customer-groups");
/** /suppliers: nhà cung cấp; không xóa được khi đã có hàng nhập từ nhà cung cấp đó. */
export const suppliersApi = crud<Supplier, SupplierInput>("/suppliers");
export const supplierGroupsApi = crud<PartnerGroup, PartnerGroupInput>("/supplier-groups");
