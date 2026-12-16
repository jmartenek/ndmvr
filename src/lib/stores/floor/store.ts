import * as THREE from "three";
import { create } from "zustand";

const MIN_SIZE = 1;
const MAX_SIZE = 20;
export const FLOOR_SCALE = 1 / 3;

const clampSize = (value: number, fallback: number) => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, value));
};

export const floorCenter = new THREE.Vector3(0, 1.4, 0);

interface FloorStore {
  width: number;
  depth: number;
  follow: boolean;
  setWidth: (width: number) => void;
  setDepth: (depth: number) => void;
  setSize: (width: number, depth: number) => void;
  setFollow: (follow: boolean) => void;
  toggleFollow: () => void;
}

export const useFloorStore = create<FloorStore>((set) => ({
  width: 4,
  depth: 4,
  follow: true,
  setWidth: (width) =>
    set((state) => ({ width: clampSize(width, state.width) })),
  setDepth: (depth) =>
    set((state) => ({ depth: clampSize(depth, state.depth) })),
  setSize: (width, depth) =>
    set((state) => ({
      width: clampSize(width, state.width),
      depth: clampSize(depth, state.depth),
    })),
  setFollow: (follow) => set({ follow }),
  toggleFollow: () => set((state) => ({ follow: !state.follow })),
}));


export function clampToFloor(
  target: THREE.Vector3,
  margin = 0.15,
  minHeightAboveFloor = 0.2,
): THREE.Vector3 {
  const { width, depth } = useFloorStore.getState();

  const halfW = Math.max(0, (width * FLOOR_SCALE) / 2 - margin);
  const halfD = Math.max(0, (depth * FLOOR_SCALE) / 2 - margin);

  target.x = THREE.MathUtils.clamp(
    target.x,
    floorCenter.x - halfW,
    floorCenter.x + halfW,
  );
  target.z = THREE.MathUtils.clamp(
    target.z,
    floorCenter.z - halfD,
    floorCenter.z + halfD,
  );
  target.y = Math.max(target.y, floorCenter.y + minHeightAboveFloor);

  return target;
}
