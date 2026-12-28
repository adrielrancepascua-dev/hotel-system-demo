import type {
  FolioCharge,
  FolioRecord,
  HotelState,
  PaymentRecord,
  RequestRecord,
  ReservationRecord,
  RoomRecord,
  RoomStatus,
  RoomStatusEvent,
  RoomTypeRecord,
  StaffMember,
} from "@/lib/types";

/** Nightly rates in Philippine pesos (typical boutique / midscale PH hotel) */
export const ROOM_TYPES: RoomTypeRecord[] = [
  { id: 1, name: "Standard", capacity: 2, base_rate: 2500 },
  { id: 2, name: "Deluxe", capacity: 3, base_rate: 3800 },
  { id: 3, name: "Suite", capacity: 4, base_rate: 5500 },
];

export const STAFF_MEMBERS: StaffMember[] = [
  { id: 1, name: "Maria Santos", role: "frontdesk" },
  { id: 2, name: "Juan Dela Cruz", role: "frontdesk" },
  { id: 3, name: "Ana Reyes", role: "housekeeping" },
  { id: 4, name: "Carlo Mendoza", role: "housekeeping" },
  { id: 5, name: "Liza Villanueva", role: "manager" },
];

/**
 * A believable afternoon: every room with a guest request is occupied, and the
 * occupied rooms map to eight different names in `guestNames`. Unlisted rooms
 * are available.
 */
const sampleStatuses: Record<string, RoomStatus> = {
  "102": "needs_cleaning",
  "104": "occupied",
  "105": "occupied",
  "106": "occupied",
  "107": "cleaning",
  "108": "occupied",
  "109": "occupied",
  "111": "occupied",
  "112": "needs_cleaning",
  "113": "maintenance",
  "115": "occupied",
  "118": "occupied",
  "119": "needs_cleaning",
};

const guestNames = [
  "Miguel Ramos",
  "Sofia Garcia",
  "Paolo Navarro",
  "Angela Cruz",
  "Diego Bautista",
  "Isabella Torres",
  "Rafael Lim",
  "Camille Ong",
];

/** Local calendar day. `toISOString()` alone is still "yesterday" before 8 AM in Manila. */
export function todayIso(): string {
  return isoDaysFromNow(0);
}

/** "2026-12-30" → "Wed, Dec 30" */
export function formatDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "5 min ago", "2 hours ago", then a plain date. */
export function timeAgo(isoTime: string): string {
  const minutes = Math.floor((Date.now() - new Date(isoTime).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return new Date(isoTime).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const ms = end.getTime() - start.getTime();
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)));
}

export function guestNameForRoom(roomNumber: string): string {
  const numeric = Number(roomNumber.replace(/\D/g, ""));
  return guestNames[numeric % guestNames.length] ?? "Guest";
}

export function buildDemoRooms(): RoomRecord[] {
  return Array.from({ length: 20 }, (_, idx) => {
    const roomNumber = String(101 + idx);
    const floor = Math.floor((101 + idx) / 100);
    const roomTypeId = (idx % 3) + 1;

    return {
      id: idx + 1,
      room_number: roomNumber,
      status: sampleStatuses[roomNumber] ?? "ready",
      last_updated: new Date(Date.now() - idx * 30 * 60 * 1000).toISOString(),
      room_type_id: roomTypeId,
      floor,
    };
  });
}

export function buildDemoRequests(): RequestRecord[] {
  return [
    {
      id: 1,
      room_number: "104",
      request_type: "towels",
      status: "pending",
      created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      notes: "Extra bath towels for two guests, please",
      photo_url: null,
      completed_by_staff_id: null,
      completed_at: null,
    },
    {
      id: 2,
      room_number: "118",
      request_type: "late_checkout",
      status: "pending",
      created_at: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
      notes: "Requesting 2:00 PM checkout. Flight from NAIA is at 6 PM",
      photo_url: null,
      completed_by_staff_id: null,
      completed_at: null,
    },
    {
      id: 3,
      room_number: "115",
      request_type: "housekeeping",
      status: "pending",
      created_at: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      notes: null,
      photo_url: null,
      completed_by_staff_id: null,
      completed_at: null,
    },
  ];
}

function phMobile(suffix: string): string {
  return `+63 9${suffix.padStart(9, "0").slice(0, 9)}`;
}

function buildOccupiedReservations(rooms: RoomRecord[]): {
  reservations: ReservationRecord[];
  folios: FolioRecord[];
  charges: FolioCharge[];
  payments: PaymentRecord[];
} {
  const occupied = rooms.filter((r) => r.status === "occupied");
  const reservations: ReservationRecord[] = [];
  const folios: FolioRecord[] = [];
  const charges: FolioCharge[] = [];
  const payments: PaymentRecord[] = [];

  occupied.forEach((room, idx) => {
    const roomType = ROOM_TYPES.find((t) => t.id === room.room_type_id)!;
    const checkIn = isoDaysFromNow(-1 - (idx % 2));
    // 0 = leaves today, so the demo always has someone to check out.
    const checkOut = isoDaysFromNow((idx + 2) % 3);
    const nights = nightsBetween(checkIn, checkOut);
    const reservationId = idx + 1;
    const folioId = idx + 1;
    const sources = ["walk_in", "ota", "phone"] as const;
    const methods = ["gcash", "card", "maya"] as const;

    reservations.push({
      id: reservationId,
      room_id: room.id,
      guest_name: guestNameForRoom(room.room_number),
      email: `guest${room.room_number}@email.com`,
      phone: phMobile(`17${room.room_number}00`),
      check_in_date: checkIn,
      check_out_date: checkOut,
      source: sources[idx % 3],
      status: "checked_in",
      nightly_rate: roomType.base_rate,
      created_at: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
    });

    folios.push({
      id: folioId,
      reservation_id: reservationId,
      status: "open",
      created_at: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
      closed_at: null,
    });

    charges.push({
      id: folioId,
      folio_id: folioId,
      description: `Room ${room.room_number} · ${nights} night${nights > 1 ? "s" : ""}`,
      amount: roomType.base_rate * nights,
      category: "room",
      created_at: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
    });

    const paidInFull = idx % 3 === 0;
    if (paidInFull || idx % 2 === 0) {
      payments.push({
        id: payments.length + 1,
        folio_id: folioId,
        amount: paidInFull
          ? roomType.base_rate * nights
          : Math.round(roomType.base_rate * 0.5),
        method: methods[idx % methods.length],
        paid_at: new Date(Date.now() - idx * 1800 * 1000).toISOString(),
      });
    }
  });

  const readyRoom = rooms.find((r) => r.status === "ready");
  if (readyRoom) {
    const roomType = ROOM_TYPES.find((t) => t.id === readyRoom.room_type_id)!;
    const reservationId = reservations.length + 1;
    const folioId = folios.length + 1;
    const checkIn = isoDaysFromNow(-5);
    const checkOut = isoDaysFromNow(-3);
    const nights = nightsBetween(checkIn, checkOut);

    reservations.push({
      id: reservationId,
      room_id: readyRoom.id,
      guest_name: "Patricia Gomez",
      email: "patricia.gomez@email.com",
      phone: "+63 917 555 0199",
      check_in_date: checkIn,
      check_out_date: checkOut,
      source: "ota",
      status: "checked_out",
      nightly_rate: roomType.base_rate,
      created_at: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    });

    folios.push({
      id: folioId,
      reservation_id: reservationId,
      status: "closed",
      created_at: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
      closed_at: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
    });

    const roomCharge = roomType.base_rate * nights;
    charges.push({
      id: charges.length + 1,
      folio_id: folioId,
      description: `Room ${readyRoom.room_number} · ${nights} nights`,
      amount: roomCharge,
      category: "room",
      created_at: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    });

    payments.push({
      id: payments.length + 1,
      folio_id: folioId,
      amount: roomCharge,
      method: "gcash",
      paid_at: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
    });
  }

  const upcoming = [
    { room: "114", name: "Grace Aquino", suffix: "175550123", arrives: 0, nights: 2, source: "phone" },
    { room: "117", name: "Marco Reyes", suffix: "185550147", arrives: 1, nights: 3, source: "ota" },
  ] as const;
  for (const booking of upcoming) {
    const room = rooms.find((r) => r.room_number === booking.room);
    if (!room) continue;
    reservations.push({
      id: reservations.length + 1,
      room_id: room.id,
      guest_name: booking.name,
      email: "",
      phone: phMobile(booking.suffix),
      check_in_date: isoDaysFromNow(booking.arrives),
      check_out_date: isoDaysFromNow(booking.arrives + booking.nights),
      source: booking.source,
      status: "booked",
      nightly_rate: ROOM_TYPES.find((t) => t.id === room.room_type_id)!.base_rate,
      created_at: new Date(Date.now() - 86400 * 1000).toISOString(),
    });
  }

  return { reservations, folios, charges, payments };
}

export function buildInitialHotelState(): HotelState {
  const rooms = buildDemoRooms();
  const { reservations, folios, charges, payments } = buildOccupiedReservations(rooms);
  const statusEvents: RoomStatusEvent[] = rooms.slice(0, 5).map((room, idx) => ({
    id: idx + 1,
    room_id: room.id,
    from_status: "cleaning",
    to_status: room.status,
    staff_id: 1,
    at: new Date(Date.now() - idx * 45 * 60 * 1000).toISOString(),
  }));

  return {
    roomTypes: ROOM_TYPES,
    rooms,
    staff: STAFF_MEMBERS,
    reservations,
    folios,
    charges,
    payments,
    requests: buildDemoRequests(),
    statusEvents,
    activeStaffId: 1,
  };
}

export function nightsForStay(checkIn: string, checkOut: string): number {
  return nightsBetween(checkIn, checkOut);
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
