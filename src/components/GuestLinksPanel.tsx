"use client";

import { useState } from "react";
import Link from "next/link";

import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import { getActiveReservation } from "@/lib/metrics";
import { useDemoStore } from "@/lib/store/DemoStore";
import type { RoomRecord } from "@/lib/types";

export function GuestLinksPanel() {
  const { state, hydrated } = useDemoStore();
  const { notify } = useToast();
  const [query, setQuery] = useState("");

  async function copyLink(roomNumber: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${roomNumber}`);
      notify(`Link copied for Room ${roomNumber}`);
    } catch {
      notify("Could not copy. Tap Open, then copy the address.", { tone: "error" });
    }
  }

  if (!hydrated) {
    return <PanelSkeleton label="Loading rooms" />;
  }

  const search = query.trim().toLowerCase();
  const guestIn = (room: RoomRecord) =>
    room.status === "occupied"
      ? getActiveReservation(room.id, state.reservations)?.guest_name
      : undefined;
  const matches = state.rooms.filter(
    (room) =>
      room.room_number.toLowerCase().includes(search) ||
      (guestIn(room) ?? "").toLowerCase().includes(search),
  );
  const groups = [
    { title: "Rooms with guests", rooms: matches.filter((r) => guestIn(r)) },
    { title: "Empty rooms", rooms: matches.filter((r) => !guestIn(r)) },
  ].filter((group) => group.rooms.length > 0);

  return (
    <section className="mx-auto w-full max-w-3xl px-3 py-3 sm:px-6 sm:py-5">
      <label htmlFor="guest-link-search" className="sr-only">
        Search room or guest name
      </label>
      <input
        id="guest-link-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search room or guest name"
        className="hotel-input"
      />

      {groups.map((group) => (
        <div key={group.title} className="mt-4">
          <h2 className="text-lg font-bold leading-tight text-navy">{group.title}</h2>
          <ul className="hotel-card mt-2 divide-y divide-border">
            {group.rooms.map((room) => (
              <li key={room.id} className="flex items-center gap-2 px-3.5 py-2">
                <p className="min-w-0 flex-1">
                  <span className="block font-bold tabular-nums text-navy">
                    Room {room.room_number}
                  </span>
                  {guestIn(room) && (
                    <span className="block break-words text-sm text-muted">{guestIn(room)}</span>
                  )}
                </p>
                <Link
                  href={`/room/${room.room_number}`}
                  aria-label={`Open guest page for Room ${room.room_number}`}
                  className="hotel-btn hotel-btn-secondary min-h-11 shrink-0"
                >
                  Open
                </Link>
                <button
                  type="button"
                  aria-label={`Copy link for Room ${room.room_number}`}
                  onClick={() => copyLink(room.room_number)}
                  className="hotel-btn hotel-btn-gold min-h-11 shrink-0"
                >
                  Copy link
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {groups.length === 0 && (
        <p className="hotel-card mt-4 px-4 py-8 text-center text-muted">
          No room or guest matches that.
        </p>
      )}
    </section>
  );
}
