import { useEffect, useRef, useState } from "react";
import { Container, Image, Text } from "@react-three/uikit";
import { useXR } from "@react-three/xr";
import { makeImage } from "jsroot";
import { LinearFilter, SRGBColorSpace, Texture, TextureLoader } from "three";
import { usePadsStore } from "../../../../../stores/pads/store";
import Dropdown from "../../common/Dropdown";

export default function Pads() {
  const pads = usePadsStore((s) => s.pads);
  const padIds = Object.keys(pads);

  const [selectedPad, setSelectedPad] = useState("pad1");
  const [selectedTabLabel, setSelectedTabLabel] = useState<string | null>(null);
  const [rendered, setRendered] = useState<{ texture: Texture; value: unknown } | null>(null);
  const activeTextureRef = useRef<Texture | null>(null);

  const session = useXR((state) => state.session);
  const width = session ? 960 : 640;
  const height = session ? 720 : 480;

  const activePadId = padIds.includes(selectedPad) ? selectedPad : padIds[0];
  const tabs = pads[activePadId] ?? [];
  const activeTab = tabs.find((t) => t.label === selectedTabLabel) ?? tabs[0];
  const activeValue = activeTab?.value;
  const texture = rendered && rendered.value === activeValue ? rendered.texture : null;

  useEffect(() => {
    if (!activeValue) return;
    let cancelled = false;

    makeImage({
      format: "png",
      option: "pE",
      object: activeValue,
      width: width * 2,
      height: height * 2,
    })
      .then((png) => {
        if (cancelled || !png) return;

        new TextureLoader().load(png, (tex) => {
          if (cancelled) {
            tex.dispose();
            return;
          }
          tex.colorSpace = SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = LinearFilter;
          tex.magFilter = LinearFilter;
          tex.anisotropy = 16;
          tex.needsUpdate = true;

          activeTextureRef.current?.dispose();
          activeTextureRef.current = tex;
          setRendered({ texture: tex, value: activeValue });
        });
      })
      .catch((err) => {
        console.warn(`Skipping unsupported object type for pad ${activePadId}:`, err);
      });

    return () => {
      cancelled = true;
      activeTextureRef.current?.dispose();
      activeTextureRef.current = null;
    };
  }, [activeValue, width, height, activePadId]);

  return (
    <Container flexDirection="column" gap={12}>
      <Container flexDirection="row" gap={12}>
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

      {activeValue && texture ? (
        <Image src={texture} width={width} height={height} borderRadius={10} />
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
