import type { Metadata } from "next";
import { addEquipmentAction, deleteEquipmentAction } from "@/app/actions/library";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { requireAdmin } from "@/server/auth/session";
import { listEquipment } from "@/server/library/service";
import { EQUIPMENT_KINDS, type EquipmentKind, labels } from "@/server/library/taxonomy";

export const metadata: Metadata = { title: "Equipment" };

const input = "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15";

export default async function AdminEquipmentPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const [{ notice, error }, equipment] = await Promise.all([searchParams, listEquipment()]);
  return (
    <>
      <PageHeader title="Equipment" description="The equipment list used by exercises and by the exercise filters." />
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Current equipment</CardTitle>
          <ul className="mt-3 divide-y divide-line">
            {equipment.map((e) => (
              <li key={e.slug} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-navy">
                  {e.name}
                  <Badge>{labels.equipmentKind[e.kind as EquipmentKind] ?? e.kind}</Badge>
                </span>
                <form action={deleteEquipmentAction}>
                  <input type="hidden" name="slug" value={e.slug} />
                  <Button variant="ghost" size="sm" aria-label={`Delete ${e.name}`}>
                    Delete
                  </Button>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-navy-soft">Equipment that is used by an exercise cannot be deleted.</p>
        </Card>
        <Card>
          <CardTitle>Add equipment</CardTitle>
          <form action={addEquipmentAction} className="mt-4 space-y-4">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-navy">
                Name
              </label>
              <input id="name" name="name" required minLength={2} maxLength={80} className={input} />
            </div>
            <div>
              <label htmlFor="kind" className="mb-1.5 block text-sm font-semibold text-navy">
                Kind
              </label>
              <select id="kind" name="kind" className={input}>
                {EQUIPMENT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {labels.equipmentKind[k]}
                  </option>
                ))}
              </select>
            </div>
            <Button>Add equipment</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
