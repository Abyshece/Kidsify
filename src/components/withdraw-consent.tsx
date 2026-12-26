"use client";

import { useState } from "react";
import { change } from "@/lib/local";

export function WithdrawConsent({ label, done }: { label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <p>
      <button
        type="button"
        data-look="flat"
        onClick={() => {
          change({ consent: false });
          setOk(true);
        }}
        className="liquid"
      >
        {label}
      </button>{" "}
      <span role="status">{ok ? done : ""}</span>
    </p>
  );
}
