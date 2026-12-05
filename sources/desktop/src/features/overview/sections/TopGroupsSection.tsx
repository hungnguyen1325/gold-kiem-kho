import { Gem } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AsyncData } from "../../reports/lib/useAsyncData";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import type { OverviewData } from "../actions/overview";
import ChartCard from "../components/ChartCard";
import ChartSlot from "../components/ChartSlot";
import RankBars from "../components/RankBars";

/** Top nhóm hàng bán chạy trong kỳ (chỉ tên nhóm lá). */
export default function TopGroupsSection({ state, groups, className }: { state: AsyncData<unknown>; groups: OverviewData["topGroups"]; className?: string }) {
  const { t } = useTranslation();
  const items = groups.map((g) => ({
    id: g.id,
    label: g.name,
    value: g.qty,
    hint: t("dashboard.chart.top.revenue", { value: `${fmtMoney(g.revenue)} đ` }),
  }));

  return (
    <ChartCard className={className} title={t("dashboard.chart.top.title")} description={t("dashboard.chart.top.desc")}>
      <ChartSlot state={state} empty={items.length === 0 && { icon: Gem, title: t("dashboard.chart.top.empty"), description: t("dashboard.chart.top.emptyDesc") }}>
        <RankBars items={items} format={(n) => `${fmtNumber(n)} ${t("dashboard.unit.items")}`} />
      </ChartSlot>
    </ChartCard>
  );
}
