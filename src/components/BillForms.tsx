"use client";

import { useState } from "react";

import { paymentMethodLabels } from "@/lib/constants";
import { formatMoney } from "@/lib/demo";
import type { PaymentMethod } from "@/lib/types";

const quickCharges: Array<[string, number]> = [
  ["Extra towels", 150],
  ["Late checkout", 500],
  ["Minibar", 250],
  ["Laundry", 300],
];

/** Add an extra to a guest's bill. Used on Front Desk and Bills. */
export function ChargeForm({
  onAdd,
}: {
  onAdd: (description: string, amount: number) => void;
}) {
  const [description, setDescription] = useState(quickCharges[0][0]);
  const [amount, setAmount] = useState(quickCharges[0][1]);

  return (
    <form
      className="hotel-animate-rise mt-4 space-y-2 rounded-xl border border-border bg-cream p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (amount <= 0) return;
        onAdd(description.trim() || "Charge", amount);
      }}
    >
      <p className="font-semibold text-navy">Add to bill</p>
      <div className="flex flex-wrap gap-2">
        {quickCharges.map(([label, price]) => (
          <button
            key={label}
            type="button"
            className={`hotel-btn text-xs ${
              description === label ? "hotel-btn-gold" : "hotel-btn-secondary"
            }`}
            onClick={() => {
              setDescription(label);
              setAmount(price);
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
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="hotel-input"
      />
      <label className="hotel-label block" htmlFor="charge-amount">
        Amount in pesos
      </label>
      <input
        id="charge-amount"
        type="number"
        required
        min={1}
        step={1}
        value={amount || ""}
        onChange={(e) => setAmount(Number(e.target.value))}
        className="hotel-input"
      />
      <button type="submit" className="staff-mode-action staff-mode-action-primary">
        Add {formatMoney(amount)}
      </button>
    </form>
  );
}

/**
 * Take money for a bill. Cash is often handed over in round notes, so anything
 * above the balance is shown as change and never recorded as an overpayment.
 */
export function PaymentForm({
  balance,
  submitLabel,
  onPay,
}: {
  balance: number;
  submitLabel: string;
  onPay: (amount: number, method: PaymentMethod) => void;
}) {
  const [received, setReceived] = useState(balance);
  const [method, setMethod] = useState<PaymentMethod>("gcash");

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (received <= 0) return;
        onPay(Math.min(received, balance), method);
      }}
    >
      <div>
        <label className="hotel-label mb-1 block" htmlFor="pay-amount">
          Amount received
        </label>
        <input
          id="pay-amount"
          type="number"
          required
          min={1}
          step={1}
          value={received || ""}
          onChange={(e) => setReceived(Number(e.target.value))}
          className="hotel-input"
        />
      </div>
      {received > balance && (
        <p className="font-semibold text-navy">
          Change to give back: {formatMoney(received - balance)}
        </p>
      )}
      <div>
        <label className="hotel-label mb-1 block" htmlFor="pay-method">
          Paid with
        </label>
        <select
          id="pay-method"
          value={method}
          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          className="hotel-input"
        >
          {(Object.keys(paymentMethodLabels) as PaymentMethod[]).map((key) => (
            <option key={key} value={key}>
              {paymentMethodLabels[key]}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="staff-mode-action staff-mode-action-primary">
        {submitLabel}
      </button>
    </form>
  );
}
