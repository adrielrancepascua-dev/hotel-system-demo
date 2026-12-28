import type {
  RequestStatus,
  RequestType,
  ReservationStatus,
  RoomStatus,
} from "@/lib/types";

/**
 * Desk-facing status labels in plain words. The two cleaning states share one
 * colour on purpose: to the desk they both mean "can't give this room out yet".
 */
export const roomStatusStyles: Record<
  RoomStatus,
  { card: string; badge: string; label: string; shortLabel: string }
> = {
  ready: {
    card: "bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800",
    badge: "bg-emerald-700 text-white",
    label: "Available",
    shortLabel: "Available",
  },
  occupied: {
    card: "bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:border-rose-900",
    badge: "bg-rose-700 text-white",
    label: "Occupied",
    shortLabel: "Occupied",
  },
  needs_cleaning: {
    card: "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-900",
    badge: "bg-amber-400 text-amber-950",
    label: "Needs cleaning",
    shortLabel: "To clean",
  },
  cleaning: {
    card: "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-900",
    badge: "bg-amber-400 text-amber-950",
    label: "Being cleaned now",
    shortLabel: "Cleaning",
  },
  maintenance: {
    card: "bg-slate-100 border-slate-300 dark:bg-slate-800/40 dark:border-slate-700",
    badge: "bg-slate-600 text-white",
    label: "Broken, not for rent",
    shortLabel: "Broken",
  },
};

export const roomStatusLabels: Record<RoomStatus, string> = {
  ready: "Available",
  occupied: "Occupied",
  cleaning: "Being cleaned",
  needs_cleaning: "Needs cleaning",
  maintenance: "Broken",
};

export const reservationStatusLabels: Record<ReservationStatus, string> = {
  booked: "Booked",
  checked_in: "Staying now",
  checked_out: "Checked out",
  cancelled: "Cancelled",
};

export const requestStatusLabels: Record<RequestStatus, string> = {
  pending: "Waiting",
  completed: "Done",
};

export const requestTypeLabels: Record<RequestType, string> = {
  towels: "Extra towels",
  housekeeping: "Room tidy-up",
  late_checkout: "Late checkout",
  food: "Food order",
  hotel_services: "Hotel info",
  digital_checkout: "Checkout request",
};

export const requestStatusStyles: Record<RequestStatus, string> = {
  pending:
    "bg-amber-100/80 text-amber-900 border border-amber-300/60 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-700/50",
  completed:
    "bg-emerald-100/80 text-emerald-900 border border-emerald-300/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-700/50",
};

export const reservationSourceLabels = {
  walk_in: "Walk-in",
  ota: "Agoda / Booking",
  phone: "Phone / Viber",
} as const;

export const paymentMethodLabels = {
  cash: "Cash",
  card: "Card",
  gcash: "GCash",
  maya: "Maya",
  transfer: "Bank transfer",
} as const;

export const staffRoleLabels = {
  frontdesk: "Front Desk",
  housekeeping: "Housekeeping",
  manager: "Manager",
} as const;
