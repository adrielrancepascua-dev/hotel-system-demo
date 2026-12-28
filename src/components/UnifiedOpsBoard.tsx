"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";

import { CheckInModal } from "@/components/CheckInModal";
import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import {
  paymentMethodLabels,
  requestTypeLabels,
  roomStatusStyles,
} from "@/lib/constants";
import { formatDay, formatMoney, todayIso } from "@/lib/demo";
import {
  folioBalance,
  getActiveReservation,
  getBookedReservation,
  getFolioForReservation,
  getRoomType,
} from "@/lib/metrics";
import { useDemoStore } from "@/lib/store/DemoStore";
import type { PaymentMethod, RoomRecord, RoomStatus } from "@/lib/types";

type DeskFilter =
  | "all"
  | "available"
  | "occupied"
  | "clean"
  | "broken"
  | "leaving"
  | "reserved";

const statusTiles: Array<{
  filter: DeskFilter;
  label: string;
  color: string;
}> = [
  {
    filter: "available",
    label: "Available",
    color: "text-emerald-700 dark:text-emerald-400",
  },
  { filter: "occupied", label: "Occupied", color: "text-rose-700 dark:text-rose-400" },
  { filter: "clean", label: "To clean", color: "text-amber-700 dark:text-amber-400" },
  { filter: "broken", label: "Broken", color: "text-slate-600 dark:text-slate-300" },
];

const filterTitles: Record<DeskFilter, string> = {
  all: "All rooms",
  available: "Available rooms",
  occupied: "Occupied rooms",
  clean: "Rooms to clean",
  broken: "Broken rooms",
  leaving: "Leaving today",
  reserved: "Reserved rooms",
};

const quickCharges: Array<[string, number]> = [
  ["Extra towels", 150],
  ["Late checkout", 500],
  ["Minibar", 250],
  ["Laundry", 300],
];

export function UnifiedOpsBoard() {
  const {
    state,
    hydrated,
    updateRoomStatus,
    checkOutGuest,
    addCharge,
    addPayment,
    completeRequest,
    activateBookedReservation,
    cancelReservation,
  } = useDemoStore();
  const { notify } = useToast();

  const [filter, setFilter] = useState<DeskFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"idle" | "pay">("idle");
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("gcash");
  const [chargeDesc, setChargeDesc] = useState("Extra towels");
  const [chargeAmount, setChargeAmount] = useState(150);
  const [showCharge, setShowCharge] = useState(false);
  const [isPanelClosing, setIsPanelClosing] = useState(false);
  const actionsPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (selectedRoomId === null) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const id = window.requestAnimationFrame(() => {
      actionsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [selectedRoomId]);

  const today = todayIso();

  /** Every group a room belongs to. Tile counts and the list both read from this. */
  const roomsByFilter = useMemo(() => {
    const groups: Record<DeskFilter, RoomRecord[]> = {
      all: state.rooms,
      available: [],
      occupied: [],
      clean: [],
      broken: [],
      leaving: [],
      reserved: [],
    };
    for (const room of state.rooms) {
      if (room.status === "ready") {
        const held = getBookedReservation(room.id, state.reservations);
        groups[held ? "reserved" : "available"].push(room);
      } else if (room.status === "occupied") {
        groups.occupied.push(room);
        const stay = getActiveReservation(room.id, state.reservations);
        if (stay?.status === "checked_in" && stay.check_out_date <= today) {
          groups.leaving.push(room);
        }
      } else if (room.status === "maintenance") {
        groups.broken.push(room);
      } else {
        groups.clean.push(room);
      }
    }
    return groups;
  }, [state.rooms, state.reservations, today]);

  // Searching always looks through every room, whichever group is open.
  const search = query.trim().toLowerCase();
  const rooms = search
    ? state.rooms.filter((room) => {
        const guest = getActiveReservation(room.id, state.reservations)?.guest_name ?? "";
        return (
          room.room_number.toLowerCase().includes(search) ||
          guest.toLowerCase().includes(search)
        );
      })
    : roomsByFilter[filter];

  const selectedRoom = state.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedType = selectedRoom
    ? getRoomType(selectedRoom, state.roomTypes)
    : undefined;
  const activeReservation = selectedRoom
    ? getActiveReservation(selectedRoom.id, state.reservations)
    : undefined;
  const bookedHold = selectedRoom
    ? getBookedReservation(selectedRoom.id, state.reservations)
    : undefined;
  const activeFolio =
    activeReservation?.status === "checked_in"
      ? getFolioForReservation(activeReservation.id, state.folios)
      : undefined;
  const balance = activeFolio
    ? folioBalance(activeFolio.id, state.charges, state.payments)
    : 0;
  const folioCharges = activeFolio
    ? state.charges.filter((c) => c.folio_id === activeFolio.id)
    : [];

  const pendingRequests = state.requests.filter((r) => r.status === "pending");
  const roomRequests = selectedRoom
    ? pendingRequests.filter((r) => r.room_number === selectedRoom.room_number)
    : [];

  function clearRoomPanel() {
    setIsPanelClosing(true);
    setCheckoutStep("idle");
    setShowCharge(false);
    setShowCheckIn(false);
    window.setTimeout(() => {
      setSelectedRoomId(null);
      setIsPanelClosing(false);
    }, 220);
  }

  useEffect(() => {
    if (selectedRoomId === null || showCheckIn) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") clearRoomPanel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedRoomId, showCheckIn]);

  /** Every status change is reversible — desk staff tap fast and misclick. */
  function changeRoomStatus(roomId: number, nextStatus: RoomStatus, message: string) {
    const previousStatus = state.rooms.find((r) => r.id === roomId)?.status;
    updateRoomStatus(roomId, nextStatus);
    notify(message, {
      onUndo: previousStatus
        ? () => updateRoomStatus(roomId, previousStatus)
        : undefined,
    });
    clearRoomPanel();
  }

  function finishCheckout(closeTheBill: boolean) {
    if (!selectedRoom) return;
    const roomNumber = selectedRoom.room_number;
    checkOutGuest(selectedRoom.id, closeTheBill);
    setShowCharge(false);
    notify(`Room ${roomNumber} checked out. Tell housekeeping to clean it.`);
    clearRoomPanel();
  }

  function handleTakePaymentThenCheckout() {
    if (!selectedRoom || !activeFolio) return;
    const amount = payAmount > 0 ? payAmount : balance;
    if (amount > 0) {
      addPayment(activeFolio.id, amount, payMethod);
    }
    // A part payment leaves the bill open so the rest still shows as unpaid.
    finishCheckout(amount >= balance);
  }

  function toggleFilter(next: DeskFilter) {
    setQuery("");
    setFilter((current) => (current === next ? "all" : next));
  }

  if (!hydrated) {
    return <PanelSkeleton label="Loading front desk" />;
  }

  const roomSelected = selectedRoom != null;
  const roomNumbers = (list: RoomRecord[]) =>
    list.map((room) => room.room_number).join(", ");
  const { leaving, reserved } = roomsByFilter;
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-5">
      <div
        role="group"
        aria-label="Show rooms by status"
        className={`grid grid-cols-4 gap-2 sm:gap-3 ${roomSelected ? "hidden lg:grid" : ""}`}
      >
        {statusTiles.map(({ filter: tileFilter, label, color }) => {
          const isActive = !search && filter === tileFilter;
          return (
            <button
              key={tileFilter}
              type="button"
              aria-pressed={isActive}
              onClick={() => toggleFilter(tileFilter)}
              className={`hotel-card min-w-0 px-1 py-2.5 text-center sm:py-4 ${
                isActive ? "border-gold ring-2 ring-gold" : ""
              }`}
            >
              <span className={`block text-2xl font-bold leading-none sm:text-3xl ${color}`}>
                {roomsByFilter[tileFilter].length}
              </span>
              <span className="mt-1.5 block text-xs font-semibold text-navy sm:text-sm">
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {(leaving.length > 0 || reserved.length > 0 || pendingRequests.length > 0) && (
        <div
          className={`hotel-card divide-y divide-border overflow-hidden ${roomSelected ? "hidden lg:block" : ""}`}
        >
          {leaving.length > 0 && (
            <button
              type="button"
              aria-pressed={!search && filter === "leaving"}
              onClick={() => toggleFilter("leaving")}
              className="hotel-row"
            >
              <span className="shrink-0 font-semibold">Leaving today</span>
              <span className="hotel-row-detail">{roomNumbers(leaving)}</span>
            </button>
          )}
          {reserved.length > 0 && (
            <button
              type="button"
              aria-pressed={!search && filter === "reserved"}
              onClick={() => toggleFilter("reserved")}
              className="hotel-row"
            >
              <span className="shrink-0 font-semibold">Reserved</span>
              <span className="hotel-row-detail">{roomNumbers(reserved)}</span>
            </button>
          )}
          {pendingRequests.length > 0 && (
            <Link href="/requests" className="hotel-row">
              <span className="shrink-0 font-semibold">Guest requests</span>
              <span className="hotel-row-detail">{pendingRequests.length} waiting</span>
            </Link>
          )}
        </div>
      )}

      <div className={`mt-1 ${roomSelected ? "hidden lg:block" : ""}`}>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold leading-tight text-navy">
              {search ? "Search results" : filterTitles[filter]}
            </h2>
            <p className="text-sm text-muted">Tap a room to open it.</p>
          </div>
          {(search || filter !== "all") && (
            <button
              type="button"
              className="hotel-btn hotel-btn-secondary min-h-11 shrink-0"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Show all
            </button>
          )}
        </div>
        <label htmlFor="room-search" className="sr-only">
          Search room number or guest name
        </label>
        <input
          id="room-search"
          type="search"
          inputMode="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search room or guest name"
          className="hotel-input mt-2"
        />
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <aside
          ref={actionsPanelRef}
          aria-label="Room actions"
          className={`hotel-card hotel-card-accent order-1 h-fit p-3.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-5 lg:sticky lg:top-20 lg:order-2 ${
            selectedRoom ? "block" : "hidden lg:block"
          } ${isPanelClosing ? "pointer-events-none translate-x-3 opacity-0" : "translate-x-0 opacity-100"}`}
        >
          {selectedRoom ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold text-navy">
                    Room {selectedRoom.room_number}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {bookedHold && selectedRoom.status === "ready"
                      ? "Reserved"
                      : roomStatusStyles[selectedRoom.status].label}
                    {selectedType
                      ? ` · ${selectedType.name}, ${formatMoney(selectedType.base_rate)} a night`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className="hotel-btn hotel-btn-secondary min-h-11 shrink-0 px-4 text-sm lg:hidden"
                  onClick={clearRoomPanel}
                >
                  Back
                </button>
              </div>
              {activeReservation?.status === "checked_in" && (
                <div className="mt-4">
                  <p className="text-lg font-semibold text-navy">
                    {activeReservation.guest_name}
                  </p>
                  <p className="text-sm text-muted">
                    {activeReservation.check_out_date <= today
                      ? "Leaves today"
                      : `Leaves ${formatDay(activeReservation.check_out_date)}`}
                    {activeReservation.phone ? ` · ${activeReservation.phone}` : ""}
                  </p>
                  {activeFolio && (
                    <p className="mt-2 text-lg font-bold text-navy">
                      {balance > 0 ? `${formatMoney(balance)} to pay` : "Fully paid"}
                    </p>
                  )}
                </div>
              )}

              {selectedRoom.status === "occupied" &&
                roomRequests.map((request) => (
                  <div key={request.id} className="mt-3 flex items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-navy">
                      <span className="font-semibold">
                        Request: {requestTypeLabels[request.request_type]}
                      </span>
                      {request.notes && (
                        <span className="block text-muted">{request.notes}</span>
                      )}
                    </p>
                    <button
                      type="button"
                      className="hotel-btn hotel-btn-secondary min-h-11 shrink-0"
                      onClick={() => {
                        completeRequest(request.id);
                        notify(
                          `Done: ${requestTypeLabels[request.request_type]} · Room ${request.room_number}`,
                        );
                      }}
                    >
                      Done
                    </button>
                  </div>
                ))}

              <div className="hotel-divider my-3" />

              <div className="space-y-2">
                {selectedRoom.status === "ready" && (
                  <>
                    {bookedHold ? (
                      <>
                        <p className="rounded-lg bg-cream px-3 py-2 text-sm text-navy">
                          Reserved for <strong>{bookedHold.guest_name}</strong> · arriving{" "}
                          {formatDay(bookedHold.check_in_date)}
                        </p>
                        <button
                          type="button"
                          className="staff-mode-action staff-mode-action-primary"
                          onClick={() => {
                            const ok = activateBookedReservation(bookedHold.id);
                            if (ok) {
                              notify(
                                `${bookedHold.guest_name} checked in · Room ${selectedRoom.room_number}`,
                              );
                              clearRoomPanel();
                            } else {
                              notify("Could not check in. The room must be Available.", {
                                tone: "error",
                              });
                            }
                          }}
                        >
                          Check in {bookedHold.guest_name.split(" ")[0]}
                        </button>
                        <button
                          type="button"
                          className="staff-mode-action staff-mode-action-secondary"
                          onClick={() => {
                            if (
                              !window.confirm(
                                `Cancel the booking for ${bookedHold.guest_name}?`,
                              )
                            ) {
                              return;
                            }
                            cancelReservation(bookedHold.id);
                            notify(`Booking cancelled · Room ${selectedRoom.room_number}`);
                            clearRoomPanel();
                          }}
                        >
                          Cancel booking
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="staff-mode-action staff-mode-action-primary"
                        onClick={() => setShowCheckIn(true)}
                      >
                        Check in guest
                      </button>
                    )}
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-secondary"
                      onClick={() =>
                        changeRoomStatus(
                          selectedRoom.id,
                          "maintenance",
                          `Room ${selectedRoom.room_number} marked broken`,
                        )
                      }
                    >
                      Mark as broken
                    </button>
                  </>
                )}

                {selectedRoom.status === "occupied" && checkoutStep === "idle" && (
                  <>
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-primary"
                      onClick={() => {
                        setPayAmount(balance);
                        setCheckoutStep("pay");
                      }}
                    >
                      Check out
                    </button>
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-secondary"
                      onClick={() => setShowCharge((v) => !v)}
                    >
                      {showCharge ? "Hide charges" : "Add charge"}
                    </button>
                  </>
                )}

                {(selectedRoom.status === "needs_cleaning" ||
                  selectedRoom.status === "cleaning") && (
                  <>
                    <p className="rounded-lg border border-amber-300/50 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                      Tell housekeeping. When they finish, tap the button below.
                    </p>
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-primary"
                      onClick={() =>
                        changeRoomStatus(
                          selectedRoom.id,
                          "ready",
                          `Room ${selectedRoom.room_number} is available`,
                        )
                      }
                    >
                      Room is clean
                    </button>
                    {selectedRoom.status === "needs_cleaning" && (
                      <button
                        type="button"
                        className="staff-mode-action staff-mode-action-secondary"
                        onClick={() =>
                          changeRoomStatus(
                            selectedRoom.id,
                            "cleaning",
                            `Room ${selectedRoom.room_number} is being cleaned`,
                          )
                        }
                      >
                        Cleaning has started
                      </button>
                    )}
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-secondary"
                      onClick={() =>
                        changeRoomStatus(
                          selectedRoom.id,
                          "maintenance",
                          `Room ${selectedRoom.room_number} marked broken`,
                        )
                      }
                    >
                      Mark as broken
                    </button>
                  </>
                )}

                {selectedRoom.status === "maintenance" && (
                  <>
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-primary"
                      onClick={() =>
                        changeRoomStatus(
                          selectedRoom.id,
                          "ready",
                          `Room ${selectedRoom.room_number} is available again`,
                        )
                      }
                    >
                      Room is fixed
                    </button>
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-secondary"
                      onClick={() =>
                        changeRoomStatus(
                          selectedRoom.id,
                          "needs_cleaning",
                          `Room ${selectedRoom.room_number} needs cleaning`,
                        )
                      }
                    >
                      Fixed, but needs cleaning
                    </button>
                  </>
                )}
              </div>

              {showCharge && activeFolio && (
                <form
                  className="hotel-animate-rise mt-4 space-y-2 rounded-xl border border-border bg-cream p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (chargeAmount <= 0) return;
                    addCharge(activeFolio.id, chargeDesc || "Charge", chargeAmount, "other");
                    notify(`Added ${formatMoney(chargeAmount)} to the bill`);
                    setShowCharge(false);
                  }}
                >
                  <p className="hotel-label">Add to bill</p>
                  <div className="flex flex-wrap gap-2">
                    {quickCharges.map(([label, amt]) => (
                      <button
                        key={label}
                        type="button"
                        className={`hotel-btn text-xs ${
                          chargeDesc === label ? "hotel-btn-gold" : "hotel-btn-secondary"
                        }`}
                        onClick={() => {
                          setChargeDesc(label);
                          setChargeAmount(amt);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="hotel-label block" htmlFor="charge-desc">
                    What is the charge for
                  </label>
                  <input
                    id="charge-desc"
                    value={chargeDesc}
                    onChange={(e) => setChargeDesc(e.target.value)}
                    className="hotel-input text-sm"
                    placeholder="What for?"
                  />
                  <label className="hotel-label block" htmlFor="charge-amount">
                    Amount in pesos
                  </label>
                  <input
                    id="charge-amount"
                    type="number"
                    min={0}
                    step={1}
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(Number(e.target.value))}
                    className="hotel-input text-sm"
                  />
                  <button type="submit" className="hotel-btn hotel-btn-primary w-full">
                    Add {formatMoney(chargeAmount)}
                  </button>
                </form>
              )}

              {checkoutStep === "pay" && activeFolio && (
                <div className="mt-4 space-y-3 rounded-xl border border-gold/40 bg-cream p-3">
                  <p className="font-semibold text-navy">Checking out</p>
                  {folioCharges.length > 0 && (
                    <ul className="max-h-28 space-y-1 overflow-y-auto text-sm">
                      {folioCharges.map((c) => (
                        <li key={c.id} className="flex justify-between gap-2">
                          <span className="truncate text-muted">{c.description}</span>
                          <span>{formatMoney(c.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-2xl font-bold text-navy">
                    {formatMoney(balance)} to pay
                  </p>
                  {balance > 0 ? (
                    <>
                      <label className="hotel-label mb-1 block" htmlFor="pay-amount">
                        Amount received
                      </label>
                      <input
                        id="pay-amount"
                        type="number"
                        min={0}
                        step={1}
                        value={payAmount || ""}
                        onChange={(e) => setPayAmount(Number(e.target.value))}
                        className="hotel-input"
                        placeholder="Amount received"
                      />
                      <label className="hotel-label mb-1 block" htmlFor="pay-method">
                        Paid with
                      </label>
                      <select
                        id="pay-method"
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        className="hotel-input"
                      >
                        {(Object.keys(paymentMethodLabels) as PaymentMethod[]).map((m) => (
                          <option key={m} value={m}>
                            {paymentMethodLabels[m]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="staff-mode-action staff-mode-action-primary"
                        onClick={handleTakePaymentThenCheckout}
                      >
                        Take payment & check out
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-primary"
                      onClick={() => {
                        finishCheckout(true);
                      }}
                    >
                      Check out now
                    </button>
                  )}
                  {balance > 0 && (
                    <button
                      type="button"
                      className="staff-mode-action staff-mode-action-secondary"
                      onClick={() => {
                        if (
                          !window.confirm(
                            `${formatMoney(balance)} is still unpaid. Check out anyway and collect later?`,
                          )
                        ) {
                          return;
                        }
                        finishCheckout(false);
                      }}
                    >
                      Check out, pay bill later
                    </button>
                  )}
                  <button
                    type="button"
                    className="min-h-11 w-full text-sm text-muted underline"
                    onClick={() => setCheckoutStep("idle")}
                  >
                    Cancel checkout
                  </button>
                </div>
              )}

              {activeFolio && checkoutStep === "idle" && (
                <Link
                  href={`/billing/${activeFolio.id}`}
                  className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-gold underline"
                >
                  View full receipt
                </Link>
              )}

              <button
                type="button"
                className="staff-mode-action staff-mode-action-secondary mt-4 hidden lg:inline-flex"
                onClick={clearRoomPanel}
              >
                Close
              </button>
            </>
          ) : (
            <div className="py-8 text-center">
              <p className="text-lg font-bold text-navy">Pick a room</p>
              <p className="mt-2 text-sm text-muted">
                Tap any room to check a guest in or out, add a charge, or change its
                status.
              </p>
            </div>
          )}
        </aside>

        <div
          style={{ "--stagger-step": "20ms" } as CSSProperties}
          className={`hotel-stagger order-2 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:order-1 xl:grid-cols-4 ${
            roomSelected ? "hidden lg:grid" : ""
          }`}
        >
          {rooms.length === 0 ? (
            <div className="hotel-card col-span-full py-10 text-center">
              <p className="text-lg font-bold text-navy">No rooms here</p>
              <p className="mt-1 text-sm text-muted">
                {query
                  ? "Try a different room number or name."
                  : "Tap Show all to see every room again."}
              </p>
            </div>
          ) : (
            rooms.map((room, index) => {
              const theme = roomStatusStyles[room.status];
              const type = getRoomType(room, state.roomTypes);
              const reservation = getActiveReservation(room.id, state.reservations);
              const isSelected = room.id === selectedRoomId;
              const held = reservation?.status === "booked";
              const folio =
                reservation?.status === "checked_in"
                  ? getFolioForReservation(reservation.id, state.folios)
                  : undefined;
              const due = folio
                ? folioBalance(folio.id, state.charges, state.payments)
                : 0;

              const leavesToday =
                reservation?.status === "checked_in" && reservation.check_out_date <= today;
              const [line, detail] = reservation
                ? [
                    reservation.guest_name,
                    held
                      ? `Arrives ${formatDay(reservation.check_in_date)}`
                      : due > 0
                        ? `${formatMoney(due)} to pay`
                        : "Fully paid",
                  ]
                : [
                    type?.name ?? "Room",
                    room.status === "ready"
                      ? `${formatMoney(type?.base_rate ?? 0)} a night`
                      : null,
                  ];

              return (
                <button
                  key={room.id}
                  type="button"
                  style={{ "--i": index } as CSSProperties}
                  onClick={() => {
                    setIsPanelClosing(false);
                    setSelectedRoomId(room.id);
                    setCheckoutStep("idle");
                    setShowCharge(false);
                  }}
                  aria-pressed={isSelected}
                  aria-label={`Room ${room.room_number}, ${type?.name ?? "room"}, ${
                    held ? "Reserved" : theme.label
                  }`}
                  className={`staff-mode-card flex w-full flex-col rounded-lg border p-3 text-left transition-[border-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 active:opacity-90 sm:p-4 [@media(hover:hover)]:hover:border-gold/50 ${
                    held
                      ? "border-sky-300 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40"
                      : theme.card
                  } ${
                    isSelected ? "ring-2 ring-gold/60" : ""
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-1">
                    <span className="text-2xl font-bold leading-none tabular-nums text-navy">
                      {room.room_number}
                    </span>
                    <span
                      className={`staff-mode-badge rounded-full px-2.5 ${
                        held ? "bg-sky-700 text-white" : theme.badge
                      }`}
                    >
                      {held ? "Reserved" : theme.shortLabel}
                    </span>
                  </span>
                  <span className="mt-2 block w-full truncate text-sm font-medium text-navy">
                    {line}
                  </span>
                  {detail && <span className="block text-sm text-muted">{detail}</span>}
                  {leavesToday && (
                    <span className="block text-sm font-semibold text-navy">
                      Leaves today
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {showCheckIn && selectedRoom && selectedType && (
        <CheckInModal
          roomId={selectedRoom.id}
          roomNumber={selectedRoom.room_number}
          defaultRate={selectedType.base_rate}
          onClose={() => setShowCheckIn(false)}
          onSuccess={() => {
            notify(`Checked in · Room ${selectedRoom.room_number}`);
            clearRoomPanel();
          }}
        />
      )}
    </section>
  );
}
