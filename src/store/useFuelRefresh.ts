import { useEffect } from "react";
import { mockOnly } from "../deployment";
import { store } from "./index";

type RefreshRequest = PromiseLike<unknown> & { abort: () => void };

export function useFuelRefresh(load: () => RefreshRequest, enabled = true) {
  useEffect(() => {
    if (mockOnly || !enabled) return;

    let request: RefreshRequest | undefined;
    function refresh() {
      if (document.hidden || request || store.getState().fuelInterface.pending > 0) return;
      request = load();
      void request.then(() => { request = undefined; });
    }

    const timer = window.setInterval(refresh, 3000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      request?.abort();
    };
  }, [enabled, load]);
}
