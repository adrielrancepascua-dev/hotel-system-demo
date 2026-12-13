"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HOTEL, ID_TYPES, reservationSourceLabels } from "@/lib/constants";
import { formatMoney, localIsoDate } from "@/lib/demo";
import { useDemoStore } from "@/lib/store/DemoStore";
import type { ReservationSource } from "@/lib/types";

type CheckInModalProps = {
  roomId: number;
  roomNumber: string;
  defaultRate: number;
  /** Short-time packages for this room type; hidden when booking ahead */
  shortRates?: Array<{ hours: number; rate: number }>;
  onClose: () => void;
  onSuccess?: () => void;
  mode?: "check_in" | "book";
};

function todayIso(): string {
  return localIsoDate();
}

/** Matches --motion-fast so the dialog unmounts as its exit animation ends. */
const EXIT_MS = 160;

export function CheckInModal({
  roomId,
  roomNumber,
  defaultRate,
  shortRates = [],
  onClose,
  onSuccess,
  mode = "check_in",
}: CheckInModalProps) {
  const { checkInGuest, createReservation } = useDemoStore();
  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [nights, setNights] = useState(1);
  const [showMore, setShowMore] = useState(false);
  const [email, setEmail] = useState("");
  const [checkInDate, setCheckInDate] = useState(todayIso());
  const [source, setSource] = useState<ReservationSource>("walk_in");
  const [nightlyRate, setNightlyRate] = useState(defaultRate);
  const canShortTime = mode === "check_in" && shortRates.length > 0;
  const [stayHours, setStayHours] = useState<number | null>(null);
  const [takeDeposit, setTakeDeposit] = useState(mode === "check_in");
  const [idType, setIdType] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const shortPkg = shortRates.find((p) => p.hours === stayHours);
  /** Captured once so the "out at" preview is stable while the form is open. */
  const [openedAt] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const exitTimer = useRef<number | null>(null);

  const checkOutDate = useMemo(() => {
    const start = new Date(`${checkInDate}T12:00:00`);
    start.setDate(start.getDate() + Math.max(1, nights));
    return localIsoDate(start);
  }, [checkInDate, nights]);

  const requestClose = useCallback(() => {
    if (exitTimer.current !== null) return;
    setIsClosing(true);
    exitTimer.current = window.setTimeout(onClose, EXIT_MS);
  }, [onClose]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") requestClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  useEffect(
    () => () => {
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    },
    [],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!guestName.trim()) {
      setError("Guest name is required.");
      return;
    }

    const input = {
      roomId,
      guestName,
      email,
      phone,
      checkInDate,
      checkOutDate,
      source,
      nightlyRate,
      stayHours: shortPkg ? shortPkg.hours : null,
      idType: idType || undefined,
      idNumber,
      deposit: takeDeposit ? HOTEL.keyDeposit : 0,
    };

    if (mode === "book") {
      const id = createReservation({ ...input, status: "booked" });
      if (!id) {
        setError("Room is not free to book (may already be held).");
        return;
      }
    } else {
      const result = checkInGuest(input);
      if (!result) {
        setError("Room must be Ready and not held for another guest.");
        return;
      }
    }

    onSuccess?.();
    requestClose();
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-navy-deep/50 p-3 sm:items-center sm:p-4 ${
        isClosing ? "hotel-animate-fade-out" : "hotel-animate-fade"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-title"
      onClick={requestClose}
    >
      <div
        className={`hotel-card hotel-card-accent max-h-[92vh] w-full max-w-md overflow-y-auto p-5 sm:p-6 ${
          isClosing ? "hotel-animate-sheet-out" : "hotel-animate-sheet"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="hotel-label text-gold">Room {roomNumber}</p>
        <h2 id="checkin-title" className="font-display mt-1 text-2xl font-semibold text-navy">
          {mode === "book" ? "New booking" : "Quick check-in"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Name + how long is enough for walk-ins. ID and contact are optional.
        </p>
        <div className="hotel-divider my-4" />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="hotel-label" htmlFor="guest-name">
              Guest name
            </label>
            <input
              id="guest-name"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-3 text-base text-navy"
              placeholder="e.g. Miguel Ramos"
              autoFocus
            />
          </div>

          {canShortTime && (
            <div role="group" aria-label="Stay type" className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={stayHours === null}
                onClick={() => setStayHours(null)}
                className={`hotel-btn ${stayHours === null ? "hotel-btn-gold" : "hotel-btn-secondary"}`}
              >
                Overnight
              </button>
              <button
                type="button"
                aria-pressed={stayHours !== null}
                onClick={() => setStayHours(stayHours ?? shortRates[0].hours)}
                className={`hotel-btn ${stayHours !== null ? "hotel-btn-gold" : "hotel-btn-secondary"}`}
              >
                Short time
              </button>
            </div>
          )}

          {shortPkg ? (
            <div className="flex flex-wrap gap-2">
              {shortRates.map((pkg) => (
                <button
                  key={pkg.hours}
                  type="button"
                  aria-pressed={stayHours === pkg.hours}
                  onClick={() => setStayHours(pkg.hours)}
                  className={`hotel-btn ${stayHours === pkg.hours ? "hotel-btn-gold" : "hotel-btn-secondary"}`}
                >
                  {pkg.hours} hrs · {formatMoney(pkg.rate)}
                </button>
              ))}
            </div>
          ) : (
          <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="hotel-label" htmlFor="nights">
                Nights
              </label>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  className="hotel-btn hotel-btn-secondary min-h-11 min-w-11 px-0"
                  onClick={() => setNights((n) => Math.max(1, n - 1))}
                  aria-label="Fewer nights"
                >
                  −
                </button>
                <input
                  id="nights"
                  type="number"
                  min={1}
                  max={30}
                  value={nights}
                  onChange={(e) => setNights(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-border bg-surface px-2 py-2.5 text-center text-base text-navy"
                />
                <button
                  type="button"
                  className="hotel-btn hotel-btn-secondary min-h-11 min-w-11 px-0"
                  onClick={() => setNights((n) => Math.min(30, n + 1))}
                  aria-label="More nights"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label className="hotel-label" htmlFor="guest-phone">
                Phone <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <input
                id="guest-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                placeholder="09XX…"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 7].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNights(n)}
                className={`hotel-btn ${nights === n ? "hotel-btn-gold" : "hotel-btn-secondary"}`}
              >
                {n} night{n > 1 ? "s" : ""}
              </button>
            ))}
          </div>

          </>
          )}

          {shortPkg ? (
            <p className="rounded-lg bg-cream px-3 py-2.5 text-sm text-navy">
              Out at{" "}
              <strong>
                {new Date(openedAt + shortPkg.hours * 3600 * 1000).toLocaleTimeString(
                  "en-PH",
                  { hour: "numeric", minute: "2-digit" },
                )}
              </strong>{" "}
              · <strong>{formatMoney(shortPkg.rate)}</strong> room charge
            </p>
          ) : (
            <p className="rounded-lg bg-cream px-3 py-2.5 text-sm text-navy">
              Out <strong>{checkOutDate}</strong> ·{" "}
              <strong>{formatMoney(nightlyRate * nights)}</strong> room charge
              <span className="text-muted"> · {formatMoney(nightlyRate)}/night</span>
            </p>
          )}

          {shortPkg && (
            <div>
              <label className="hotel-label" htmlFor="guest-phone-short">
                Phone <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <input
                id="guest-phone-short"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                placeholder="09XX…"
              />
            </div>
          )}

          {mode === "check_in" && (
            <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm text-navy">
              <input
                type="checkbox"
                checked={takeDeposit}
                onChange={(e) => setTakeDeposit(e.target.checked)}
                className="h-4 w-4 accent-[var(--gold)]"
              />
              Collected {formatMoney(HOTEL.keyDeposit)} key deposit
              <span className="ml-auto text-xs text-muted">returned at checkout</span>
            </label>
          )}

          <div>
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              aria-expanded={showMore}
              className="text-sm font-semibold text-gold underline-offset-2 hover:underline"
            >
              {showMore ? "Hide extra details" : "More details (ID, email, source, rate)"}
            </button>

            <div className="hotel-collapse" data-open={showMore} inert={!showMore}>
              <div>
                <div className="mt-3 space-y-3 rounded-xl border border-border bg-cream/50 p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                    <div>
                      <label className="hotel-label" htmlFor="id-type">
                        Valid ID
                      </label>
                      <select
                        id="id-type"
                        value={idType}
                        onChange={(e) => setIdType(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                      >
                        <option value="">Not recorded</option>
                        {ID_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="hotel-label" htmlFor="id-number">
                        Last 4
                      </label>
                      <input
                        id="id-number"
                        inputMode="numeric"
                        maxLength={4}
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                        placeholder="1234"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="hotel-label" htmlFor="guest-email">
                      Email
                    </label>
                    <input
                      id="guest-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                      placeholder="optional"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="hotel-label" htmlFor="check-in">
                        Check-in date
                      </label>
                      <input
                        id="check-in"
                        type="date"
                        value={checkInDate}
                        onChange={(e) => setCheckInDate(e.target.value || todayIso())}
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                      />
                    </div>
                    <div>
                      <label className="hotel-label" htmlFor="source">
                        How they booked
                      </label>
                      <select
                        id="source"
                        value={source}
                        onChange={(e) => setSource(e.target.value as ReservationSource)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                      >
                        {(Object.keys(reservationSourceLabels) as ReservationSource[]).map(
                          (key) => (
                            <option key={key} value={key}>
                              {reservationSourceLabels[key]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="hotel-label" htmlFor="rate">
                      Nightly rate (₱)
                    </label>
                    <input
                      id="rate"
                      type="number"
                      min={0}
                      step={1}
                      value={nightlyRate}
                      onChange={(e) => setNightlyRate(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-navy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <p className="hotel-alert hotel-alert-error hotel-animate-rise">{error}</p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={requestClose}
              className="hotel-btn hotel-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="hotel-btn hotel-btn-gold min-h-12">
              {mode === "book" ? "Save booking" : "Check in now"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
