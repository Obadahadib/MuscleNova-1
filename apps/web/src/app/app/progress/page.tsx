import type { Metadata } from "next";
import Link from "next/link";
import { deleteMeasurementAction } from "@/app/actions/training";
import { BarChart, LineChart } from "@/components/charts/charts";
import { MeasurementForm } from "@/components/forms/training-forms";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Notices, smallBox } from "@/components/ui/notices";
import { isoDate, shortDate } from "@/lib/training";
import { getProfile } from "@/server/auth/service";
import { requireUser } from "@/server/auth/session";
import { exerciseHistory, listMeasurements, personalRecords, trainedExercises, trainingSummary } from "@/server/training/progress";

export const metadata: Metadata = { title: "Progress" };

const month = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
const d = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const num = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 1 });

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-navy-soft">{label}</p>
      <p className="mt-1 text-2xl font-bold text-navy">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-navy-soft">{note}</p> : null}
    </div>
  );
}

function change(now: number, before: number): string {
  if (before === 0) return now === 0 ? "Same as last week" : "Nothing logged last week";
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? "Same as last week" : `${pct > 0 ? "+" : ""}${pct}% compared with last week`;
}

export default async function ProgressPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string; range?: string; exercise?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [summary, records, measurements, trained, profile] = await Promise.all([trainingSummary(user.id), personalRecords(user.id), listMeasurements(user.id), trainedExercises(user.id), getProfile(user.id)]);
  const monthly = sp.range === "months";
  const periods = monthly ? summary.months : summary.weeks;
  const label = (start: string) => (monthly ? month(start) : shortDate(start));
  const detail = (start: string) => (monthly ? new Date(start + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : `Week of ${shortDate(start)}`);
  const selected = trained.find((e) => e.id === sp.exercise) ?? trained[0];
  const history = selected ? await exerciseHistory(user.id, selected.id) : [];
  const weights = [...measurements].reverse().filter((m) => m.weightKg !== null);
  const planned = profile?.trainingDaysPerWeek;

  return (
    <>
      <PageHeader title="Progress" description="Your training history, personal records and body measurements. Only you can see this page." action={<ButtonLink href="/app/workouts" variant="secondary" size="sm">Workouts</ButtonLink>} />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Workouts this week" value={planned ? `${summary.thisWeek.sessions} of ${planned}` : String(summary.thisWeek.sessions)} note={planned ? "Completed, against your planned training days" : "Completed since Monday"} />
        <Stat label="Weekly streak" value={`${summary.streakWeeks} ${summary.streakWeeks === 1 ? "week" : "weeks"}`} note="Weeks in a row with at least one workout" />
        <Stat label="Volume this week" value={`${num(summary.thisWeek.volumeKg)} kg`} note={change(summary.thisWeek.volumeKg, summary.lastWeek.volumeKg)} />
        <Stat label="Workouts in total" value={String(summary.totalSessions)} note="Completed workouts" />
      </div>

      {summary.totalSessions === 0 ? (
        <div className="mt-5">
          <EmptyState title="No completed workouts yet">Log a workout and finish it, and your charts and personal records will appear here.</EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-navy">Training over time</h2>
            <div className="flex shrink-0 gap-1 whitespace-nowrap rounded-full border border-line bg-surface p-1 text-sm font-semibold">
              <Link href="/app/progress" className={`rounded-full px-3 py-1 ${monthly ? "text-navy-soft" : "bg-electric-tint text-electric-deep"}`} aria-current={monthly ? undefined : "true"}>
                12 weeks
              </Link>
              <Link href="/app/progress?range=months" className={`rounded-full px-3 py-1 ${monthly ? "bg-electric-tint text-electric-deep" : "text-navy-soft"}`} aria-current={monthly ? "true" : undefined}>
                6 months
              </Link>
            </div>
          </div>
          <div className="mt-3 grid gap-5 lg:grid-cols-2">
            <Card>
              <CardTitle>Completed workouts per {monthly ? "month" : "week"}</CardTitle>
              <div className="mt-3">
                <BarChart
                  title={`Completed workouts per ${monthly ? "month" : "week"}`}
                  unit="workouts"
                  labelHeading={monthly ? "Month" : "Week"}
                  valueHeading="Workouts"
                  data={periods.map((p) => ({ label: label(p.start), detail: detail(p.start), value: p.sessions }))}
                  target={!monthly && planned ? { value: planned, label: "Planned" } : undefined}
                />
              </div>
            </Card>
            <Card>
              <CardTitle>Training volume per {monthly ? "month" : "week"}</CardTitle>
              <p className="text-xs text-navy-soft">Weight × repetitions, added up over every set.</p>
              <div className="mt-3">
                <BarChart title={`Training volume per ${monthly ? "month" : "week"} in kilograms`} unit="kg" labelHeading={monthly ? "Month" : "Week"} valueHeading="Volume" data={periods.map((p) => ({ label: label(p.start), detail: detail(p.start), value: p.volumeKg }))} />
              </div>
            </Card>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Exercise performance</CardTitle>
                <form method="get" className="flex gap-2">
                  {monthly ? <input type="hidden" name="range" value="months" /> : null}
                  <select name="exercise" defaultValue={selected?.id} aria-label="Exercise" className={`${smallBox} w-56`}>
                    {trained.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" variant="secondary">
                    Show
                  </Button>
                </form>
              </div>
              {selected && history.length ? (
                <>
                  <p className="mt-1 text-xs text-navy-soft">Heaviest set of {selected.name} in each workout.</p>
                  <div className="mt-3">
                    <LineChart
                      title={`Heaviest set of ${selected.name} in each workout, in kilograms`}
                      unit="kg"
                      labelHeading="Workout"
                      valueHeading="Heaviest set"
                      data={history.map((h) => ({ label: d(h.date), detail: `${d(h.date)} · ${h.topReps} reps · ${h.sets} sets · ${num(h.volumeKg)} kg volume`, value: h.topWeightKg }))}
                    />
                  </div>
                </>
              ) : (
                <p className="mt-3 text-sm text-navy-soft">Nothing logged for this exercise yet.</p>
              )}
            </Card>
            <Card>
              <CardTitle>Personal records</CardTitle>
              <p className="text-xs text-navy-soft">Your heaviest logged set for each exercise.</p>
              <ul className="mt-3 divide-y divide-line">
                {records.map((r) => (
                  <li key={r.exerciseId} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-sm">
                    <Link href={`/app/progress?exercise=${r.exerciseId}`} className="font-semibold text-navy hover:text-electric-deep">
                      {r.name}
                    </Link>
                    <span className="text-navy-soft">
                      <strong className="text-navy">{r.weightKg === 0 ? "Bodyweight" : `${num(r.weightKg)} kg`}</strong> × {r.reps} · {d(r.date)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}

      <h2 className="mt-8 text-lg font-bold text-navy">Body measurements</h2>
      <div className="mt-3 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Body weight</CardTitle>
          {weights.length ? (
            <div className="mt-3">
              <LineChart title="Body weight over time in kilograms" unit="kg" valueHeading="Weight" data={weights.map((m) => ({ label: shortDate(m.measuredOn), value: Math.round(m.weightKg! * 10) / 10 }))} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-navy-soft">No weigh-ins yet. Add one on the right to start the chart.</p>
          )}
          {measurements.length ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-electric-deep">All entries ({measurements.length})</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <thead className="text-xs text-navy-soft">
                    <tr>
                      {["Date", "Weight", "Waist", "Chest", "Hips", "Arm", "Thigh", ""].map((h) => (
                        <th key={h} className="px-2 py-1.5 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {measurements.map((m) => (
                      <tr key={m.id}>
                        <td className="px-2 py-1.5 font-semibold text-navy">{shortDate(m.measuredOn)}</td>
                        {[m.weightKg, m.waistCm, m.chestCm, m.hipsCm, m.armCm, m.thighCm].map((v, i) => (
                          <td key={i} className="px-2 py-1.5 text-navy">
                            {v === null ? "—" : `${num(v)} ${i === 0 ? "kg" : "cm"}`}
                          </td>
                        ))}
                        <td className="px-2 py-1.5 text-right">
                          <form action={deleteMeasurementAction}>
                            <input type="hidden" name="id" value={m.id} />
                            <button className="text-xs font-semibold text-danger hover:underline" aria-label={`Delete the entry for ${shortDate(m.measuredOn)}`}>
                              Delete
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </Card>
        <Card>
          <CardTitle>Add an entry</CardTitle>
          <div className="mt-3">
            <MeasurementForm today={isoDate(new Date())} />
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardTitle>Progress photos</CardTitle>
        <p className="mt-2 text-sm text-navy-soft">Not available yet. Private photo storage is planned for a later phase; nothing can be uploaded today.</p>
      </Card>
    </>
  );
}
