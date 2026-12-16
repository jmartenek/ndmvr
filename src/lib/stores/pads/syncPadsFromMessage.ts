import { parse as jsrootParse } from "jsroot";
import { brokerManagerGet, canvasSubjectGet, binInfoSubjectGet } from "@ndmspc/ndmvr-core";
import { usePadsStore, type PadTab } from "./store";
import { useBrokerStore } from "../broker/store";
import { STAT } from "../broker/constants";

type BinInfo = {
  instanceId?: unknown;
  content?: unknown;
  coords?: Array<{
    name?: string;
    bin?: number;
    x?: { max?: number };
    y?: { max?: number };
    z?: { max?: number };
  }>;
};

type PadItem = {
  pad: string;
  label?: string;
  replace?: boolean;
  value?: { _typename?: string; fName?: string };
};

type WsPayload = {
  payload?: {
    session?: string;
    group?: string;
    combinations?: { active?: string[] };
    pads?: Record<string, PadItem[]>;
    pad?: PadItem[];
  };
};

type RoomSource = object & {
  invoke?: (action: string, params?: Record<string, unknown>) => Promise<unknown>;
};

const is3D = (obj: unknown) => /^TH[23]/.test((obj as { _typename?: string })?._typename ?? "");

const targetBySource = new WeakMap<object, { group?: string; path?: string[] }>();
let standaloneTarget: { group?: string; path?: string[] } = {};
let latestBin: BinInfo | null = null;
let activeSource: RoomSource | null = null;
let initialized = false;

function getStandaloneSocket(): WebSocket | null {
  const { wsUrl, connectionStatus } = useBrokerStore.getState();
  if (!wsUrl || connectionStatus !== STAT.CONNECTED) return null;
  const ws = (brokerManagerGet().getBrokerByUrl(wsUrl, false) as { ws?: WebSocket })?.ws;
  return ws?.readyState === WebSocket.OPEN ? ws : null;
}

function sendPatch(binInfo: BinInfo | null) {
  const coord = binInfo?.coords?.[0];
  if (typeof coord?.bin !== "number") return;

  const target = activeSource ? targetBySource.get(activeSource) : standaloneTarget;
  const { group, path } = target ?? {};
  if (!path?.length || !group) return;

  const payload = {
    level: 0,
    path,
    point: [],
    args: {
      name: coord.name,
      bin: coord.bin,
      cont: binInfo?.content,
      binx: coord.x?.max,
      biny: coord.y?.max,
      binz: coord.z?.max,
      grx: 0,
      gry: 0,
      grz: 0,
    },
  };

  if (activeSource?.invoke) {
    void activeSource.invoke(`${group}/map`, { method: "PATCH", ...payload }).catch(() => {});
    return;
  }

  const ws = getStandaloneSocket();
  if (!ws) return;

  ws.send(
    JSON.stringify({
      requestId: crypto.randomUUID(),
      method: "PATCH",
      path: `${group}/map`,
      payload,
    }),
  );
}

function initListeners() {
  if (initialized) return;
  initialized = true;

  binInfoSubjectGet()
    .getObservable()
    .subscribe((info: BinInfo | null) => {
      if (info?.instanceId != null) latestBin = info;
    });

  canvasSubjectGet()
    .getObservable()
    .subscribe((e) => {
      if (!e) return;
      if (e.obj && !is3D(e.obj)) {
        usePadsStore.getState().insert([
          {
            padId: e.id ? e.id.replace("-cinema", "") : "pad1",
            tab: { label: e.obj.fName, value: e.obj },
            replace: true,
          },
        ]);
        return;
      }
      sendPatch(latestBin);
    });
}

initListeners();

export function syncPadsFromMessage(raw: unknown, source?: RoomSource): void {
  if (source !== undefined) activeSource = source;
  initListeners();

  const obj = (
    typeof raw === "string" && raw.startsWith("{") ? jsrootParse(raw) : raw
  ) as WsPayload | null;
  const payload = obj?.payload;
  if (!payload) return;

  const target = source ? (targetBySource.get(source) ?? {}) : standaloneTarget;

  if (payload.group) target.group = payload.group;
  if (Array.isArray(payload.combinations?.active)) {
    target.path = payload.combinations.active.slice(0, 3);
  }

  if (source) targetBySource.set(source, target);
  else standaloneTarget = target;

  if (payload.pads && typeof payload.pads === "object" && !Array.isArray(payload.pads)) {
    const list =
      (payload.session && payload.pads[payload.session]) ||
      (payload.group && payload.pads[payload.group]) ||
      Object.values(payload.pads).find(Array.isArray) ||
      [];
    const nextPads: Record<string, PadTab[]> = {};
    for (const p of list) {
      const val =
        p.value && typeof p.value === "object" ? jsrootParse(JSON.stringify(p.value)) : p.value;
      if (!is3D(val) && !val?._typename?.includes("NLogString")) {
        const padId = p.pad || "pad1";
        (nextPads[padId] ??= []).push({ label: p.label || val?.fName || padId, value: val });
      }
    }
    usePadsStore.setState({ pads: Object.keys(nextPads).length > 0 ? nextPads : { pad1: [] } });
  }

  if (!Array.isArray(payload.pad)) return;

  const canvasPads = [];
  for (const p of payload.pad) {
    const val =
      p.value && typeof p.value === "object" ? jsrootParse(JSON.stringify(p.value)) : p.value;
    if (!is3D(val) && !val?._typename?.includes("NLogString")) {
      canvasPads.push({
        padId: p.pad,
        tab: { label: p.label || val?.fName || p.pad, value: val },
        replace: p.replace,
      });
    }
  }

  if (canvasPads.length > 0) usePadsStore.getState().insert(canvasPads);
}
