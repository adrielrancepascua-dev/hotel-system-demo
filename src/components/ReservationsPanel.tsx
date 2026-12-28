"use client";

import { useState } from "react";
import Link from "next/link";

import { CheckInModal } from "@/components/CheckInModal";
import { FilterTiles } from "@/components/FilterTiles";
import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import { reservationSourceLabels, reservationStatusLabels } from "@/lib/constants";
import { formatDay, formatMoney, nightsForStay, todayIso } from "@/lib/demo";
import {
  folioBalance,
  getBookedReservation,
  getFolioForReservation,
  getRoomType,
} from "@/lib/metrics";
import { useDemoStore } from "@/lib/store/DemoStore";
import type { ReservationRecord } from "@/lib/types";

type BookingFilter = "arriving" | "staying" | "past";

const filterTitles: Record<BookingFilter, string> = {
  arriving: "Arriving guests",
  staying: "Staying now",
  past: "Past guests",
};

const emptyText: Record<BookingFilter, string> = {
  arriving: "No one is booked yet. Tap New booking to add a guest.",
  staying: "No guests are staying right now.",
  past: "No past guests yet.",
};

export function ReservationsPanel() {
  const { state, hydrated, activateBookedReservation, cancelReservation } = useDemoStore();
  const { notify } = useToast();
  const [filter, setFilter] = useState<BookingFilter>("arriving");
  const [query, setQuery] = useState("");
  const [pickingRoom, setPickingRoom] = useState(false);
  const [bookingRoomId, setBookingRoomId] = useState<number | null>(null);

  if (!hydrated) {
    return <PanelSkeleton label="Loading bookings" />;
  }

  const today = todayIso();
  const freeRooms = state.rooms.filter(
    (r) => r.status === "ready" && !getBookedReservation(r.id, state.reservations),
  );
  const bookingRoom = state.rooms.find((r) => r.id === bookingRoomId);
  const bookingType = bookingRoom ? getRoomType(bookingRoom, state.roomTypes) : undefined;

  const groups: Record<BookingFilter, ReservationRecord[]> = {
    arriving: state.reservations
      .filter((r) => r.status === "booked")
      .sort((a, b) => a.check_in_date.localeCompare(b.check_in_date)),
    staying: state.reservations
      .filter((r) => r.status === "checked_in")
      .sort((a, b) => a.check_out_date.localeCompare(b.check_out_date)),
    past: state.reservations
      .filter((r) => r.status === "checked_out" || r.status === "cancelled")
      .sort((a, b) => b.check_out_date.localeCompare(a.check_out_date)),
  };

  // Searching looks through every booking, whichever group is open.
  const search = query.trim().toLowerCase();
  const roomFor = (r: ReservationRecord) => state.rooms.find((x) => x.id === r.room_id);
  const visible = search
    ? [...groups.arriving, ...groups.staying, ...groups.past].filter(
        (r) =>
          r.guest_name.toLowerCase().includes(search) ||
          (roomFor(r)?.room_number ?? "").toLowerCase().includes(search),
      )
    : groups[filter];

  function renderArriving(reservation: ReservationRecord) {
    const room = roomFor(reservation);
    const nights = nightsForStay(reservation.check_in_date, reservation.check_out_date);
    return (
      <li key={reservation.id} className="p-4">
        <p className="text-lg font-semibold text-navy">{reservation.guest_name}</p>
        <p className="text-sm text-navy">
          Room {room?.room_number ?? "?"} · Arrives{" "}
          {reservation.check_in_date === today
            ? "today"
            : formatDay(reservation.check_in_date)}
        </p>
        <p className="text-sm text-muted">
          {nights} night{nights === 1 ? "" : "s"},{" "}
          {formatMoney(nights * reservation.nightly_rate)} ·{" "}
          {reservationSourceLabels[reservation.source]}
        </p>
        {reservation.phone && <p className="text-sm text-muted">{reservation.phone}</p>}
        <div className="mt-3 flex gap-2">
          {room?.status === "ready" ? (
            <button
              type="button"
              className="hotel-btn hotel-btn-gold min-h-11 flex-1"
              onClick={() => {
                const ok = activateBookedReservation(reservation.id);
                notify(
                  ok
                    ? `${reservation.guest_name} checked in · Room ${room.room_number}`
                    : "Could not check in. The room must be Available.",
                  { tone: ok ? "success" : "error" },
                );
              }}
            >
              Check in
            </button>
          ) : (
            <p className="flex flex-1 items-center text-sm font-semibold text-navy">
              Room is not ready yet
            </p>
          )}
          <button
            type="button"
            className="hotel-btn hotel-btn-secondary min-h-11"
            onClick={() => {
              if (!window.confirm(`Cancel the booking for ${reservation.guest_name}?`)) {
                return;
              }
              cancelReservation(reservation.id);
              notify(`Booking cancelled · ${reservation.guest_name}`);
            }}
          >
            Cancel booking
          </button>
        </div>
      </li>
    );
  }

  function renderStay(reservation: ReservationRecord) {
    const folio = getFolioForReservation(reservation.id, state.folios);
    const balance = folio ? folioBalance(folio.id, state.charges, state.payments) : 0;
    const content = (
      <>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{reservation.guest_name}</span>
          <span className="block text-sm text-muted">
            Room {roomFor(reservation)?.room_number ?? "?"} ·{" "}
            {reservation.status === "checked_in"
              ? `Leaves ${
                  reservation.check_out_date <= today
                    ? "today"
                    : formatDay(reservation.check_out_date)
                }`
              : reservationStatusLabels[reservation.status]}
          </span>
        </span>
        {folio && (
          <span className="shrink-0 text-sm font-semibold">
            {balance > 0 ? `${formatMoney(balance)} to pay` : "Paid"}
          </span>
        )}
      </>
    );
    return (
      <li key={reservation.id}>
        {folio ? (
          <Link href={`/billing/${folio.id}`} className="hotel-row">
            {content}
          </Link>
        ) : (
          <div className="flex min-h-12 items-center px-3.5 py-2 text-navy">{content}</div>
        )}
      </li>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-3 py-3 sm:px-6 sm:py-5">
      <button
        type="button"
        aria-expanded={pickingRoom}
        className={`staff-mode-action ${
          pickingRoom ? "staff-mode-action-secondary" : "staff-mode-action-primary"
        }`}
        onClick={() => setPickingRoom((v) => !v)}
      >
        {pickingRoom ? "Close" : "New booking"}
      </button>

      {pickingRoom && (
        <div className="hotel-card hotel-animate-rise mt-2 p-3.5">
          <h2 className="font-semibold text-navy">
            {freeRooms.length > 0 ? "Which room?" : "No free rooms right now"}
          </h2>
          {freeRooms.length === 0 && (
            <p className="mt-1 text-sm text-muted">
              Mark a room as clean on Front Desk first.
            </p>
          )}
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {freeRooms.map((room) => {
              const type = getRoomType(room, state.roomTypes);
              return (
                <button
                  key={room.id}
                  type="button"
                  className="flex flex-col justify-start rounded-lg border border-border bg-surface px-3 py-2.5 text-left"
                  onClick={() => {
                    setBookingRoomId(room.id);
                    setPickingRoom(false);
                  }}
                >
                  <span className="block text-xl font-bold tabular-nums text-navy">
                    {room.room_number}
                  </span>
                  <span className="block text-sm text-muted">
                    {type?.name ?? "Room"}, {formatMoney(type?.base_rate ?? 0)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <FilterTiles
        className="mt-3"
        label="Show bookings"
        active={search ? null : filter}
        onSelect={(next) => {
          setQuery("");
          setFilter(next);
        }}
        tiles={[
          {
            key: "arriving",
            label: "Arriving",
            count: groups.arriving.length,
            color: "text-sky-700 dark:text-sky-400",
          },
          {
            key: "staying",
            label: "Staying now",
            count: groups.staying.length,
            color: "text-rose-700 dark:text-rose-400",
          },
          { key: "past", label: "Past", count: groups.past.length },
        ]}
      />

      <h2 className="mt-4 text-lg font-bold leading-tight text-navy">
        {search ? "Search results" : filterTitles[filter]}
      </h2>
      <label htmlFor="booking-search" className="sr-only">
        Search room or guest name
      </label>
      <input
        id="booking-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search room or guest name"
        className="hotel-input mt-2"
      />

      {visible.length === 0 ? (
        <p className="hotel-card mt-3 px-4 py-8 text-center text-muted">
          {search ? "No booking matches that name or room." : emptyText[filter]}
        </p>
      ) : (
        <ul className="hotel-card mt-3 divide-y divide-border overflow-hidden">
          {visible.map((reservation) =>
            reservation.status === "booked"
              ? renderArriving(reservation)
              : renderStay(reservation),
          )}
        </ul>
      )}

      {bookingRoom && bookingType && (
        <CheckInModal
          mode="book"
          roomId={bookingRoom.id}
          roomNumber={bookingRoom.room_number}
          defaultRate={bookingType.base_rate}
          onClose={() => setBookingRoomId(null)}
          onSuccess={() => {
            setQuery("");
            setFilter("arriving");
            notify(`Booking saved · Room ${bookingRoom.room_number}`);
          }}
        />
      )}
    </section>
  );
}
