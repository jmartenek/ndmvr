import { useEffect, useState } from "react";
import { Container, Text } from "@react-three/uikit";
import { Button } from "@react-three/uikit-default";
import { Check, ChevronDown, ChevronUp, RotateCcw } from "@react-three/uikit-lucide";
import { brokerManagerGet, configSubjectGet } from "@ndmspc/ndmvr-core";
import { useBrokerStore } from "../../../../stores/broker/store";
import { STAT } from "../../../../stores/broker/constants";
import { usePadsStore } from "../../../../stores/pads/store";
import Dropdown from "../common/Dropdown";
import Input from "../common/Input";

type StepId = "open" | "reshape" | "map" | "spectra";

const NEXT_STEP: Record<StepId, StepId | null> = {
  open: "reshape",
  reshape: "map",
  map: "spectra",
  spectra: null,
};

const PAD_LABELS = ["Pad1", "Pad2", "Pad3", "Pad4"];
const MINMAX_OPTIONS = ["v", "e", "ve"];
const DEFAULT_AXES = ["mean", "sigma", "entries"];
const DEFAULT_PARAMS = ["meanFit", "sigmaFit"];

function toPadId(label: string): string {
  return label.trim().toLowerCase();
}

function toPadLabel(id: string): string {
  const clean = id.trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "Pad1";
}

function getOpenSocket(): WebSocket | null {
  const { wsUrl, connectionStatus } = useBrokerStore.getState();
  if (!wsUrl || connectionStatus !== STAT.CONNECTED) return null;
  const ws = (brokerManagerGet().getBrokerByUrl(wsUrl, false) as { ws?: WebSocket })?.ws;
  return ws?.readyState === WebSocket.OPEN ? ws : null;
}

interface MultiSelectProps {
  placeholder: string;
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  width?: number;
}

function MultiSelectField({
  placeholder,
  options,
  selected,
  onToggle,
  isOpen,
  onToggleOpen,
  width = 360,
}: MultiSelectProps) {
  return (
    <Container
      width={width}
      flexShrink={0}
      flexDirection="column"
      gap={6}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <Container classList={["dropdown"]} width="100%" onClick={onToggleOpen}>
        <Container classList={["dropdownText"]}>
          <Text>{selected.length > 0 ? selected.join(", ") : placeholder}</Text>
        </Container>
        {isOpen ? <ChevronUp color="#475569" /> : <ChevronDown color="#475569" />}
      </Container>

      {isOpen && (
        <Container
          width="100%"
          flexShrink={0}
          flexDirection="column"
          gap={4}
          padding={6}
          borderRadius={10}
          borderWidth={1}
          borderColor="#334155"
          backgroundColor="#0f172a"
        >
          {options.map((opt) => {
            const active = selected.includes(opt);
            return (
              <Container
                key={opt}
                width="100%"
                flexShrink={0}
                flexDirection="row"
                alignItems="center"
                justifyContent="space-between"
                paddingX={10}
                paddingY={8}
                borderRadius={8}
                backgroundColor={active ? "#1e293b" : "#162032"}
                hover={{ backgroundColor: "#059669" }}
                cursor="pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(opt);
                }}
              >
                <Text fontSize={13} color="#f8fafc">
                  {opt}
                </Text>
                {active && <Check width={14} height={14} color="#34d399" />}
              </Container>
            );
          })}
        </Container>
      )}
    </Container>
  );
}

export default function Explorer() {
  const connectionStatus = useBrokerStore((s) => s.connectionStatus);
  const observe = useBrokerStore((s) => s.observe);

  // Room context
  const [group, setGroup] = useState<string>("ndmspc/ngnt");
  const [joined, setJoined] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [availableAxes, setAvailableAxes] = useState<string[]>(DEFAULT_AXES);
  const [availableParams, setAvailableParams] = useState<string[]>(DEFAULT_PARAMS);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Single open accordion
  const [openStep, setOpenStep] = useState<StepId | null>("open");
  const [openMulti, setOpenMulti] = useState<"levels" | "params" | null>(null);

  // 1. Open file
  const [filePath, setFilePath] = useState("NSingleBinning01Gaus.root");

  // 2. Reshape
  const [selectedLevels, setSelectedLevels] = useState<string[]>(["mean", "sigma", "entries"]);

  // 3. Map
  const [mapPadLabel, setMapPadLabel] = useState("Pad1");
  const [contentPadLabel, setContentPadLabel] = useState("Pad2");

  // 4. Spectra
  const [margin, setMargin] = useState("1");
  const [minmaxMode, setMinmaxMode] = useState("v");
  const [selectedParams, setSelectedParams] = useState<string[]>(["meanFit"]);
  const [firstPadLabel, setFirstPadLabel] = useState("Pad3");

  const sendRaw = (
    method: "POST" | "PATCH" | "DELETE",
    path: string,
    payload: Record<string, unknown> = {},
  ) => {
    const ws = getOpenSocket();
    if (!ws) {
      setStatusMsg("Pripoj sa najprv na WebSocket");
      return false;
    }
    ws.send(
      JSON.stringify({
        requestId: crypto.randomUUID(),
        method,
        path,
        payload,
      }),
    );
    setStatusMsg(`${method} ${path}`);
    return true;
  };

  const joinGroup = (targetGroup = group) => {
    if (sendRaw("PATCH", "ndmspc/group", { group: targetGroup })) {
      setJoined(true);
    }
  };

  useEffect(() => {
    if (connectionStatus === STAT.CONNECTED && !joined) {
      joinGroup(group);
    } else if (connectionStatus !== STAT.CONNECTED) {
      setJoined(false);
      setIsBusy(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionStatus]);

  useEffect(() => {
    const unsubscribe = observe((raw: unknown) => {
      if (typeof raw !== "string" || !raw.startsWith("{")) return;
      try {
        const msg = JSON.parse(raw);
        const outerPayload = msg?.payload;
        if (!outerPayload || typeof outerPayload !== "object") return;

        if (msg?.event === "heartbeat") {
          setIsBusy(Array.isArray(outerPayload.busy) && outerPayload.busy.length > 0);
          return;
        }

        const payload =
          outerPayload.payload && typeof outerPayload.payload === "object"
            ? outerPayload.payload
            : outerPayload;

        if (typeof payload.group === "string" && payload.group) {
          setGroup(payload.group);
          setJoined(true);
        }

        const axes = payload.workspace?.schema?.axes ?? payload.axes;
        if (Array.isArray(axes) && axes.length > 0) {
          const list = axes.map((a: unknown, i: number) => String(a ?? `axis_${i}`));
          setAvailableAxes(list);
        }

        const params = payload.workspace?.schema?.parameters ?? payload.parameters;
        if (Array.isArray(params) && params.length > 0) {
          const list = params.map(String);
          setAvailableParams(list);
        }

        const steps = payload.workspace?.steps ?? payload.steps;
        if (steps && typeof steps === "object") {
          if (typeof steps.open?.file === "string") setFilePath(steps.open.file);

          const serverMapPad = steps.map?.mapPad ?? steps.map?.mappingPad ?? steps.map?.pad;
          if (typeof serverMapPad === "string") setMapPadLabel(toPadLabel(serverMapPad));

          if (typeof steps.map?.contentPad === "string") {
            setContentPadLabel(toPadLabel(steps.map.contentPad));
          }

          const serverFirstPad =
            steps.spectra?.pad ?? steps.spectra?.firstPad ?? steps.spectra?.startPad;
          if (typeof serverFirstPad === "string") {
            setFirstPadLabel(toPadLabel(serverFirstPad));
          }
        }
      } catch {
        // Ignore non-JSON frames
      }
    });
    return unsubscribe;
  }, [observe]);

  const sendAction = (
    step: StepId,
    method: "POST" | "DELETE",
    payload: Record<string, unknown>,
  ) => {
    const activeGroup = group.trim() || "ndmspc/ngnt";
    if (!joined) {
      sendRaw("PATCH", "ndmspc/group", { group: activeGroup });
      setJoined(true);
    }
    return sendRaw(method, `${activeGroup}/${step}`, payload);
  };

  const clearSession = () => {
    const activeGroup = group.trim() || "ndmspc/ngnt";
    sendRaw("DELETE", `${activeGroup}/open`, {});
    sendRaw("DELETE", activeGroup, {});

    configSubjectGet().next({ config: { environment: { histogramPads: [] } } });
    usePadsStore.setState({ pads: {} });

    setSelectedLevels(["mean", "sigma", "entries"]);
    setMapPadLabel("Pad1");
    setContentPadLabel("Pad2");
    setFirstPadLabel("Pad3");
    setMargin("1");
    setMinmaxMode("v");
    setSelectedParams(["meanFit"]);
    setOpenMulti(null);
    setOpenStep("open");
    setStatusMsg("Session & scene cleared");
  };

  const toggleStep = (step: StepId) => {
    setOpenMulti(null);
    setOpenStep((prev) => (prev === step ? null : step));
  };

  const toggleLevel = (axis: string) => {
    setSelectedLevels((prev) => {
      if (prev.includes(axis)) {
        // Keep at least one axis in Level 1
        return prev.length > 1 ? prev.filter((item) => item !== axis) : prev;
      }
      return [...prev, axis];
    });
  };

  const toggleParam = (param: string) => {
    setSelectedParams((prev) =>
      prev.includes(param) ? prev.filter((item) => item !== param) : [...prev, param],
    );
  };

  const runOpen = () => {
    sendAction("open", "POST", { file: filePath.trim() });
    setOpenMulti(null);
    setOpenStep(NEXT_STEP.open);
  };

  const runReshape = () => {
    const primaryIndices = selectedLevels
      .map((name) => availableAxes.indexOf(name))
      .filter((idx) => idx >= 0);

    const safePrimary = primaryIndices.length > 0 ? primaryIndices : [0, 1, 2];

    // NGnTree requires all axes to be assigned across levels;
    // unselected axes automatically go into the nested second level.
    const remainingIndices = availableAxes
      .map((_, idx) => idx)
      .filter((idx) => !safePrimary.includes(idx));

    const levels = remainingIndices.length > 0 ? [safePrimary, remainingIndices] : [safePrimary];

    sendAction("reshape", "POST", {
      binning: "default",
      levels,
    });
    setOpenMulti(null);
    setOpenStep(NEXT_STEP.reshape);
  };

  const runMap = () => {
    const mPad = toPadId(mapPadLabel);
    const cPad = toPadId(contentPadLabel);

    sendAction("map", "POST", {
      averageDeeperLevels: true,
      pad: mPad,
      mapPad: mPad,
      mappingPad: mPad,
      contentPad: cPad,
    });
    setOpenMulti(null);
    setOpenStep(NEXT_STEP.map);
  };

  const runSpectra = () => {
    const targetPad = toPadId(firstPadLabel);
    const parsedMargin = Number(margin);
    const safeMargin = Number.isFinite(parsedMargin) ? parsedMargin : 1;

    sendAction("spectra", "POST", {
      margin: safeMargin,
      edgeMargin: safeMargin,
      minmaxMode,
      parameters: selectedParams,
      pad: targetPad,
      firstPad: targetPad,
      startPad: targetPad,
    });
    setOpenMulti(null);
    setOpenStep(NEXT_STEP.spectra);
  };

  const renderAccordionHeader = (step: StepId, label: string) => {
    const isExpanded = openStep === step;
    return (
      <Container
        width="100%"
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
        paddingX={14}
        paddingY={10}
        borderRadius={10}
        borderWidth={1}
        borderColor={isExpanded ? "#475569" : "#334155"}
        backgroundColor={isExpanded ? "#1e293b" : "#162032"}
        hover={{ backgroundColor: "#1e293b" }}
        cursor="pointer"
        onClick={() => toggleStep(step)}
      >
        <Text fontSize={14} fontWeight="medium" color="#f8fafc">
          {label}
        </Text>
        {isExpanded ? (
          <ChevronUp width={16} height={16} color="#94a3b8" />
        ) : (
          <ChevronDown width={16} height={16} color="#94a3b8" />
        )}
      </Container>
    );
  };

  return (
    <Container flexDirection="column" gap={12} width={360}>
      {/* Header matching prototype + Clear session */}
      <Container
        width="100%"
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
      >
        <Text fontSize={18} fontWeight="bold" color="#f8fafc">
          Explorer
        </Text>

        <Container flexDirection="row" alignItems="center" gap={6}>
          <Container
            paddingX={8}
            paddingY={4}
            borderRadius={6}
            backgroundColor={joined ? "#064e3b" : "#1e293b"}
            cursor="pointer"
            onClick={() => joinGroup(group)}
          >
            <Text
              fontSize={11}
              color={connectionStatus === STAT.CONNECTED ? "#34d399" : "#f87171"}
            >
              {connectionStatus === STAT.CONNECTED ? group : "offline"}
            </Text>
          </Container>

          <Container
            flexDirection="row"
            alignItems="center"
            gap={4}
            paddingX={8}
            paddingY={4}
            borderRadius={6}
            backgroundColor="#7f1d1d"
            hover={{ backgroundColor: "#991b1b" }}
            cursor="pointer"
            onClick={clearSession}
          >
            <RotateCcw width={12} height={12} color="#fecaca" />
            <Text fontSize={11} color="#fecaca">
              Clear
            </Text>
          </Container>
        </Container>
      </Container>

      {/* 1. Open file */}
      <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
        {renderAccordionHeader("open", "Open file")}

        {openStep === "open" && (
          <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
            <Container
              width="100%"
              flexShrink={0}
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              gap={8}
              padding={14}
              borderRadius={10}
              borderWidth={1}
              borderColor="#334155"
              backgroundColor="#0f172a"
            >
              <Text fontSize={13} fontWeight="bold" color="#e2e8f0">
                ROOT file (.root)
              </Text>
              <Input
                classList={["input"]}
                width="100%"
                value={filePath}
                onValueChange={setFilePath}
                placeholder="NSingleBinning01Gaus.root"
              />
            </Container>

            <Button
              classList={["buttonPrimary"]}
              width="100%"
              hover={{ backgroundColor: "#059669" }}
              onClick={runOpen}
            >
              <Text>Open file</Text>
            </Button>
          </Container>
        )}
      </Container>

      {/* 2. Reshape */}
      <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
        {renderAccordionHeader("reshape", "Reshape")}

        {openStep === "reshape" && (
          <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
            <Text fontSize={12} color="#94a3b8">
              Select the level and labels for your scene.
            </Text>

            <Text fontSize={13} color="#e2e8f0">
              Select level
            </Text>

            <MultiSelectField
              placeholder="Labels"
              options={availableAxes}
              selected={selectedLevels}
              onToggle={toggleLevel}
              isOpen={openMulti === "levels"}
              onToggleOpen={() => setOpenMulti((prev) => (prev === "levels" ? null : "levels"))}
              width={360}
            />

            <Button
              classList={["buttonPrimary"]}
              width="100%"
              hover={{ backgroundColor: "#059669" }}
              onClick={runReshape}
            >
              <Text>Save & Run</Text>
            </Button>
          </Container>
        )}
      </Container>

      {/* 3. Map */}
      <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
        {renderAccordionHeader("map", "Map")}

        {openStep === "map" && (
          <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
            <Text fontSize={12} color="#94a3b8">
              Assign the map and its content to the four available pads.
            </Text>

            <Text fontSize={13} color="#e2e8f0">
              Map pad
            </Text>
            <Dropdown
              key={`map-${mapPadLabel}`}
              placeholder="Select map pad"
              options={PAD_LABELS}
              defaultValue={mapPadLabel}
              onSelect={setMapPadLabel}
              width={360}
            />

            <Text fontSize={13} color="#e2e8f0">
              Content pad
            </Text>
            <Dropdown
              key={`content-${contentPadLabel}`}
              placeholder="Select content pad"
              options={PAD_LABELS}
              defaultValue={contentPadLabel}
              onSelect={setContentPadLabel}
              width={360}
            />

            <Button
              classList={["buttonPrimary"]}
              width="100%"
              hover={{ backgroundColor: "#059669" }}
              onClick={runMap}
            >
              <Text>Save & Run</Text>
            </Button>
          </Container>
        )}
      </Container>

      {/* 4. Spectra */}
      <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
        {renderAccordionHeader("spectra", "Spectra")}

        {openStep === "spectra" && (
          <Container width="100%" flexShrink={0} flexDirection="column" gap={10}>
            <Text fontSize={13} color="#e2e8f0">
              Margin
            </Text>
            <Input
              classList={["input"]}
              width="100%"
              value={margin}
              onValueChange={setMargin}
              placeholder="1"
            />

            <Text fontSize={13} color="#e2e8f0">
              Minmax mode
            </Text>
            <Dropdown
              key={`minmax-${minmaxMode}`}
              placeholder="Select minmax mode"
              options={MINMAX_OPTIONS}
              defaultValue={minmaxMode}
              onSelect={setMinmaxMode}
              width={360}
            />

            <Text fontSize={13} color="#e2e8f0">
              Select params
            </Text>
            <MultiSelectField
              placeholder="Select params"
              options={availableParams}
              selected={selectedParams}
              onToggle={toggleParam}
              isOpen={openMulti === "params"}
              onToggleOpen={() => setOpenMulti((prev) => (prev === "params" ? null : "params"))}
              width={360}
            />

            <Text fontSize={13} color="#e2e8f0">
              First pad
            </Text>
            <Dropdown
              key={`first-${firstPadLabel}`}
              placeholder="Select first pad"
              options={PAD_LABELS}
              defaultValue={firstPadLabel}
              onSelect={setFirstPadLabel}
              width={360}
            />

            <Button
              classList={["buttonPrimary"]}
              width="100%"
              hover={{ backgroundColor: "#059669" }}
              onClick={runSpectra}
            >
              <Text>Save & Run</Text>
            </Button>
          </Container>
        )}
      </Container>

      {(isBusy || statusMsg) && (
        <Text fontSize={11} color={isBusy ? "#fbbf24" : "#38bdf8"} flexShrink={0}>
          {isBusy ? "Running on server..." : statusMsg}
        </Text>
      )}
    </Container>
  );
}

Explorer.menuName = "explorer";
Explorer.menuLabel = "Explorer";
