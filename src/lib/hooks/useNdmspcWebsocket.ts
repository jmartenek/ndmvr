import { useLayoutEffect, useRef } from "react";
import { parse as jsrootParse } from "jsroot";
import {
  brokerManagerGet,
  histogramSubjectGet,
  canvasSubjectGet,
  binInfoSubjectGet,
} from "@ndmspc/ndmvr-core";
import { usePadsStore } from "../stores/pads/store";

const useNdmspcWebsocket = (url = "ws://localhost:8080/ws/root.websocket", timeout = 60): null => {
  const metaRef = useRef<{ group?: string; path?: string[] }>({});
  const latestBinRef = useRef<any>(null);

  useLayoutEffect(() => {
    brokerManagerGet().createWs(url, false, timeout);

    const sub = brokerManagerGet()
      .getSubject()
      .subscribe((v: unknown) => {
        if (typeof v !== "string" || !v.startsWith("{") || v.includes('"heartbeat"')) return;
        const payload = jsrootParse(v)?.payload;
        if (!payload) return;

        if (payload.group) metaRef.current.group = payload.group;
        if (Array.isArray(payload.combinations?.active)) {
          metaRef.current.path = payload.combinations.active.slice(0, 3);
        }

        const pads = payload.pad;
        if (!Array.isArray(pads)) return;

        const canvasPads = [];
        for (const p of pads) {
          const type = p.value?._typename ?? "";
          if (type.startsWith("TH2") || type.startsWith("TH3")) {
            histogramSubjectGet().next({ id: p.pad, opts: { render: "ndmvr" }, obj: p.value });
          } else if (!type.includes("NLogString")) {
            canvasPads.push({
              padId: p.pad,
              tab: { label: p.label || p.value?.fName || p.pad, value: p.value },
              replace: p.replace,
            });
          }
        }
        if (canvasPads.length > 0) usePadsStore.getState().insert(canvasPads);
      });

    //     const sub = binInfoSubjectGet()
    //   .getObservable()
    //   .subscribe((next) => {
    //     if (!next.instanceId) return;
    //     if (prev.current !== next) setBinInfo(next);
    //     prev.current = next;
    //   });
    // return () => sub.unsubscribe();

    const binSub = binInfoSubjectGet()
      .getObservable()
      .subscribe((info) => {
        if (info?.instanceId != null) latestBinRef.current = info;
      });

    const cinemaSub = canvasSubjectGet()
      .getObservable()
      .subscribe((e) => {
        if (!e) return;
        const type = e.obj?._typename ?? "";
        const isParent3D = type.startsWith("TH2") || type.startsWith("TH3");

        if (e.obj && !isParent3D) {
          usePadsStore.getState().insert([
            {
              padId: e.id ? e.id.replace("-cinema", "") : "pad1",
              tab: { label: e.obj.fName || e.obj.fTitle || "projection", value: e.obj },
              replace: true,
            },
          ]);
          return;
        }
        const binInfo = latestBinRef.current;
        const c = binInfo?.coords?.[0];
        const { group = "ndmspc/ngnt", path } = metaRef.current;
        const ws = (brokerManagerGet().getBrokerByUrl(url, false) as any)?.ws;

        if (!c || typeof c.bin !== "number" || !path?.length || ws?.readyState !== WebSocket.OPEN) return;

        ws.send(
          JSON.stringify({
            requestId: crypto.randomUUID(),
            method: "PATCH",
            path: `${group}/map`,
            payload: {
              level: 0,
              path,
              point: [],
              args: {
                name: c.name || "mean-sigma-entries",
                bin: c.bin,
                cont: binInfo.content ?? 0,
                binx: c.x?.max ?? 1,
                biny: c.y?.max ?? 1,
                binz: c.z?.max ?? 1,
                grx: 0,
                gry: 0,
                grz: 0,
              },
            },
          }),
        );
      });

    return () => {
      sub.unsubscribe();
      binSub.unsubscribe();
      cinemaSub.unsubscribe();
    };
  }, [url, timeout]);

  return null;
};

export default useNdmspcWebsocket;
