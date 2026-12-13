export const ROOM_STATUSES = [
  "occupied",
  "needs_cleaning",
  "ready",
  "maintenance",
] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];

export const REQUEST_TYPES = [
  "towels",
  "housekeeping",
  "late_checkout",
  "food",
  "hotel_services",
  "digital_checkout",
] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_STATUSES = ["pending", "completed"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STAFF_ROLES = ["frontdesk", "housekeeping", "manager"] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export const RESERVATION_SOURCES = ["walk_in", "ota", "phone"] as const;

export type ReservationSource = (typeof RESERVATION_SOURCES)[number];

export const RESERVATION_STATUSES = [
  "booked",
  "checked_in",
  "checked_out",
  "cancelled",
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const FOLIO_STATUSES = ["open", "closed"] as const;

export type FolioStatus = (typeof FOLIO_STATUSES)[number];

export const CHARGE_CATEGORIES = ["room", "fnb", "service", "other", "discount"] as const;

export type ChargeCategory = (typeof CHARGE_CATEGORIES)[number];

export const PAYMENT_METHODS = ["cash", "card", "gcash", "maya", "transfer"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface RoomTypeRecord {
  id: number;
  name: string;
  capacity: number;
  base_rate: number;
  /** Short-time ("hourly") packages common in PH inns and motels */
  short_rates: Array<{ hours: number; rate: number }>;
  extra_hour_rate: number;
}

export interface RoomRecord {
  id: number;
  room_number: string;
  status: RoomStatus;
  last_updated: string;
  room_type_id: number;
  floor: number;
}

export interface StaffMember {
  id: number;
  name: string;
  role: StaffRole;
}

export interface ReservationRecord {
  id: number;
  room_id: number;
  guest_name: string;
  email: string;
  phone: string;
  check_in_date: string;
  check_out_date: string;
  source: ReservationSource;
  status: ReservationStatus;
  nightly_rate: number;
  created_at: string;
  /** Set for short-time stays; null/undefined means overnight */
  stay_hours?: number | null;
  /** Exact time a short-time guest must leave */
  check_out_at?: string | null;
  id_type?: string;
  id_number?: string;
  /** Key / security deposit held in the drawer — returned at checkout, not income */
  deposit?: number;
}

export interface FolioRecord {
  id: number;
  reservation_id: number;
  status: FolioStatus;
  created_at: string;
  closed_at: string | null;
}

export interface FolioCharge {
  id: number;
  folio_id: number;
  description: string;
  amount: number;
  category: ChargeCategory;
  created_at: string;
}

export interface PaymentRecord {
  id: number;
  folio_id: number;
  amount: number;
  method: PaymentMethod;
  paid_at: string;
  /** GCash / Maya / bank reference number from the guest's screenshot */
  reference?: string | null;
}

export interface RequestRecord {
  id: number;
  room_number: string;
  request_type: RequestType;
  status: RequestStatus;
  created_at: string;
  notes: string | null;
  photo_url: string | null;
  completed_by_staff_id: number | null;
  completed_at: string | null;
}

export interface RoomStatusEvent {
  id: number;
  room_id: number;
  from_status: RoomStatus;
  to_status: RoomStatus;
  staff_id: number | null;
  at: string;
}

export interface HotelState {
  roomTypes: RoomTypeRecord[];
  rooms: RoomRecord[];
  staff: StaffMember[];
  reservations: ReservationRecord[];
  folios: FolioRecord[];
  charges: FolioCharge[];
  payments: PaymentRecord[];
  requests: RequestRecord[];
  statusEvents: RoomStatusEvent[];
  activeStaffId: number | null;
}

export interface CheckInInput {
  roomId: number;
  guestName: string;
  email: string;
  phone: string;
  checkInDate: string;
  checkOutDate: string;
  source: ReservationSource;
  nightlyRate?: number;
  /** Short-time package; omit for overnight */
  stayHours?: number | null;
  idType?: string;
  idNumber?: string;
  deposit?: number;
}
