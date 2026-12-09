import { Suspense } from "react";
import ClientSideDashboard, {
  DashboardLoader,
} from "@/components/dashboard/client-side-dashboard";
import { getCatalog } from "@/server/catalog";

export default async function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoader />}>
      <ClientSideDashboard catalog={await getCatalog()} />
    </Suspense>
  );
}
