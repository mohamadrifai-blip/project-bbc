import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createShipment } from "../actions";
import { ShipmentFields, shipmentOptions } from "../shipment-fields";

export const metadata = { title: "New shipment" };

export default async function NewShipmentPage() {
  await requireRole(CAN.manageShipments);
  const options = await shipmentOptions(await createClient());
  return (
    <>
      <Link href="/shipments" className="text-sm text-muted-foreground hover:underline">← Shipments</Link>
      <PageHeader title="New shipment" description="Inbound only. Add PO lines on the next page; one shipment can carry several POs (D-16)." />
      <div className="max-w-3xl">
          <ActionForm action={createShipment} submitLabel="Create shipment">
            <ShipmentFields {...options} />
          </ActionForm>
        </div>
    </>
  );
}
