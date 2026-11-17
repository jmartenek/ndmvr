import { useState } from "react";
import { Container, Text } from "@react-three/uikit";
import { usePadsStore } from "../../../../../stores/pads/store";
import Dropdown from "../../common/Dropdown";
import { CanvasPadView } from "./CanvasPadView";

export default function Pads() {
  const pads = usePadsStore((s) => s.pads);
  const padIds = Object.keys(pads);

  const [selectedPad, setSelectedPad] = useState("pad1");
  const [selectedTabLabel, setSelectedTabLabel] = useState<string | null>(null);

  const activePadId = padIds.includes(selectedPad) ? selectedPad : padIds[0];
  const tabs = pads[activePadId] ?? [];
  const activeTab = tabs.find((t) => t.label === selectedTabLabel) ?? tabs[0];

  return (
    <Container flexDirection="column" gap={12}>
      <Container flexDirection="row" gap={12} >
        <Dropdown
          key={`pad-${activePadId}`}
          placeholder="Select pad"
          options={padIds}
          defaultValue={activePadId}
          onSelect={setSelectedPad}
          width={200}
        />

        {tabs.length > 0 && (
          <Dropdown
            key={`tab-${activePadId}-${activeTab?.label}`}
            placeholder="Select tab"
            options={tabs.map((t) => t.label)}
            defaultValue={activeTab?.label}
            onSelect={setSelectedTabLabel}
            width={250}
          />
        )}
      </Container>

      {activeTab ? (
        <CanvasPadView padId={activePadId} value={activeTab.value} />
      ) : (
        <Container padding={20}>
          <Text>No tabs in {activePadId} yet...</Text>
        </Container>
      )}
    </Container>
  );
}

Pads.menuName = "pads";
Pads.menuLabel = "Pads";
