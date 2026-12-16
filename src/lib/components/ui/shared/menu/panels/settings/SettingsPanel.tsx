import { useEffect, useMemo, useRef, useState } from "react";
import { Text, Container } from "@react-three/uikit";
import { ArrowLeft, ArrowRight, X } from "@react-three/uikit-lucide";
import Input from "../../../common/Input.tsx";
import openapiSchema from "../../../../../../config/ndmvrConfigOpenApi.json";
import { configSubjectGet } from "@ndmspc/ndmvr-core";
import { usePadsStore } from "../../../../../../stores/pads/store";
import { useWorkspaceLayoutStore } from "../../../../../../stores/menu/workspaceStore";

import {
  buildEnvironmentFromSettings,
  buildSettingsImport,
  createValidator,
  flattenSchema,
  readSettings,
  readGridSettings,
} from "./settings-helpers";

const envSchema = openapiSchema.components.schemas.Config.properties.environment;
const flatSchema = flattenSchema(envSchema);
const scalarSchema = Object.fromEntries(
  Object.entries(flatSchema).filter(([path]) => !path.startsWith("histogramPads.")),
);
const gridSchema = Object.fromEntries(
  Object.entries(flatSchema).filter(([path]) => path.startsWith("histogramPads.")),
);
const validate = createValidator(openapiSchema);

const ITEMS_PER_PAGE = 3;
const VALIDATION_DELAY_MS = 650;

type SettingsView = "main" | "validating" | "error";

export default function SettingsPanel() {
  const [settings, setSettings] = useState(() =>
    readSettings(scalarSchema, configSubjectGet().getValue()?.config?.environment),
  );
  const [gridDraft, setGridDraft] = useState(() =>
    readGridSettings(gridSchema, configSubjectGet().getHistogramGridConfig()),
  );
  const gridDraftRef = useRef(gridDraft);

  const [view, setView] = useState<SettingsView>("main");
  const [page, setPage] = useState(0);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const validationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allEntries = useMemo(
    () => [...Object.entries(scalarSchema), ...Object.entries(gridSchema)],
    [],
  );
  const totalPages = Math.max(1, Math.ceil(allEntries.length / ITEMS_PER_PAGE));

  useEffect(() => {
    const sub = configSubjectGet()
      .getObservable()
      .subscribe(() => {
        const subject = configSubjectGet();
        const accepted = readSettings(scalarSchema, subject.getValue()?.config?.environment);
        const grid = subject.getHistogramGridConfig();
        setSettings(accepted);
        if (grid) {
          const acceptedGrid = readGridSettings(gridSchema, grid);
          gridDraftRef.current = acceptedGrid;
          setGridDraft(acceptedGrid);
        }
      });
    return () => {
      sub.unsubscribe();
      if (validationTimerRef.current !== null) {
        clearTimeout(validationTimerRef.current);
      }
    };
  }, []);

  const handleFieldChange = (path: string, value: string) => {
    setStatusMessage(null);
    if (path.startsWith("histogramPads.")) {
      const nextGrid = { ...gridDraftRef.current, [path]: value };
      gridDraftRef.current = nextGrid;
      setGridDraft(nextGrid);
      try {
        const environment = buildEnvironmentFromSettings(
          flatSchema,
          nextGrid,
          configSubjectGet().getValue()?.config?.environment,
          validate,
        );
        configSubjectGet().next({ config: { environment } });
        setErrorDetail(null);
      } catch (err) {
        setErrorDetail(err instanceof Error ? err.message : "Invalid grid setting");
      }
    } else {
      setSettings((prev) => ({ ...prev, [path]: value }));
      try {
        const environment = buildEnvironmentFromSettings(
          flatSchema,
          { [path]: value },
          configSubjectGet().getValue()?.config?.environment,
          validate,
        );
        configSubjectGet().next({ config: { environment } });
        setErrorDetail(null);
      } catch (err) {
        setErrorDetail(err instanceof Error ? err.message : "Invalid setting");
      }
    }
  };

  const handleSaveWorkspace = () => {
    const subject = configSubjectGet();
    const snapshot = {
      config: subject.getValue()?.config ?? {},
      pads: usePadsStore.getState().pads,
      windows: useWorkspaceLayoutStore.getState().windows,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "workspace.json";
    a.click();
    URL.revokeObjectURL(url);
    setErrorDetail(null);
    setStatusMessage("Saved workspace.json");
  };

  const processSelectedFile = (file: File) => {
    setSelectedFileName(file.name);
    setErrorDetail(null);
    setStatusMessage(null);
    setView("validating");

    if (validationTimerRef.current !== null) {
      clearTimeout(validationTimerRef.current);
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      validationTimerRef.current = setTimeout(() => {
        validationTimerRef.current = null;
        try {
          if (!file.name.toLowerCase().endsWith(".json")) {
            throw new Error("Expected a .json scene configuration file.");
          }
          if (typeof result !== "string") {
            throw new Error("File content is not readable text.");
          }
          const json = JSON.parse(result);
          if (!json || typeof json !== "object" || !json.config || typeof json.config !== "object") {
            throw new Error("Import a Core configuration object containing config.");
          }

          const env = json.config.environment;
          const subject = configSubjectGet();

          if (env && typeof env === "object" && Array.isArray(env.histogramPads)) {
            subject.next({ config: { environment: { ...env, histogramPads: [] } } });
            usePadsStore.setState({ pads: {} });

            requestAnimationFrame(() => {
              subject.next({ config: { environment: env } });
              if (json.pads && typeof json.pads === "object") {
                usePadsStore.setState({ pads: json.pads });
              }
            });
          } else {
            const imported = buildSettingsImport(
              flatSchema,
              json,
              subject.getValue()?.config?.environment,
              gridDraftRef.current,
              validate,
            );
            if (Object.keys(imported.environment).length > 0) {
              subject.next({ config: { environment: imported.environment } });
            }
          }

          if (Array.isArray(json.windows) && json.windows.length > 0) {
            useWorkspaceLayoutStore.getState().setWindows(
              json.windows.map((w: Record<string, unknown>) => ({
                id: typeof w.id === "string" && w.id ? w.id : crypto.randomUUID(),
                menuName: typeof w.menuName === "string" ? w.menuName : undefined,
                left: typeof w.left === "number" ? w.left : undefined,
                top: typeof w.top === "number" ? w.top : undefined,
                scale: typeof w.scale === "number" ? w.scale : undefined,
              })),
            );
          }

          setView("main");
          setErrorDetail(null);
          setStatusMessage(`Imported ${file.name}`);
        } catch (err) {
          setErrorDetail(err instanceof Error ? err.message : "Invalid JSON scene file");
          setView("error");
        }
      }, VALIDATION_DELAY_MS);
    };
    reader.onerror = () => {
      setErrorDetail("Could not read the selected file.");
      setView("error");
    };
    reader.readAsText(file);
  };

  const startFileImport = async () => {
    const pickerWindow = window as Window & {
      showOpenFilePicker?: (options?: {
        id?: string;
        startIn?: "desktop" | "documents" | "downloads" | "music" | "pictures" | "videos";
        multiple?: boolean;
      }) => Promise<Array<{ getFile: () => Promise<File> }>>;
    };

    if (typeof pickerWindow.showOpenFilePicker === "function") {
      try {
        const [handle] = await pickerWindow.showOpenFilePicker({
          id: "ndmvr-project",
          startIn: "documents",
          multiple: false,
        });
        if (!handle) return;
        const file = await handle.getFile();
        processSelectedFile(file);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    const input = document.createElement("input");
    input.type = "file";
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) processSelectedFile(file);
    };
    input.click();
  };

  // --- SCREEN 2: Validating file ---
  if (view === "validating") {
    return (
      <Container flexDirection="column" gap={14} width={360}>
        <Text fontSize={18} fontWeight="bold" color="#f8fafc">
          Settings
        </Text>

        <Text fontSize={12} color="#94a3b8">
          Checking the imported file before opening the workspace.
        </Text>

        <Container
          width="100%"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          gap={6}
          paddingY={26}
          paddingX={16}
          borderRadius={10}
          borderWidth={1}
          borderColor="#334155"
          backgroundColor="#0f172a"
        >
          <Text fontSize={14} fontWeight="bold" color="#f8fafc">
            {selectedFileName || "Scene.json"}
          </Text>
          <Text fontSize={12} color="#94a3b8">
            File selected for import
          </Text>
        </Container>

        <Container flexDirection="column" gap={8} width="100%">
          <Container
            flexDirection="row"
            justifyContent="space-between"
            alignItems="center"
            paddingBottom={6}
            borderBottomWidth={1}
            borderColor="#334155"
          >
            <Text fontSize={12} color="#94a3b8">
              File
            </Text>
            <Text fontSize={12} fontWeight="bold" color="#f8fafc">
              {selectedFileName || "Scene.json"}
            </Text>
          </Container>

          <Container flexDirection="row" justifyContent="space-between" alignItems="center">
            <Text fontSize={12} color="#94a3b8">
              Validation
            </Text>
            <Text fontSize={12} fontWeight="bold" color="#fbbf24">
              Checking JSON structure...
            </Text>
          </Container>
        </Container>

        <Container flexDirection="row" alignItems="center" gap={10} marginTop={4}>
          <Container
            height={34}
            paddingX={16}
            borderRadius={8}
            backgroundColor="#334155"
            alignItems="center"
            justifyContent="center"
          >
            <Text fontSize={13} color="#94a3b8">
              Import
            </Text>
          </Container>
          <Container
            height={34}
            paddingX={16}
            borderRadius={8}
            backgroundColor="#334155"
            alignItems="center"
            justifyContent="center"
          >
            <Text fontSize={13} color="#94a3b8">
              Save
            </Text>
          </Container>
        </Container>
      </Container>
    );
  }

  // --- SCREEN 3: Invalid file (Error state) ---
  if (view === "error") {
    return (
      <Container flexDirection="column" gap={14} width={360}>
        <Text fontSize={18} fontWeight="bold" color="#f8fafc">
          Settings
        </Text>

        <Container flexDirection="row" alignItems="center" gap={6}>
          <X width={18} height={18} color="#ef4444" />
          <Text fontSize={16} fontWeight="bold" color="#f8fafc">
            Error
          </Text>
        </Container>

        <Container flexDirection="column" gap={6} width="100%">
          <Text fontSize={12} color="#cbd5e1">
            Imported file
          </Text>

          <Container
            width="100%"
            paddingX={12}
            paddingY={10}
            borderRadius={8}
            borderWidth={1.5}
            borderColor="#ef4444"
            backgroundColor="#1e1b24"
          >
            <Text fontSize={13} color="#f8fafc">
              {selectedFileName || "Unknown file"}
            </Text>
          </Container>

          <Text fontSize={12} color="#ef4444">
            Invalid file. The scene could not be imported.
          </Text>
          {errorDetail && (
            <Text fontSize={11} color="#fca5a5">
              {errorDetail}
            </Text>
          )}
        </Container>

        <Container flexDirection="column" gap={4} width="100%">
          <Text fontSize={13} fontWeight="bold" color="#f8fafc">
            Your workspace has not changed.
          </Text>
          <Text fontSize={12} color="#94a3b8">
            Check that the file contains a valid JSON scene, then import it again.
          </Text>
        </Container>

        <Container flexDirection="row" alignItems="center" gap={10} marginTop={4}>
          <Container
            height={34}
            paddingX={16}
            borderRadius={8}
            backgroundColor="#10b981"
            hover={{ backgroundColor: "#059669" }}
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            onClick={startFileImport}
          >
            <Text fontSize={13} fontWeight="medium" color="#ffffff">
              Import new
            </Text>
          </Container>

          <Container
            height={34}
            paddingX={16}
            borderRadius={8}
            backgroundColor="#334155"
            hover={{ backgroundColor: "#475569" }}
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            onClick={() => {
              setView("main");
              setErrorDetail(null);
            }}
          >
            <Text fontSize={13} color="#f8fafc">
              Close
            </Text>
          </Container>
        </Container>
      </Container>
    );
  }

  // --- SCREEN 1: Main Settings ---
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = allEntries.slice(
    safePage * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE + ITEMS_PER_PAGE,
  );

  return (
    <Container flexDirection="column" gap={14} width={360}>
      <Container width="100%" alignItems="center" justifyContent="center">
        <Text fontSize={20} fontWeight="bold" color="#f8fafc">
          Settings
        </Text>
      </Container>

      <Container flexDirection="column" gap={12} width="100%">
        {pageItems.map(([path, schema]) => {
          const isGrid = path.startsWith("histogramPads.");
          const rawValue = isGrid ? gridDraft[path] : settings[path];
          const label = (schema as { title?: string })?.title || path;

          return (
            <Container key={path} flexDirection="column" gap={6} width="100%">
              <Text fontSize={12} color="#cbd5e1">
                {label}
              </Text>
              <Input
                classList={["input"]}
                width="100%"
                fontSize={13}
                value={String(rawValue ?? "")}
                onValueChange={(v) => handleFieldChange(path, v)}
              />
            </Container>
          );
        })}
      </Container>

      {/* Pagination row (Prev / Next ->) */}
      <Container
        width="100%"
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
      >
        {safePage > 0 ? (
          <Container
            flexDirection="row"
            alignItems="center"
            gap={4}
            cursor="pointer"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ArrowLeft width={14} height={14} color="#cbd5e1" />
            <Text fontSize={12} color="#cbd5e1">
              Prev
            </Text>
          </Container>
        ) : (
          <Container />
        )}

        {safePage < totalPages - 1 ? (
          <Container
            flexDirection="row"
            alignItems="center"
            gap={4}
            cursor="pointer"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            <Text fontSize={12} color="#cbd5e1">
              Next
            </Text>
            <ArrowRight width={14} height={14} color="#cbd5e1" />
          </Container>
        ) : (
          <Container />
        )}
      </Container>

      {errorDetail && (
        <Text fontSize={12} color="#ef4444">
          {errorDetail}
        </Text>
      )}
      {statusMessage && (
        <Text fontSize={12} color="#34d399">
          {statusMessage}
        </Text>
      )}

      {/* Bottom Actions: Import | Save (identical size) */}
      <Container
        width="100%"
        flexDirection="row"
        alignItems="center"
        justifyContent="flex-start"
        gap={10}
        marginTop={4}
      >
        <Container
          height={34}
          paddingX={16}
          borderRadius={8}
          hover={{ backgroundColor: "#1e293b" }}
          alignItems="center"
          justifyContent="center"
          cursor="pointer"
          onClick={startFileImport}
        >
          <Text fontSize={13} color="#e2e8f0">
            Import
          </Text>
        </Container>

        <Container
          height={34}
          paddingX={16}
          borderRadius={8}
          backgroundColor="#10b981"
          hover={{ backgroundColor: "#059669" }}
          alignItems="center"
          justifyContent="center"
          cursor="pointer"
          onClick={handleSaveWorkspace}
        >
          <Text fontSize={13} fontWeight="medium" color="#ffffff">
            Save
          </Text>
        </Container>
      </Container>
    </Container>
  );
}

SettingsPanel.menuName = "settings";
SettingsPanel.menuLabel = "Settings";
