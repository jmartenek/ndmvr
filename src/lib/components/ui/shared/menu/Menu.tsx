import { useEffect, useState, useRef } from "react";
import { useXR } from "@react-three/xr";
import { useInputBinding } from "../../../../interactions/input/useInputBinding";
import { useMenuStore } from "../../../../stores/menu/store";
import DesktopMenuOverlay from "./DesktopMenuOverlay";
import FloatingContainer from "../common/FloatingContainer";
import Frame from "./Frame";

const DEFAULT_OFFSET = { x: 0, y: 1.2, z: -4 };

export interface MenuProps {
  children?: React.ReactNode;
  defaultOpen?: boolean;
  offset?: { x: number; y: number; z: number };
  scale?: number;
}

export default function Menu({ defaultOpen = false, ...props }: MenuProps) {
  const { showMenu, setShowMenu, setMenuExists, toggleMenu } = useMenuStore();
  const initialOpen = useRef(defaultOpen);

  useEffect(() => {
    setMenuExists(true);
    setShowMenu(initialOpen.current);
    return () => setMenuExists(false);
  }, [setMenuExists, setShowMenu]);

  useInputBinding({
    keyboard: { code: "KeyM", ctrl: false },
    vr: { hand: "right", button: "b-button", grip: false },
    onPress: toggleMenu,
  });

  return showMenu ? <MenuContent {...props} /> : null;
}

function MenuContent({ children, offset = DEFAULT_OFFSET, scale = 1 }: MenuProps) {
  const session = useXR((state) => state.session);
  const [windows, setWindows] = useState<Array<{ id: string; menuName?: string }>>(() => [
    { id: crypto.randomUUID() },
  ]);
  const handleSpawn = (menuName: string) => {
    setWindows((prev) => [...prev, { id: crypto.randomUUID(), menuName }]);
  };

  const handleClose = (id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
  };

  return (
    <>
      {windows.map((win, index) => {
        const content = (
          <Frame
            parentMenuName={win.menuName}
            onSpawn={handleSpawn}
            // onClose={() => handleClose(win.id)}
            onClose={windows.length > 1 ? () => handleClose(win.id) : undefined}
          >
            {children}
          </Frame>
        );

        return session ? (
          <FloatingContainer
            key={win.id}
            renderOrder={5000 + index}
            // offset={winOffset}
            transformScaleX={scale}
            transformScaleY={scale}
            transformScaleZ={scale}
            depthTest={false}
            depthWrite={false}
          >
            {content}
          </FloatingContainer>
        ) : (
          <DesktopMenuOverlay key={win.id}>
            {content}
          </DesktopMenuOverlay>
        );
      })}
    </>
  );
}
