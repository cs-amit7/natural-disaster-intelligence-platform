import { useEffect, useState } from "react";
import { subscribeColdStart } from "../api/client.js";

export default function ColdStartBanner() {
  const [isWakingUp, setIsWakingUp] = useState(false);

  useEffect(() => {
    return subscribeColdStart(setIsWakingUp);
  }, []);

  if (!isWakingUp) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-950"
    >
      Waking up the server… This may take up to a minute on first load.
    </div>
  );
}
