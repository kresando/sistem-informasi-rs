"use client";

import dynamic from "next/dynamic";

const BillingDashboard = dynamic(
  () =>
    import("@/components/billing-dashboard").then(
      (module) => module.BillingDashboard,
    ),
  {
    ssr: false,
    loading: () => null,
  },
);

export function BillingDashboardClient() {
  return <BillingDashboard />;
}
