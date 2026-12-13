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
  {
    id: 1,
    name: "Standard",
    capacity: 2,
    base_rate: 2500,
    short_rates: [
      { hours: 3, rate: 800 },
      { hours: 6, rate: 1200 },
      { hours: 12, rate: 1800 },
    ],
    extra_hour_rate: 250,
  },
  {
    id: 2,
    name: "Deluxe",
    capacity: 3,
    base_rate: 3800,
    short_rates: [
      { hours: 3, rate: 1200 },
      { hours: 6, rate: 1800 },
      { hours: 12, rate: 2600 },
    ],
    extra_hour_rate: 350,
  },
  {
    id: 3,
    name: "Suite",
    capacity: 4,
    base_rate: 5500,
    short_rates: [
      { hours: 3, rate: 1800 },
      { hours: 6, rate: 2600 },
      { hours: 12, rate: 3800 },
    ],
    extra_hour_rate: 500,
  },
];

export const STAFF_MEMBERS: StaffMember[] = [
  { id: 1, name: "Maria Santos", role: "frontdesk" },
  { id: 2, name: "Juan Dela Cruz", role: "frontdesk" },
  { id: 3, name: "Ana Reyes", role: "housekeeping" },
  { id: 4, name: "Carlo Mendoza", role: "housekeeping" },
  { id: 5, name: "Liza Villanueva", role: "manager" },
];

const statusCycle: RoomStatus[] = [
  "ready",
  "occupied",
  "needs_cleaning",
  "ready",
  "maintenance",
];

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

/**
 * YYYY-MM-DD in the device's local time. `toISOString()` is UTC, which in the
 * Philippines (UTC+8) dates everything before 8 AM as yesterday.
 */
export function localIsoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return localIsoDate(d);
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T12:00:00`);
  const end = new Date(`${checkOut}T12:00:00`);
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
      status: statusCycle[idx % statusCycle.length],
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
    const reservationId = idx + 1;
    const folioId = idx + 1;
    const sources = ["walk_in", "ota", "phone"] as const;
    const methods = ["gcash", "cash", "maya"] as const;

    /** First occupied room is a 3-hour short-time stay with 25 minutes left. */
    if (idx === 0) {
      const pkg = roomType.short_rates[0];
      const start = new Date(Date.now() - (pkg.hours * 60 - 25) * 60 * 1000);
      const end = new Date(start.getTime() + pkg.hours * 3600 * 1000);
      reservations.push({
        id: reservationId,
        room_id: room.id,
        guest_name: guestNameForRoom(room.room_number),
        email: "",
        phone: phMobile(`17${room.room_number}00`),
        check_in_date: localIsoDate(start),
        check_out_date: localIsoDate(end),
        source: "walk_in",
        status: "checked_in",
        nightly_rate: roomType.base_rate,
        created_at: start.toISOString(),
        stay_hours: pkg.hours,
        check_out_at: end.toISOString(),
        id_type: "Driver's license",
        id_number: "4821",
      });
      folios.push({
        id: folioId,
        reservation_id: reservationId,
        status: "open",
        created_at: start.toISOString(),
        closed_at: null,
      });
      charges.push({
        id: charges.length + 1,
        folio_id: folioId,
        description: `Room ${room.room_number} · ${pkg.hours} hrs short time`,
        amount: pkg.rate,
        category: "room",
        created_at: start.toISOString(),
      });
      payments.push({
        id: payments.length + 1,
        folio_id: folioId,
        amount: pkg.rate,
        method: "cash",
        paid_at: start.toISOString(),
      });
      return;
    }

    const checkIn = isoDaysFromNow(-1 - (idx % 2));
    const checkOut = isoDaysFromNow(1 + (idx % 3));
    const nights = nightsBetween(checkIn, checkOut);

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
      deposit: 500,
    });

    folios.push({
      id: folioId,
      reservation_id: reservationId,
      status: "open",
      created_at: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
      closed_at: null,
    });

    charges.push({
      id: charges.length + 1,
      folio_id: folioId,
      description: `Room ${room.room_number} · ${nights} night${nights > 1 ? "s" : ""}`,
      amount: roomType.base_rate * nights,
      category: "room",
      created_at: new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString(),
    });

    if (idx % 2 === 0) {
      payments.push({
        id: payments.length + 1,
        folio_id: folioId,
        amount: Math.round(roomType.base_rate * 0.5),
        method: methods[idx % methods.length],
        paid_at: new Date(Date.now() - idx * 1800 * 1000).toISOString(),
        reference:
          methods[idx % methods.length] === "cash"
            ? null
            : `${1000 + idx * 37} ${String(100000 + idx * 4219).slice(0, 3)} ${String(700000 + idx * 911).slice(0, 6)}`,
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
      reference: "5012 338 914027",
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
    from_status: "needs_cleaning",
    to_status: room.status,
    staff_id: 3,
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
