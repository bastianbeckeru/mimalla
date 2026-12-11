import { Suspense } from "react";
import ClientSideDashboard, {
  DashboardLoader,
} from "@/components/dashboard/client-side-dashboard";
import { getCatalog } from "@/server/catalog";

async function DashboardWithCatalog() {
  return <ClientSideDashboard catalog={await getCatalog()} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoader />}>
      <DashboardWithCatalog />
    </Suspense>
  );
}
