import { useLayoutEffect } from "react";
import { parse as jsrootParse } from "jsroot";
import { brokerManagerGet, histogramSubjectGet } from "@ndmspc/ndmvr-core";
import { handleMessage } from "../stores/histogramWorkspace/handleMessage";

const useNdmspcWebsocket = (url = "ws://localhost:8080/ws/root.websocket", timeout = 60): null => {
  useLayoutEffect(() => {
    brokerManagerGet().createWs(url, false, timeout);
    const sub = brokerManagerGet()
      .getSubject()
      .subscribe((v: unknown) => {
        if (typeof v !== "string" || !v.startsWith("{")) return;

        // Parse plain JSON first so room envelopes don't get JSROOT circular references
        let rawMsg: Record<string, unknown>;
        try {
          rawMsg = JSON.parse(v) as Record<string, unknown>;
        } catch {
          return;
        }

        if (rawMsg?.payload && typeof rawMsg.payload === "object") {
          const outer = rawMsg.payload as Record<string, unknown>;
          const inner =
            outer.payload && typeof outer.payload === "object"
              ? (outer.payload as Record<string, unknown>)
              : outer;
          void handleMessage({ ...rawMsg, payload: inner });
          return;
        }

        const obj = jsrootParse(v);
        if (obj.arr && obj.arr.length > 0) {
          for (let i = 0; i < obj.arr.length; i++) {
            histogramSubjectGet().next({
              id: `pad${i + 1}`,
              opts: { render: "nested" },
              obj: obj.arr[i],
            });
          }
        } else if (obj._typename) {
          histogramSubjectGet().next({
            id: `pad1`,
            opts: { render: "" },
            obj: obj,
          });
        }
      });
    return () => {
      sub.unsubscribe();
    };
  }, [url, timeout]);

  return null;
};
export default useNdmspcWebsocket;
