# NDMVR (2D Mode)

Interactive 2D & desktop particle physics data visualization client built with React, TypeScript, Three.js (`@react-three/fiber`, `@react-three/uikit`), JSROOT, and `@ndmspc/ndmvr-core`.

---

## Prerequisites

- **Node.js** (v18+ or v20+ recommended) and **npm**
- *(Optional)* A running **`ndmspc` backend server** (default: `ws://localhost:8080/ws/root.websocket`) for live WebSocket streaming, the **Explorer** workflow (`Open file` → `Reshape` → `Map` → `Spectra`), and interactive 2D **Pads**. Static demo datasets and HTTP `.json`/`.root` files work without a local server.

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional)**
   Create a `.env` or `.env.local` file in the project root to toggle UI window features:
   ```env
   VITE_NDMVR_DUPLICATE_WINDOW_ENABLED=true
   VITE_NDMVR_CHAT_ENABLED=false
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (typically `http://localhost:5173`) in your browser.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server with hot module replacement. |
| `npm run build` | Builds the production bundle / library (`vite.config.ts`). |
| `npm run preview` | Previews the production build locally. |
| `npm run lint` | Runs ESLint across the codebase. |

---

## 2D Mode Usage Guide

- **Toggle Floating Menu (`M`)**: Press `M` (or click the top-right menu toggle icon) to show or hide the floating UI overlay.
- **2D Window Management**:
  - Drag the top handle bar of any floating window to move it across the viewport.
  - Drag the bottom-right corner handle to resize/scale the window.
  - Click the **Duplicate (`+`)** icon in the window header to spawn additional floating panels side-by-side (e.g., `Explorer` + `Pads` + `Bin Information`).
- **JSROOT 2D Canvas View**: Use the **Full 3D Mode** toggle switch in the bottom-left corner to switch between the 2D JSROOT tabbed canvas view and the interactive viewport.
- **Camera & Navigation**:
  - Click and drag on the canvas to look around.
  - Use `W` `A` `S` `D` to move horizontally and `Q` / `E` to move down/up.
- **Loading & Exploring Data**:
  - **Demo**: Load built-in sample nested histograms (`h3scat`, `cernstaff_145_369`, `histo125`, etc.) without a backend.
  - **Live Stream (WebSocket) + Explorer**: Connect to `ws://localhost:8080/ws/root.websocket` and step through `Open file` → `Reshape` → `Map` → `Spectra`.
  - **Pads**: View 2D JSROOT projections and spectra generated across `pad1`–`pad4`.
  - **File Browser**: Open local or remote `.root` files (e.g., `https://root.cern/js/files/hsimple.root`).
- **Scene Modes (`Ctrl + M` / `B`)**:
  - Press `Ctrl + M` to toggle **Modify** mode and resize/reposition histogram bounds.
  - Press `B` to toggle **BinBox** hover inspection tooltips.
- **Workspace Export / Import (`Settings`)**:
  - Click **Export** in the `Settings` panel to save `workspace.json` (configuration, pad layouts, and open floating window positions).
  - Click **Import** to validate and restore a saved `workspace.json` file.
