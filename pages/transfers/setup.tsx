import AdminLayout from "@/components/Layout/AdminLayout";
import SetupChecklist from "@/components/Transfers/SetupChecklist";
import { useT } from "@/lib/i18n/useT";

/** Transfers → Set-up: each city's readiness, apart from the rides (2026-11-27). Fleet, so inventory:read. */
export default function TransferSetupPage() {
  const { t } = useT();
  return (
    <AdminLayout title={t("nav.transfers.setup")} description={t("tr.setup.description")}>
      <SetupChecklist alwaysOpen />
    </AdminLayout>
  );
}
