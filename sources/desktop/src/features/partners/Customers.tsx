import { useCallback } from "react";
import { UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { auditColumns, branchColumn, groupColumn, statusColumn, textColumn } from "../../components/ui/columns";
import type { Column } from "../../components/ui/DataTable";
import { fmtDate } from "../products/lib/catalog";
import { customerGroupsApi, customersApi } from "./actions/partners";
import CustomerDialog from "./components/CustomerDialog";
import type { Customer } from "./lib/types";
import PartnerPage from "./PartnerPage";

/** Khách hàng: nhóm khách dùng chung, khách thuộc riêng chi nhánh. */
export default function Customers() {
  const { t } = useTranslation();
  const searchText = useCallback((c: Customer) => [c.fullName, c.phone, c.email, c.idCardNumber, c.address], []);
  return (
    <PartnerPage
      kind="customers"
      api={customersApi}
      groupApi={customerGroupsApi}
      icon={UsersRound}
      label={(c) => c.fullName}
      searchText={searchText}
      Dialog={CustomerDialog}
      columns={({ branches, groups }): Column<Customer>[] => [
        { key: "code", header: t("common.code"), width: 120, sortValue: (c) => c.code, render: (c) => <span className="font-semibold tracking-wide tabular-nums">{c.code}</span> },
        { key: "name", header: t("customers.col.name"), sortValue: (c) => c.fullName, render: (c) => <span className="font-medium">{c.fullName}</span>, title: (c) => c.fullName, minWidth: 160 },
        { key: "phone", header: t("common.phone"), width: 120, sortValue: (c) => c.phone, render: (c) => <span className="tabular-nums">{c.phone}</span> },
        textColumn("gender", t("customers.col.gender"), 80, (c) => (c.gender ? t(`customers.gender.${c.gender}`) : null)),
        {
          key: "birthDate",
          header: t("customers.col.birthDate"),
          width: 104,
          align: "center",
          sortValue: (c) => c.birthDate,
          render: (c) => <span className="text-stone-600 tabular-nums">{c.birthDate ? fmtDate(c.birthDate) : ""}</span>,
        },
        textColumn("idCard", t("customers.col.idCard"), 130, (c) => c.idCardNumber),
        branchColumn<Customer>(t, branches),
        groupColumn<Customer>(t, groups),
        textColumn("email", t("common.email"), 180, (c) => c.email),
        textColumn("address", t("common.address"), 220, (c) => c.address),
        textColumn("note", t("common.note"), 180, (c) => c.note),
        statusColumn<Customer>(t, "common.trading", "common.notTrading"),
        ...auditColumns<Customer>(t),
      ]}
    />
  );
}
