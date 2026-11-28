import { useCallback, useRef } from "react";

// Keep a second click from starting another request before React paints disabled UI.
export default function useSingleFlight(action) {
  const inFlight = useRef(false);

  return useCallback(
    async (...args) => {
      if (inFlight.current) {
        args[0]?.preventDefault?.();
        return;
      }
      inFlight.current = true;
      try {
        return await action(...args);
      } finally {
        inFlight.current = false;
      }
    },
    [action],
  );
}
