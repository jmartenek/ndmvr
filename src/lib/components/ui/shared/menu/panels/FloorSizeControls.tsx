import { Container, Text } from "@react-three/uikit";
import { useFloorStore } from "../../../../../stores/floor/store.ts";
import Checkbox from "../../common/Checkbox.tsx";
import { StepperRow } from "../../common/StepperRow.tsx";

const FLOOR_MIN_SIZE = 1;
const FLOOR_MAX_SIZE = 20;
const FLOOR_STEP = 0.5;

const PRESETS = [
  { label: "1x1m", width: 1, depth: 1 },
  { label: "2x2m", width: 2, depth: 2 },
  { label: "4x4m", width: 4, depth: 4 },
];

export default function FloorSizeControls() {
  const width = useFloorStore((state) => state.width);
  const depth = useFloorStore((state) => state.depth);
  const follow = useFloorStore((state) => state.follow);
  const setWidth = useFloorStore((state) => state.setWidth);
  const setDepth = useFloorStore((state) => state.setDepth);
  const setSize = useFloorStore((state) => state.setSize);
  const setFollow = useFloorStore((state) => state.setFollow);

  return (
    <Container classList={["menuContainer"]}>
      <Text classList={["menuHeader"]}>Floor</Text>

      <Container
        classList={["section", "sectionInner"]}
        flexDirection="column"
        gap={12}
      >
        <Checkbox
          label="Follow user"
          checked={follow}
          onCheck={setFollow}
          size={24}
        />

        <StepperRow
          label="Width"
          value={width}
          onChange={setWidth}
          min={FLOOR_MIN_SIZE}
          max={FLOOR_MAX_SIZE}
          step={FLOOR_STEP}
          unit="m"
        />

        <StepperRow
          label="Depth"
          value={depth}
          onChange={setDepth}
          min={FLOOR_MIN_SIZE}
          max={FLOOR_MAX_SIZE}
          step={FLOOR_STEP}
          unit="m"
        />

        <Container flexDirection="column" gap={8} marginTop={4}>
          <Text>Presets:</Text>
          <Container flexDirection="row" gap={6}>
            {PRESETS.map((preset) => {
              const isActive = width === preset.width && depth === preset.depth;

              return (
                <Container
                  key={preset.label}
                  paddingX={10}
                  paddingY={6}
                  borderRadius={6}
                  backgroundColor={isActive ? "#0284c7" : "#1e293b"}
                  hover={{ backgroundColor: isActive ? "#0369a1" : "#334155" }}
                  cursor="pointer"
                  onClick={() => setSize(preset.width, preset.depth)}
                >
                  <Text fontSize={12} color="#ffffff">
                    {preset.label}
                  </Text>
                </Container>
              );
            })}
          </Container>
        </Container>
      </Container>
    </Container>
  );
}

FloorSizeControls.menuName = "floorcontrols";
FloorSizeControls.menuLabel = "Floor Controls";
