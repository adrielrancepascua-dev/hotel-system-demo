"use client";

import { useState } from "react";

import { PanelSkeleton } from "@/components/PanelSkeleton";
import { useToast } from "@/components/Toast";
import { requestTypeLabels } from "@/lib/constants";
import { timeAgo } from "@/lib/demo";
import { useDemoStore } from "@/lib/store/DemoStore";
import type { RequestRecord } from "@/lib/types";

export function RequestFeedPanel() {
  const { state, hydrated, completeRequest } = useDemoStore();
  const { notify } = useToast();
  const [showDone, setShowDone] = useState(false);

  if (!hydrated) {
    return <PanelSkeleton label="Loading requests" />;
  }

  // Longest wait first: that guest should be helped next.
  const waiting = state.requests
    .filter((r) => r.status === "pending")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const done = state.requests
    .filter((r) => r.status === "completed")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));

  function renderRequest(request: RequestRecord) {
    const isWaiting = request.status === "pending";
    const helper = state.staff.find((s) => s.id === request.completed_by_staff_id);
    return (
      <li key={request.id} className="flex items-center gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-navy">
            Room {request.room_number}: {requestTypeLabels[request.request_type]}
          </p>
          {request.notes && <p className="text-sm text-navy">{request.notes}</p>}
          <p className="text-sm text-muted">
            {isWaiting
              ? `Asked ${timeAgo(request.created_at)}`
              : `Done ${timeAgo(request.completed_at ?? request.created_at)}${
                  helper ? ` by ${helper.name}` : ""
                }`}
          </p>
          {request.photo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={request.photo_url}
              alt={`Photo from room ${request.room_number}`}
              className="mt-2 max-h-40 rounded-lg border border-border object-cover"
            />
          )}
        </div>
        {isWaiting && (
          <button
            type="button"
            aria-label={`Mark done: Room ${request.room_number}, ${requestTypeLabels[request.request_type]}`}
            onClick={() => {
              completeRequest(request.id);
              notify(
                `Done: ${requestTypeLabels[request.request_type]} · Room ${request.room_number}`,
              );
            }}
            className="hotel-btn hotel-btn-gold min-h-11 shrink-0"
          >
            Done
          </button>
        )}
      </li>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6 sm:py-5">
      <h2 className="text-lg font-bold leading-tight text-navy">
        {waiting.length === 0
          ? "No one is waiting"
          : `${waiting.length} guest${waiting.length === 1 ? "" : "s"} waiting`}
      </h2>
      <p className="text-sm text-muted">
        {waiting.length === 0
          ? "New requests from guests will show here."
          : "Tap Done when you have helped them."}
      </p>

      {waiting.length > 0 && (
        <ul className="hotel-card mt-3 divide-y divide-border">
          {waiting.map(renderRequest)}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={showDone}
            onClick={() => setShowDone((v) => !v)}
            className="staff-mode-action staff-mode-action-secondary mt-4"
          >
            {showDone ? "Hide finished requests" : `Show finished requests (${done.length})`}
          </button>
          {showDone && (
            <ul className="hotel-card mt-3 divide-y divide-border">
              {done.map(renderRequest)}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
