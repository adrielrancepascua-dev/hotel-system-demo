"use client";

import { useState } from "react";
import Link from "next/link";

import { ChargeForm, PaymentForm } from "@/components/BillForms";
import { FilterTiles } from "@/components/FilterTiles";
import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import { paymentMethodLabels } from "@/lib/constants";
import { formatDay, formatMoney, todayIso } from "@/lib/demo";
import { folioBalance } from "@/lib/metrics";
import { useDemoStore } from "@/lib/store/DemoStore";

type BillFilter = "unpaid" | "paid";

export function BillingPanel() {
  const { state, hydrated, addCharge, addPayment, closeFolio } = useDemoStore();
  const { notify } = useToast();
  const [filter, setFilter] = useState<BillFilter>("unpaid");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [openForm, setOpenForm] = useState<"pay" | "charge" | null>(null);

  if (!hydrated) {
    return <PanelSkeleton label="Loading bills" />;
  }

  const today = todayIso();
  const bills = state.folios.flatMap((folio) => {
    const reservation = state.reservations.find((r) => r.id === folio.reservation_id);
    if (!reservation) return [];
    return [
      {
        folio,
        reservation,
        roomNumber:
          state.rooms.find((r) => r.id === reservation.room_id)?.room_number ?? "?",
        balance: folioBalance(folio.id, state.charges, state.payments),
      },
    ];
  });
  // Whoever leaves first is who the desk needs to collect from first.
  const unpaid = bills
    .filter((bill) => bill.balance > 0)
    .sort((a, b) =>
      a.reservation.check_out_date.localeCompare(b.reservation.check_out_date),
    );
  const paid = bills
    .filter((bill) => bill.balance <= 0)
    .sort((a, b) => b.folio.created_at.localeCompare(a.folio.created_at));
  const visible = filter === "unpaid" ? unpaid : paid;
  const unpaidTotal = unpaid.reduce((sum, bill) => sum + bill.balance, 0);

  const selected = bills.find((bill) => bill.folio.id === selectedId) ?? null;
  const charges = selected
    ? state.charges.filter((c) => c.folio_id === selected.folio.id)
    : [];
  const payments = selected
    ? state.payments.filter((p) => p.folio_id === selected.folio.id)
    : [];

  function openBill(id: number | null) {
    setSelectedId(id);
    setOpenForm(null);
    // On phones the bill replaces the list, so start it from the top.
    if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo(0, 0);
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-6 sm:py-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={selected ? "hidden lg:block" : ""}>
          <FilterTiles
            label="Show bills"
            active={filter}
            onSelect={setFilter}
            tiles={[
              {
                key: "unpaid",
                label: "To pay",
                count: unpaid.length,
                color: "text-rose-700 dark:text-rose-400",
              },
              {
                key: "paid",
                label: "Fully paid",
                count: paid.length,
                color: "text-emerald-700 dark:text-emerald-400",
              },
            ]}
          />

          <h2 className="mt-4 text-lg font-bold leading-tight text-navy">
            {filter === "unpaid"
              ? `${formatMoney(unpaidTotal)} left to collect`
              : "Fully paid bills"}
          </h2>
          <p className="text-sm text-muted">Tap a guest to open the bill.</p>

          {visible.length === 0 ? (
            <p className="hotel-card mt-3 px-4 py-8 text-center text-muted">
              {filter === "unpaid" ? "Everyone has paid." : "No paid bills yet."}
            </p>
          ) : (
            <div className="hotel-card mt-3 divide-y divide-border overflow-hidden">
              {visible.map((bill) => (
                <button
                  key={bill.folio.id}
                  type="button"
                  aria-pressed={bill.folio.id === selectedId}
                  onClick={() => openBill(bill.folio.id)}
                  className="hotel-row text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold">
                      {bill.reservation.guest_name}
                    </span>
                    <span className="block text-sm text-muted">
                      Room {bill.roomNumber} ·{" "}
                      {bill.reservation.status === "checked_out"
                        ? "Checked out"
                        : bill.reservation.check_out_date <= today
                          ? "Leaves today"
                          : `Leaves ${formatDay(bill.reservation.check_out_date)}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold">
                    {bill.balance > 0 ? formatMoney(bill.balance) : "Paid"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {selected ? (
          <article
            key={selected.folio.id}
            aria-label={`Bill for ${selected.reservation.guest_name}`}
            className="hotel-card hotel-animate-fade h-fit p-4 sm:p-5 lg:sticky lg:top-20"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-navy">
                  {selected.reservation.guest_name}
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Room {selected.roomNumber} ·{" "}
                  {formatDay(selected.reservation.check_in_date)} to{" "}
                  {formatDay(selected.reservation.check_out_date)}
                </p>
              </div>
              <button
                type="button"
                className="hotel-btn hotel-btn-secondary min-h-11 shrink-0"
                onClick={() => openBill(null)}
              >
                Back
              </button>
            </div>

            <ul className="mt-4 divide-y divide-border border-y border-border text-sm text-navy">
              {charges.map((charge) => (
                <li key={`c${charge.id}`} className="flex justify-between gap-3 py-2.5">
                  <span>{charge.description}</span>
                  <span className="shrink-0">{formatMoney(charge.amount)}</span>
                </li>
              ))}
              {payments.map((payment) => (
                <li
                  key={`p${payment.id}`}
                  className="flex justify-between gap-3 py-2.5 text-emerald-700 dark:text-emerald-400"
                >
                  <span>Paid with {paymentMethodLabels[payment.method]}</span>
                  <span className="shrink-0">−{formatMoney(payment.amount)}</span>
                </li>
              ))}
            </ul>

            <p className="mt-3 text-2xl font-bold text-navy">
              {selected.balance > 0
                ? `${formatMoney(selected.balance)} to pay`
                : "Fully paid"}
            </p>

            <div className="mt-4 space-y-2">
              {selected.balance > 0 && openForm !== "pay" && (
                <button
                  type="button"
                  className="staff-mode-action staff-mode-action-primary"
                  onClick={() => setOpenForm("pay")}
                >
                  Take payment
                </button>
              )}
              {selected.balance > 0 && openForm === "pay" && (
                <div className="rounded-xl border border-border bg-cream p-3">
                  <PaymentForm
                    key={selected.balance}
                    balance={selected.balance}
                    submitLabel="Save payment"
                    onPay={(amount, method) => {
                      addPayment(selected.folio.id, amount, method);
                      // Nothing more can be added once the guest has gone and paid.
                      if (
                        amount >= selected.balance &&
                        selected.reservation.status === "checked_out"
                      ) {
                        closeFolio(selected.folio.id);
                      }
                      notify(
                        `${formatMoney(amount)} received · ${paymentMethodLabels[method]}`,
                      );
                      setOpenForm(null);
                    }}
                  />
                </div>
              )}
              {selected.folio.status === "open" && (
                <button
                  type="button"
                  className="staff-mode-action staff-mode-action-secondary"
                  onClick={() => setOpenForm(openForm === "charge" ? null : "charge")}
                >
                  {openForm === "charge" ? "Hide charges" : "Add charge"}
                </button>
              )}
            </div>

            {openForm === "charge" && selected.folio.status === "open" && (
              <ChargeForm
                onAdd={(description, amount) => {
                  addCharge(selected.folio.id, description, amount, "other");
                  notify(`Added ${formatMoney(amount)} to the bill`);
                  setOpenForm(null);
                }}
              />
            )}

            <Link
              href={`/billing/${selected.folio.id}`}
              className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-gold underline"
            >
              View or print receipt
            </Link>
          </article>
        ) : (
          <div className="hotel-card hidden h-fit p-8 text-center lg:block">
            <p className="text-lg font-bold text-navy">Pick a guest</p>
            <p className="mt-1 text-sm text-muted">Their bill will open here.</p>
          </div>
        )}
      </div>
    </section>
  );
}
