# Room Studio

A small, browser-based room planner inspired by the general workflow of furniture-planning tools. It is an independent prototype, not an IKEA product or a copy of IKEA's catalog or branding. Its goal is to make the main building blocks of a room-planning application easy to explore.

## Run it

Install the dependencies and start the Vite development server from this directory:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173>). Run `npm run build` to type-check and create a production build in `dist/`, or `npm run preview` to serve that build locally. Run the planner and scene tests with `npm test` (Node.js 20.19+ or 22.12+).

## Try the planner

- Change room dimensions or choose a room-size preset.
- Click `Split wall` to add a joint to the longest wall, then hover and drag a wall segment to resize the room; the joints themselves are fixed. Add more splits as needed, choose `Done` to leave edit mode, or `Reset walls` to restore a rectangle.
- Search or filter the product catalog, then add furniture to the 3D room.
- Drag furniture to move it, drag empty space to orbit the camera, and scroll to zoom. Use the `Dollhouse`, `Top view`, and `Side view` controls to change the camera angle.
- Select pieces to rotate/remove, or focus the canvas and use `R` to rotate, arrow keys to nudge the selected item, and `Delete` to remove it.
- Review the estimated item total and export the layout as JSON.
- The plan is saved in this browser using `localStorage`; “Start over” restores the sample arrangement.

## Project structure

```text
index.html
tsconfig.json
src/
  main.tsx                  # React root and global stylesheet
  App.tsx                   # Application state, persistence, and scene lifecycle
  styles.css                # Interface and responsive layout
  types.ts                  # Shared room and furniture TypeScript types
  components/
    CatalogPanel.tsx        # Search, category filters, and furniture catalog
    RoomWorkspace.tsx       # Room controls, canvas, and item selection
    DetailsPanel.tsx        # Room sizing, selected item, and shopping total
  core/
    planner.js              # Framework-independent catalog and layout operations
  frameworks/
    three/
      scene3d.js            # RoomScene orchestration and interactions
      furniture-models.js   # Procedural furniture geometry
      room-model.js         # Floor, walls, and room trim geometry
      three-helpers.js      # Shared Three.js construction and lifecycle helpers
  utils/
    math.js                 # Shared numeric helpers
tests/
  planner.test.js
  scene3d.test.js
```

`index.html` is the Vite entry point. React owns the application interface and state, while `RoomScene` remains an imperative Three.js subsystem mounted on the canvas. Existing planner and geometry modules stay in JavaScript and are consumed by the TypeScript UI.

## How it is put together

- `src/App.tsx` coordinates React state, browser persistence, JSON export, and the Three.js scene lifecycle; drag movement updates the scene directly and commits to React state when the gesture ends.
- `src/components/` contains the catalog, room workspace, and details panels as focused React components.
- `src/core/planner.js` contains the product data and pure layout operations: adding, moving, rotating, wall splitting, room-area calculation, clamping, totals, and saved-state normalization.
- `src/frameworks/three/scene3d.js` manages the camera, rendering, room/furniture updates, and raycast-based interaction; it remains the public `RoomScene` entry point and is disposed when the React canvas unmounts.
- `src/frameworks/three/furniture-models.js` builds the procedural furniture meshes, while `src/frameworks/three/room-model.js` builds the room floor, walls, and trim.
- `src/frameworks/three/three-helpers.js` contains shared mesh/material construction, selection-footprint, opacity, and disposal helpers.
- `src/utils/math.js` provides numeric helpers shared by the planner and renderer.
- `src/styles.css` provides the responsive three-panel interface and the 3D scene controls.
- `tests/` contains the planner logic and Three.js geometry tests, run with Node's built-in test runner. `npm run build` runs TypeScript validation before creating the Vite production bundle.

Real commercial planners add further systems: accurate product assets and variants, wall-anchored doors/windows, collision and clearance rules, undo/redo, accounts and cloud saves, room visualization, and product availability/pricing APIs. This prototype's wall editing is intentionally lightweight: split joints define draggable wall segments, but it does not yet support wall-specific doors or windows. All room walls remain in the scene; they become translucent at lower camera angles to keep the room interior visible.