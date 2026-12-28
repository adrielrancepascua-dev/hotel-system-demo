"use client";

import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import { reservationSourceLabels, roomStatusLabels } from "@/lib/constants";
import { formatMoney, timeAgo } from "@/lib/demo";
import { computeMetrics } from "@/lib/metrics";
import { useDemoStore } from "@/lib/store/DemoStore";

function ReportRow({ name, detail, value }: { name: string; detail: string; value: string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <span className="min-w-0">
        <span className="block font-semibold text-navy">{name}</span>
        <span className="block text-sm text-muted">{detail}</span>
      </span>
      <span className="shrink-0 font-semibold text-navy">{value}</span>
    </li>
  );
}

export function ReportsPanel() {
  const { state, hydrated, resetDemo } = useDemoStore();
  const { notify } = useToast();

  if (!hydrated) {
    return <PanelSkeleton label="Loading reports" />;
  }

  const metrics = computeMetrics(state);
  const cards = [
    { label: "Collected today", value: formatMoney(metrics.revenueToday) },
    { label: "Collected this month", value: formatMoney(metrics.revenueMtd) },
    { label: "Still to collect", value: formatMoney(metrics.unpaidBalance) },
    {
      label: "Rooms filled",
      value: `${metrics.occupiedRooms} of ${metrics.totalRooms}`,
    },
  ];

  return (
    <section className="mx-auto w-full max-w-4xl px-3 py-3 sm:px-6 sm:py-5">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="hotel-card flex min-w-0 flex-col justify-between p-3.5 sm:p-4">
            <p className="text-sm font-semibold text-muted">{card.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy">{card.value}</p>
          </article>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <article className="hotel-card px-4 pt-4">
          <h2 className="text-lg font-bold leading-tight text-navy">This month by room type</h2>
          <ul className="mt-1 divide-y divide-border">
            {metrics.byRoomType.map((row) => (
              <ReportRow
                key={row.name}
                name={row.name}
                detail={`${row.occupied} of ${row.total} rooms filled`}
                value={formatMoney(row.revenue)}
              />
            ))}
          </ul>
        </article>

        <article className="hotel-card px-4 pt-4">
          <h2 className="text-lg font-bold leading-tight text-navy">This month by booking type</h2>
          <ul className="mt-1 divide-y divide-border">
            {metrics.bySource.map((row) => (
              <ReportRow
                key={row.source}
                name={
                  reservationSourceLabels[
                    row.source as keyof typeof reservationSourceLabels
                  ] ?? row.source
                }
                detail={`${row.count} booking${row.count === 1 ? "" : "s"}`}
                value={formatMoney(row.revenue)}
              />
            ))}
          </ul>
        </article>
      </div>

      <details className="hotel-card mt-4 px-4">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between font-semibold text-navy">
          More details
          <span aria-hidden="true" className="text-muted">
            ▾
          </span>
        </summary>
        <ul className="divide-y divide-border border-t border-border">
          <ReportRow
            name="Average room price"
            detail="For each filled room, per night (ADR)"
            value={formatMoney(metrics.adr)}
          />
          <ReportRow
            name="Income per room"
            detail="Counting empty rooms too (RevPAR)"
            value={formatMoney(metrics.revpar)}
          />
        </ul>
        <h3 className="border-t border-border pt-3 font-semibold text-navy">
          Latest room changes
        </h3>
        <ul className="pb-3 text-sm">
          {state.statusEvents.slice(0, 5).map((event) => {
            const room = state.rooms.find((r) => r.id === event.room_id);
            const staff = state.staff.find((s) => s.id === event.staff_id);
            return (
              <li key={event.id} className="py-1.5 text-navy">
                Room {room?.room_number}: {roomStatusLabels[event.to_status]}
                <span className="block text-muted">
                  {timeAgo(event.at)}
                  {staff ? ` by ${staff.name}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </details>

      <button
        type="button"
        onClick={() => {
          if (
            window.confirm(
              "Reset all rooms, guests, bills, and requests back to the sample hotel data?",
            )
          ) {
            resetDemo();
            notify("Sample data restored");
          }
        }}
        className="staff-mode-action staff-mode-action-secondary mt-4"
      >
        Reset sample data
      </button>
    </section>
  );
}
