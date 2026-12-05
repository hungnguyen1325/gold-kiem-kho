import { useCallback } from "react";
import { Factory } from "lucide-react";
import { useTranslation } from "react-i18next";
import { auditColumns, branchColumn, groupColumn, statusColumn, textColumn } from "../../components/ui/columns";
import type { Column } from "../../components/ui/DataTable";
import { supplierGroupsApi, suppliersApi } from "./actions/partners";
import SupplierDialog from "./components/SupplierDialog";
import type { Supplier } from "./lib/types";
import PartnerPage from "./PartnerPage";

/** Nhà cung cấp: nhóm dùng chung, nhà cung cấp thuộc riêng chi nhánh. */
export default function Suppliers() {
  const { t } = useTranslation();
  const searchText = useCallback((s: Supplier) => [s.name, s.contactPerson, s.phone, s.email, s.taxCode, s.address], []);
  return (
    <PartnerPage
      kind="suppliers"
      api={suppliersApi}
      groupApi={supplierGroupsApi}
      icon={Factory}
      label={(s) => s.name}
      searchText={searchText}
      Dialog={SupplierDialog}
      columns={({ branches, groups }): Column<Supplier>[] => [
        { key: "code", header: t("common.code"), width: 120, sortValue: (s) => s.code, render: (s) => <span className="font-semibold tracking-wide">{s.code}</span> },
        { key: "name", header: t("suppliers.col.name"), sortValue: (s) => s.name, render: (s) => <span className="font-medium">{s.name}</span>, title: (s) => s.name, minWidth: 160 },
        textColumn("contact", t("suppliers.col.contact"), 150, (s) => s.contactPerson),
        { key: "phone", header: t("common.phone"), width: 120, sortValue: (s) => s.phone, render: (s) => <span className="tabular-nums">{s.phone}</span> },
        branchColumn<Supplier>(t, branches),
        groupColumn<Supplier>(t, groups),
        textColumn("email", t("common.email"), 180, (s) => s.email),
        textColumn("taxCode", t("common.taxCode"), 120, (s) => s.taxCode),
        textColumn("address", t("common.address"), 220, (s) => s.address),
        textColumn("note", t("common.note"), 180, (s) => s.note),
        statusColumn<Supplier>(t, "common.trading", "common.notTrading"),
        ...auditColumns<Supplier>(t),
      ]}
    />
  );
}
