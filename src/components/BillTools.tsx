"use client";

import { useState } from "react";

import { paymentMethodLabels } from "@/lib/constants";
import { formatMoney } from "@/lib/demo";
import { seniorPwdDiscount } from "@/lib/metrics";
import type { FolioCharge, PaymentMethod } from "@/lib/types";

const METHODS: PaymentMethod[] = ["cash", "gcash", "maya", "card", "transfer"];

/** One tap per method instead of a dropdown; ref no. only where there is one. */
export function PaymentMethodFields({
  idPrefix,
  method,
  onMethod,
  reference,
  onReference,
}: {
  idPrefix: string;
  method: PaymentMethod;
  onMethod: (m: PaymentMethod) => void;
  reference: string;
  onReference: (ref: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Payment method" className="grid grid-cols-5 gap-1">
        {METHODS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={method === m}
            onClick={() => onMethod(m)}
            className={`hotel-btn min-h-10 px-1 text-xs ${
              method === m ? "hotel-btn-gold" : "hotel-btn-secondary"
            }`}
          >
            {m === "transfer" ? "Bank" : paymentMethodLabels[m]}
          </button>
        ))}
      </div>
      {method !== "cash" && (
        <>
          <label className="sr-only" htmlFor={`${idPrefix}-ref`}>
            Reference number
          </label>
          <input
            id={`${idPrefix}-ref`}
            value={reference}
            onChange={(e) => onReference(e.target.value)}
            inputMode={method === "card" ? "text" : "numeric"}
            className="hotel-input text-sm"
            placeholder={
              method === "card" ? "Approval code (optional)" : "Ref no. from their screenshot"
            }
          />
        </>
      )}
    </div>
  );
}

/** Senior / PWD discount: VAT removed on the qualifying share, then 20% off. */
export function SeniorPwdDiscountForm({
  idPrefix,
  charges,
  defaultGuests,
  onApply,
  onCancel,
}: {
  idPrefix: string;
  charges: FolioCharge[];
  defaultGuests: number;
  onApply: (amount: number, description: string) => void;
  onCancel: () => void;
}) {
  const [guests, setGuests] = useState(Math.max(1, defaultGuests));
  const [qualifying, setQualifying] = useState(1);
  const [kind, setKind] = useState<"Senior" | "PWD">("Senior");
  const [idNumber, setIdNumber] = useState("");

  const roomTotal = charges
    .filter((c) => c.category === "room")
    .reduce((sum, c) => sum + c.amount, 0);
  const discount = seniorPwdDiscount(roomTotal, guests, qualifying);
  const canApply = discount > 0 && idNumber.trim().length > 0;

  return (
    <form
      className="hotel-animate-rise space-y-2 rounded-xl border border-border bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canApply) return;
        onApply(
          discount,
          `${kind} discount (${qualifying} of ${guests}) · ID ${idNumber.trim()}`,
        );
      }}
    >
      <p className="hotel-label">Senior / PWD discount</p>
      <div role="group" aria-label="Discount type" className="grid grid-cols-2 gap-1">
        {(["Senior", "PWD"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`hotel-btn min-h-10 text-xs ${kind === k ? "hotel-btn-gold" : "hotel-btn-secondary"}`}
          >
            {k === "Senior" ? "Senior citizen" : "PWD"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted" htmlFor={`${idPrefix}-guests`}>
          Guests in room
          <input
            id={`${idPrefix}-guests`}
            type="number"
            min={1}
            max={10}
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
            className="hotel-input mt-1 text-sm"
          />
        </label>
        <label className="text-xs text-muted" htmlFor={`${idPrefix}-qualifying`}>
          With {kind} ID
          <input
            id={`${idPrefix}-qualifying`}
            type="number"
            min={1}
            max={guests}
            value={qualifying}
            onChange={(e) =>
              setQualifying(Math.min(guests, Math.max(1, Number(e.target.value) || 1)))
            }
            className="hotel-input mt-1 text-sm"
          />
        </label>
      </div>
      <label className="sr-only" htmlFor={`${idPrefix}-idno`}>
        {kind} ID number
      </label>
      <input
        id={`${idPrefix}-idno`}
        required
        value={idNumber}
        onChange={(e) => setIdNumber(e.target.value)}
        className="hotel-input text-sm"
        placeholder={`${kind} ID number (required)`}
      />
      <p className="text-xs text-muted">
        Room charges {formatMoney(roomTotal)} · their share has VAT removed, then 20% off.
      </p>
      <div className="flex gap-2">
        <button type="button" className="hotel-btn hotel-btn-secondary flex-1" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canApply}
          className="hotel-btn hotel-btn-primary flex-1 disabled:opacity-50"
        >
          Apply −{formatMoney(discount)}
        </button>
      </div>
    </form>
  );
}

export function hasDiscount(charges: FolioCharge[]): boolean {
  return charges.some((c) => c.category === "discount");
}
