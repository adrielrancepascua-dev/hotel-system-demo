"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { buildInitialHotelState, localIsoDate, nightsForStay } from "@/lib/demo";
import { folioBalance } from "@/lib/metrics";
import type {
  CheckInInput,
  ChargeCategory,
  HotelState,
  PaymentMethod,
  RequestType,
  ReservationSource,
  RoomStatus,
} from "@/lib/types";

const STORAGE_KEY = "demo-hotel-ph-state-v3";
const MAX_PHOTO_CHARS = 120_000;

type DemoStoreValue = {
  state: HotelState;
  hydrated: boolean;
  setActiveStaff: (staffId: number) => void;
  updateRoomStatus: (roomId: number, nextStatus: RoomStatus) => void;
  checkInGuest: (input: CheckInInput) => { reservationId: number; folioId: number } | null;
  checkOutGuest: (roomId: number, closeFolio: boolean) => void;
  createReservation: (input: CheckInInput & { status?: "booked" | "checked_in" }) => number | null;
  activateBookedReservation: (reservationId: number) => boolean;
  cancelReservation: (reservationId: number) => boolean;
  addCharge: (
    folioId: number,
    description: string,
    amount: number,
    category: ChargeCategory,
  ) => void;
  addPayment: (
    folioId: number,
    amount: number,
    method: PaymentMethod,
    reference?: string | null,
  ) => void;
  /** Add hours to a short-time stay and bill them at the room type's extra-hour rate */
  extendShortStay: (reservationId: number, hours: number) => void;
  closeFolio: (folioId: number) => void;
  createRequest: (input: {
    roomNumber: string;
    requestType: RequestType;
    notes?: string | null;
    photoUrl?: string | null;
  }) => void;
  completeRequest: (requestId: number) => void;
  resetDemo: () => void;
};

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function hasBookedHold(roomId: number, reservations: HotelState["reservations"]): boolean {
  return reservations.some((r) => r.room_id === roomId && r.status === "booked");
}

function sanitizeStateForStorage(state: HotelState): HotelState {
  return {
    ...state,
    requests: state.requests.map((r) => ({
      ...r,
      photo_url:
        r.photo_url && r.photo_url.length > MAX_PHOTO_CHARS ? null : r.photo_url,
    })),
  };
}

function persistState(state: HotelState) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(sanitizeStateForStorage(state)),
    );
  } catch {
    try {
      const stripped = {
        ...state,
        requests: state.requests.map((r) => ({ ...r, photo_url: null })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Quota full — keep working in memory only.
    }
  }
}

function loadState(): HotelState {
  if (typeof window === "undefined") {
    return buildInitialHotelState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return buildInitialHotelState();
    }
    const parsed = JSON.parse(raw) as HotelState;
    if (!parsed.rooms?.length || !parsed.roomTypes?.length || !parsed.staff?.length) {
      return buildInitialHotelState();
    }
    return {
      ...parsed,
      rooms: parsed.rooms,
      roomTypes: parsed.roomTypes,
      staff: parsed.staff,
      reservations: parsed.reservations ?? [],
      folios: parsed.folios ?? [],
      charges: parsed.charges ?? [],
      payments: parsed.payments ?? [],
      requests: parsed.requests ?? [],
      statusEvents: parsed.statusEvents ?? [],
      activeStaffId: parsed.activeStaffId ?? parsed.staff[0]?.id ?? 1,
    };
  } catch {
    return buildInitialHotelState();
  }
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HotelState>(buildInitialHotelState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    persistState(state);
  }, [hydrated, state]);

  const setActiveStaff = useCallback((staffId: number) => {
    setState((prev) => ({ ...prev, activeStaffId: staffId }));
  }, []);

  const updateRoomStatus = useCallback((roomId: number, nextStatus: RoomStatus) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      if (!room || room.status === nextStatus) return prev;

      const now = new Date().toISOString();
      return {
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, status: nextStatus, last_updated: now } : r,
        ),
        statusEvents: [
          {
            id: nextId(prev.statusEvents),
            room_id: roomId,
            from_status: room.status,
            to_status: nextStatus,
            staff_id: prev.activeStaffId,
            at: now,
          },
          ...prev.statusEvents,
        ],
      };
    });
  }, []);

  const checkInGuest = useCallback(
    (input: CheckInInput): { reservationId: number; folioId: number } | null => {
      const holder: { value: { reservationId: number; folioId: number } | null } = {
        value: null,
      };

      setState((prev) => {
        const room = prev.rooms.find((r) => r.id === input.roomId);
        if (!room || room.status !== "ready") {
          return prev;
        }
        if (hasBookedHold(input.roomId, prev.reservations)) {
          return prev;
        }

        const roomType = prev.roomTypes.find((t) => t.id === room.room_type_id);
        const nightlyRate = input.nightlyRate ?? roomType?.base_rate ?? 0;
        const nights = nightsForStay(input.checkInDate, input.checkOutDate);
        const shortPkg = input.stayHours
          ? roomType?.short_rates.find((p) => p.hours === input.stayHours)
          : undefined;
        const nowDate = new Date();
        const now = nowDate.toISOString();
        const leaveAt = shortPkg
          ? new Date(nowDate.getTime() + shortPkg.hours * 3600 * 1000)
          : null;
        const reservationId = nextId(prev.reservations);
        const folioId = nextId(prev.folios);
        const chargeId = nextId(prev.charges);

        holder.value = { reservationId, folioId };

        return {
          ...prev,
          rooms: prev.rooms.map((r) =>
            r.id === input.roomId
              ? { ...r, status: "occupied" as const, last_updated: now }
              : r,
          ),
          reservations: [
            {
              id: reservationId,
              room_id: input.roomId,
              guest_name: input.guestName.trim(),
              email: input.email.trim(),
              phone: input.phone.trim(),
              check_in_date: shortPkg ? localIsoDate(nowDate) : input.checkInDate,
              check_out_date: leaveAt ? localIsoDate(leaveAt) : input.checkOutDate,
              source: input.source,
              status: "checked_in",
              nightly_rate: nightlyRate,
              created_at: now,
              stay_hours: shortPkg?.hours ?? null,
              check_out_at: leaveAt?.toISOString() ?? null,
              id_type: input.idType?.trim() || undefined,
              id_number: input.idNumber?.trim() || undefined,
              deposit: input.deposit && input.deposit > 0 ? input.deposit : undefined,
            },
            ...prev.reservations,
          ],
          folios: [
            {
              id: folioId,
              reservation_id: reservationId,
              status: "open",
              created_at: now,
              closed_at: null,
            },
            ...prev.folios,
          ],
          charges: [
            {
              id: chargeId,
              folio_id: folioId,
              description: shortPkg
                ? `Room ${room.room_number} · ${shortPkg.hours} hrs short time`
                : `Room ${room.room_number} · ${nights} night${nights > 1 ? "s" : ""}`,
              amount: shortPkg ? shortPkg.rate : nightlyRate * nights,
              category: "room",
              created_at: now,
            },
            ...prev.charges,
          ],
          statusEvents: [
            {
              id: nextId(prev.statusEvents),
              room_id: input.roomId,
              from_status: room.status,
              to_status: "occupied",
              staff_id: prev.activeStaffId,
              at: now,
            },
            ...prev.statusEvents,
          ],
        };
      });

      return holder.value;
    },
    [],
  );

  const createReservation = useCallback(
    (input: CheckInInput & { status?: "booked" | "checked_in" }) => {
      if (input.status === "checked_in") {
        const result = checkInGuest(input);
        return result?.reservationId ?? null;
      }

      let reservationId: number | null = null;

      setState((prev) => {
        const room = prev.rooms.find((r) => r.id === input.roomId);
        if (!room || room.status !== "ready") return prev;
        if (hasBookedHold(input.roomId, prev.reservations)) return prev;

        const roomType = prev.roomTypes.find((t) => t.id === room.room_type_id);
        const nightlyRate = input.nightlyRate ?? roomType?.base_rate ?? 0;
        const now = new Date().toISOString();
        reservationId = nextId(prev.reservations);

        return {
          ...prev,
          reservations: [
            {
              id: reservationId,
              room_id: input.roomId,
              guest_name: input.guestName.trim(),
              email: input.email.trim(),
              phone: input.phone.trim(),
              check_in_date: input.checkInDate,
              check_out_date: input.checkOutDate,
              source: input.source,
              status: "booked",
              nightly_rate: nightlyRate,
              created_at: now,
            },
            ...prev.reservations,
          ],
        };
      });

      return reservationId;
    },
    [checkInGuest],
  );

  const checkOutGuest = useCallback((roomId: number, closeFolio: boolean) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      if (!room || room.status !== "occupied") return prev;

      const reservation = prev.reservations.find(
        (r) => r.room_id === roomId && r.status === "checked_in",
      );
      const now = new Date().toISOString();

      return {
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId
            ? { ...r, status: "needs_cleaning" as const, last_updated: now }
            : r,
        ),
        reservations: reservation
          ? prev.reservations.map((r) =>
              r.id === reservation.id ? { ...r, status: "checked_out" as const } : r,
            )
          : prev.reservations,
        folios:
          reservation && closeFolio
            ? prev.folios.map((f) =>
                f.reservation_id === reservation.id
                  ? { ...f, status: "closed" as const, closed_at: now }
                  : f,
              )
            : prev.folios,
        statusEvents: [
          {
            id: nextId(prev.statusEvents),
            room_id: roomId,
            from_status: room.status,
            to_status: "needs_cleaning",
            staff_id: prev.activeStaffId,
            at: now,
          },
          ...prev.statusEvents,
        ],
      };
    });
  }, []);

  const activateBookedReservation = useCallback((reservationId: number) => {
    let ok = false;

    setState((prev) => {
      const reservation = prev.reservations.find((r) => r.id === reservationId);
      if (!reservation || reservation.status !== "booked") return prev;

      const room = prev.rooms.find((r) => r.id === reservation.room_id);
      if (!room || room.status !== "ready") return prev;

      const nights = nightsForStay(reservation.check_in_date, reservation.check_out_date);
      const now = new Date().toISOString();
      const folioId = nextId(prev.folios);
      const chargeId = nextId(prev.charges);
      ok = true;

      return {
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === room.id ? { ...r, status: "occupied" as const, last_updated: now } : r,
        ),
        reservations: prev.reservations.map((r) =>
          r.id === reservationId ? { ...r, status: "checked_in" as const } : r,
        ),
        folios: [
          {
            id: folioId,
            reservation_id: reservationId,
            status: "open",
            created_at: now,
            closed_at: null,
          },
          ...prev.folios,
        ],
        charges: [
          {
            id: chargeId,
            folio_id: folioId,
            description: `Room ${room.room_number} · ${nights} night${nights > 1 ? "s" : ""}`,
            amount: reservation.nightly_rate * nights,
            category: "room",
            created_at: now,
          },
          ...prev.charges,
        ],
        statusEvents: [
          {
            id: nextId(prev.statusEvents),
            room_id: room.id,
            from_status: room.status,
            to_status: "occupied",
            staff_id: prev.activeStaffId,
            at: now,
          },
          ...prev.statusEvents,
        ],
      };
    });

    return ok;
  }, []);

  const cancelReservation = useCallback((reservationId: number) => {
    let ok = false;
    setState((prev) => {
      const reservation = prev.reservations.find((r) => r.id === reservationId);
      if (!reservation || reservation.status !== "booked") return prev;
      ok = true;
      return {
        ...prev,
        reservations: prev.reservations.map((r) =>
          r.id === reservationId ? { ...r, status: "cancelled" as const } : r,
        ),
      };
    });
    return ok;
  }, []);

  const addCharge = useCallback(
    (folioId: number, description: string, amount: number, category: ChargeCategory) => {
      setState((prev) => {
        const folio = prev.folios.find((f) => f.id === folioId);
        if (!folio || folio.status === "closed") return prev;

        return {
          ...prev,
          charges: [
            {
              id: nextId(prev.charges),
              folio_id: folioId,
              description,
              amount,
              category,
              created_at: new Date().toISOString(),
            },
            ...prev.charges,
          ],
        };
      });
    },
    [],
  );

  const addPayment = useCallback(
    (folioId: number, amount: number, method: PaymentMethod, reference?: string | null) => {
      setState((prev) => {
        const folio = prev.folios.find((f) => f.id === folioId);
        if (!folio) return prev;
        const ref = method === "cash" ? null : reference?.trim() || null;

        return {
          ...prev,
          payments: [
            {
              id: nextId(prev.payments),
              folio_id: folioId,
              amount,
              method,
              paid_at: new Date().toISOString(),
              reference: ref,
            },
            ...prev.payments,
          ],
        };
      });
    },
    [],
  );

  const closeFolio = useCallback((folioId: number) => {
    setState((prev) => ({
      ...prev,
      folios: prev.folios.map((f) =>
        f.id === folioId
          ? { ...f, status: "closed" as const, closed_at: new Date().toISOString() }
          : f,
      ),
    }));
  }, []);

  const extendShortStay = useCallback((reservationId: number, hours: number) => {
    setState((prev) => {
      const reservation = prev.reservations.find((r) => r.id === reservationId);
      if (!reservation || reservation.status !== "checked_in" || !reservation.check_out_at) {
        return prev;
      }
      const room = prev.rooms.find((r) => r.id === reservation.room_id);
      const roomType = room
        ? prev.roomTypes.find((t) => t.id === room.room_type_id)
        : undefined;
      const folio = prev.folios.find(
        (f) => f.reservation_id === reservationId && f.status === "open",
      );
      if (!room || !roomType || !folio) return prev;

      const leaveAt = new Date(
        new Date(reservation.check_out_at).getTime() + hours * 3600 * 1000,
      );

      return {
        ...prev,
        reservations: prev.reservations.map((r) =>
          r.id === reservationId
            ? {
                ...r,
                stay_hours: (r.stay_hours ?? 0) + hours,
                check_out_at: leaveAt.toISOString(),
                check_out_date: localIsoDate(leaveAt),
              }
            : r,
        ),
        charges: [
          {
            id: nextId(prev.charges),
            folio_id: folio.id,
            description: `Extra ${hours} hr${hours > 1 ? "s" : ""} · Room ${room.room_number}`,
            amount: roomType.extra_hour_rate * hours,
            category: "room",
            created_at: new Date().toISOString(),
          },
          ...prev.charges,
        ],
      };
    });
  }, []);

  const createRequest = useCallback(
    (input: {
      roomNumber: string;
      requestType: RequestType;
      notes?: string | null;
      photoUrl?: string | null;
    }) => {
      const photo =
        input.photoUrl && input.photoUrl.length > MAX_PHOTO_CHARS
          ? null
          : (input.photoUrl ?? null);

      setState((prev) => ({
        ...prev,
        requests: [
          {
            id: nextId(prev.requests),
            room_number: input.roomNumber,
            request_type: input.requestType,
            status: "pending",
            created_at: new Date().toISOString(),
            notes: input.notes ?? null,
            photo_url: photo,
            completed_by_staff_id: null,
            completed_at: null,
          },
          ...prev.requests,
        ],
      }));
    },
    [],
  );

  const completeRequest = useCallback((requestId: number) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: "completed" as const,
              completed_by_staff_id: prev.activeStaffId,
              completed_at: new Date().toISOString(),
            }
          : r,
      ),
    }));
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = buildInitialHotelState();
    setState(fresh);
    persistState(fresh);
  }, []);

  const value = useMemo<DemoStoreValue>(
    () => ({
      state,
      hydrated,
      setActiveStaff,
      updateRoomStatus,
      checkInGuest,
      checkOutGuest,
      createReservation,
      activateBookedReservation,
      cancelReservation,
      addCharge,
      addPayment,
      closeFolio,
      extendShortStay,
      createRequest,
      completeRequest,
      resetDemo,
    }),
    [
      state,
      hydrated,
      setActiveStaff,
      updateRoomStatus,
      checkInGuest,
      checkOutGuest,
      createReservation,
      activateBookedReservation,
      cancelReservation,
      addCharge,
      addPayment,
      closeFolio,
      extendShortStay,
      createRequest,
      completeRequest,
      resetDemo,
    ],
  );

  return (
    <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>
  );
}

export function useDemoStore(): DemoStoreValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useDemoStore must be used within DemoStoreProvider");
  }
  return ctx;
}

export function useActiveStaff() {
  const { state } = useDemoStore();
  return state.staff.find((s) => s.id === state.activeStaffId) ?? null;
}

export function useFolioBalance(folioId: number): number {
  const { state } = useDemoStore();
  return folioBalance(folioId, state.charges, state.payments);
}

export type { ReservationSource };
