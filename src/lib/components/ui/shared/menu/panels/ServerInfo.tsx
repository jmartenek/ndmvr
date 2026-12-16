import { Container, Text } from "@react-three/uikit";
import { useEffect, useMemo, useState } from "react";
import { Separator } from "@react-three/uikit-default";
import { useBrokerStore } from "../../../../../stores/broker/store";
import { STAT } from "../../../../../stores/broker/constants";

export type HeartBeatModel = {
  clients?: number;
  intervalMs?: number;

  system?: {
    cpu_count?: number;
    cpu_sys?: number;
    cpu_user?: number;
    cpu_total?: number;
    mem_max_kb?: number;
    mem_rss_kb?: number;
    mem_vsize_kb?: number;
  };

  file?: {
    counters?: {
      totalRead?: number;
      totalWritten?: number;
    };
    speed?: {
      total_read_bps?: number;
      total_write_bps?: number;
    };
  };

  net?: {
    counters?: {
      total_rx?: number;
      total_tx?: number;
    };
    speed?: {
      total_rx_bps?: number;
      total_tx_bps?: number;
    };
  };

  serverStartedAt?: number;

  users?: Array<{
    wsId?: number | string;
    username?: string;
    client?: string;
    clientVersion?: string;
  }>;
};

function calculateCpuPercentages(
  current: HeartBeatModel | null | undefined,
  previous: HeartBeatModel | null | undefined,
) {
  const currentSys = current?.system;
  const prevSys = previous?.system;

  const dtSeconds = (current?.intervalMs ?? 0) / 1000;
  const cores = currentSys?.cpu_count ?? 0;
  const cpuAvailableTime = dtSeconds * cores;

  const getPercentage = (currVal?: number, prevVal?: number): string => {
    if (currVal == null || prevVal == null || cpuAvailableTime <= 0) {
      return "###";
    }
    const cpuWorkDone = Math.max(0, currVal - prevVal);
    const pct = (cpuWorkDone / cpuAvailableTime) * 100;
    return `${pct.toFixed(1)}%`;
  };

  const total = getPercentage(currentSys?.cpu_total, prevSys?.cpu_total);
  const user = getPercentage(currentSys?.cpu_user, prevSys?.cpu_user);
  const sys = getPercentage(currentSys?.cpu_sys, prevSys?.cpu_sys);

  const deltaCpu = Math.max(0, (currentSys?.cpu_total ?? 0) - (prevSys?.cpu_total ?? 0));
  const coresUsed = dtSeconds > 0 ? (deltaCpu / dtSeconds).toFixed(1) : "###";

  return {
    total,
    user,
    sys,
    coresUsed: `${coresUsed} / ${cores}`,
  };
}

export default function ServerInfo() {
  const [prevHeartBeat, setPrevHeartBeat] = useState<HeartBeatModel | null>();
  const [heartBeat, setHeartBeat] = useState<HeartBeatModel | null>(null);
  const [serverVersion, setServerVersion] = useState<string>("N/A");
  const connectionStatus = useBrokerStore((s) => s.connectionStatus);
  const wsUrl = useBrokerStore((s) => s.wsUrl);
  const observe = useBrokerStore((s) => s.observe);

  const cpu = calculateCpuPercentages(heartBeat, prevHeartBeat);

  useEffect(() => {
    if (connectionStatus !== STAT.CONNECTED || !wsUrl) return;

    let baseUrl = "";
    try {
      const parsed = new URL(wsUrl);
      const protocol = parsed.protocol === "wss:" ? "https:" : "http:";
      baseUrl = `${protocol}//${parsed.host}`;
    } catch (err) {
      console.error("Invalid wsUrl:", err);
      return;
    }

    fetch(`${baseUrl}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "ndmvr", version: "1.0.0" },
        },
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const version = data?.result?.serverInfo?.version;
        if (version) {
          setServerVersion(`ndmspc v${version}`);
        }
      })
      .catch((err) => console.error("Failed to fetch server version:", err));
  }, [connectionStatus, wsUrl]);

  useEffect(() => {
    const unsubscribe = observe((v: unknown) => {
      if (typeof v !== "string" || !v.startsWith("{")) return;

      try {
        const data = JSON.parse(v);

        if (data?.event === "heartbeat" && data?.payload) {
          const model = data.payload as HeartBeatModel;
          setHeartBeat((prevServerInfo) => {
            setPrevHeartBeat(prevServerInfo);
            return model;
          });
        }
      } catch (error) {
        console.error("Failed to parse HeartBeatModel JSON:", error);
      }
    });

    return unsubscribe;
  }, [observe]);

  const serverStartedAt = heartBeat?.serverStartedAt;

  const formattedStartTime = useMemo(() => {
    if (!serverStartedAt) return "N/A";
    return new Date(serverStartedAt).toLocaleString();
  }, [serverStartedAt]);

  return (
    <Container classList={["serverInfoContainer"]} flexDirection="column" gap={5}>
      <Container flexDirection={"column"}>
        {connectionStatus === STAT.CONNECTED && (
          <Text color="lightgreen" marginBottom={5} fontSize={12} fontWeight="bold">
            Connected
          </Text>
        )}
        {connectionStatus !== STAT.CONNECTED && (
          <Text fontSize={12} marginBottom={5} color="red" fontWeight="bold">
            Disconnected
          </Text>
        )}
        <Text>since {formattedStartTime}</Text>
      </Container>
      <Separator orientation="horizontal" backgroundColor="#475569" />
      <Container flexDirection="column" gap={2}>
        <Text color="#94a3b8" fontSize={12}>
          Version
        </Text>
        <Text>{serverVersion}</Text>
      </Container>
      <Separator orientation="horizontal" backgroundColor="#475569" />

      <Container flexDirection={"column"}>
        <Text color="#94a3b8" fontSize={12}>
          Connected Users
        </Text>
        <Text>{heartBeat?.clients ?? 0}</Text>
      </Container>
      <Separator orientation="horizontal" backgroundColor="#475569" />
      <Container
        flexDirection="column"
        flexGrow={1}
        overflow="scroll"
        gap={2}
        height={100}
        padding={8}
        scrollbarColor="#475569"
      >
        {heartBeat?.users?.map((user) => (
          <Container key={user.wsId ?? user.username} padding={12} width="100%">
            <Text>{user.username}</Text>
          </Container>
        ))}
      </Container>
      <Separator orientation="horizontal" backgroundColor="#475569" />

      <Text color="#94a3b8" fontSize={12}>
        System Stats
      </Text>
      <Container flexDirection={"row"} backgroundColor={"#0f172a"} borderRadius={16} padding={4}>
        <Container flexDirection={"column"}>
          <Container flexDirection="column" gap={3} padding={6}>
            <Text fontWeight={"bold"}>CPU</Text>
            <Text>
              Cores {heartBeat?.system?.cpu_count ?? 0} ({cpu.coresUsed} used)
            </Text>
            <Text>Total {cpu.total}</Text>
            <Text>User {cpu.user}</Text>
            <Text>Sys {cpu.sys}</Text>
            <Text>Delta {(heartBeat?.intervalMs ?? 0) / 1000}s</Text>
          </Container>

          <Container flexDirection="column" gap={3} padding={6}>
            <Text fontWeight={"bold"}>Memory</Text>

            <Text>
              RSS {((heartBeat?.system?.mem_rss_kb ?? 0) / 1000).toFixed(1)} MB (max{" "}
              {((heartBeat?.system?.mem_max_kb ?? 0) / 1_000_000).toFixed(2)} GB)
            </Text>
            <Text>VSize {((heartBeat?.system?.mem_vsize_kb ?? 0) / 1_000_000).toFixed(2)} GB</Text>
          </Container>
        </Container>

        <Container flexDirection={"column"}>
          <Container flexDirection="column" gap={3} padding={6}>
            <Text fontWeight={"bold"}>Files</Text>
            <Text>
              Sum: R {heartBeat?.file?.counters?.totalRead ?? 0} B W{" "}
              {heartBeat?.file?.counters?.totalWritten ?? 0} B
            </Text>
            <Text>
              Speed: R {heartBeat?.file?.speed?.total_read_bps ?? 0} B/s W{" "}
              {heartBeat?.file?.speed?.total_write_bps ?? 0} B/s
            </Text>
          </Container>

          <Container flexDirection="column" gap={3} padding={6}>
            <Text fontWeight={"bold"}>Network</Text>
            <Text>Sum:</Text>
            <Text>RX {((heartBeat?.net?.counters?.total_rx ?? 0) / 1024).toFixed(1)} KB</Text>
            <Text>TX {((heartBeat?.net?.counters?.total_tx ?? 0) / 1_048_576).toFixed(1)} MB</Text>
            <Text>Speed:</Text>
            <Text>RX {heartBeat?.net?.speed?.total_rx_bps ?? 0} B/s</Text>
            <Text>TX {heartBeat?.net?.speed?.total_tx_bps ?? 0} B/s</Text>
          </Container>
        </Container>
      </Container>
    </Container>
  );
}

ServerInfo.menuName = "serverinfo";
ServerInfo.menuLabel = "Server Info";
