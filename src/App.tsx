import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, KeyboardEvent as ReactKeyboardEvent, WheelEvent as ReactWheelEvent } from 'react';
import {
  addItem,
  createInitialLayout,
  getLongestWallIndex,
  getProduct,
  moveItem,
  moveRoomWall,
  normalizeLayout,
  removeItem,
  resizeRoom,
  rotateItem,
  splitRoomWall,
} from './core/planner.js';
import { RoomScene } from './frameworks/three/scene3d.js';
import CatalogPanel from './components/CatalogPanel';
import DetailsPanel from './components/DetailsPanel';
import RoomWorkspace, { type CameraPreset } from './components/RoomWorkspace';
import type { RoomDimensions, RoomLayout } from './types';

const STORAGE_KEY = 'room-studio-layout-v1';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

interface PointerState {
  pointerId: number;
  itemId: string | null;
  wallIndex: number | null;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  offsetX: number;
  offsetY: number;
  lastFloorX: number;
  lastFloorZ: number;
}

function readLayout(): RoomLayout {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? normalizeLayout(JSON.parse(saved)) : createInitialLayout();
  } catch {
    return createInitialLayout();
  }
}

function getInitialSaveStatus() {
  try {
    return localStorage.getItem(STORAGE_KEY) ? 'Saved in this browser' : 'Changes not saved yet';
  } catch {
    return 'Browser storage unavailable';
  }
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `piece-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function detectCameraPreset(scene: RoomScene): CameraPreset {
  return scene.view.elevation > 1.2 ? 'top' : scene.view.elevation < 0.4 ? 'side' : 'dollhouse';
}

export default function App() {
  const [layout, setLayout] = useState<RoomLayout>(readLayout);
  const [saveStatus, setSaveStatus] = useState(getInitialSaveStatus);
  const [activePreset, setActivePreset] = useState<CameraPreset>('dollhouse');
  const [editingWalls, setEditingWalls] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<RoomScene | null>(null);
  const layoutRef = useRef(layout);
  const pointerRef = useRef<PointerState | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const scheduleSave = () => {
    setSaveStatus('Saving…');
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(layoutRef.current));
        setSaveStatus('Saved in this browser');
      } catch {
        setSaveStatus('Could not save locally');
      }
    }, 180);
  };

  const updateLayout = (nextLayout: RoomLayout, save = false) => {
    layoutRef.current = nextLayout;
    setLayout(nextLayout);
    if (save) scheduleSave();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new RoomScene(canvas, getProduct);
    sceneRef.current = scene;
    scene.render(layoutRef.current);
    const resizeObserver = new ResizeObserver(() => scene.render(layoutRef.current));
    resizeObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.render(layout);
  }, [layout]);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

  const handleAddProduct = (productId: string) => updateLayout(addItem(layoutRef.current, productId, createId()), true);
  const handleRotate = (itemId: string) => updateLayout(rotateItem(layoutRef.current, itemId), true);
  const handleRemove = (itemId: string) => updateLayout(removeItem(layoutRef.current, itemId), true);
  const handleSelectItem = (itemId: string | null) => updateLayout({ ...layoutRef.current, selectedId: itemId });

  const handleRoomDimension = (field: keyof RoomDimensions, value: string) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return;
    const room = { ...layoutRef.current.room, [field]: Math.min(30, Math.max(8, number)) };
    updateLayout(resizeRoom(layoutRef.current, room), true);
  };

  const handleRoomPreset = (widthFt: number, depthFt: number) => {
    updateLayout(resizeRoom(layoutRef.current, { widthFt, depthFt }), true);
  };

  const handleSplitWall = () => {
    const currentLayout = layoutRef.current;
    const nextLayout = splitRoomWall(currentLayout, getLongestWallIndex(currentLayout.room));
    if (nextLayout.room.outline.length === currentLayout.room.outline.length) return;
    updateLayout(nextLayout, true);
    setEditingWalls(true);
    sceneRef.current?.setWallEditing(true);
    sceneRef.current?.setPreset('top');
    setActivePreset('top');
  };

  const handleStopWallEditing = () => {
    setEditingWalls(false);
    sceneRef.current?.setWallEditing(false);
  };

  const handleResetWalls = () => {
    const currentRoom = layoutRef.current.room;
    updateLayout(resizeRoom(layoutRef.current, { widthFt: currentRoom.widthFt, depthFt: currentRoom.depthFt }), true);
    handleStopWallEditing();
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const scene = sceneRef.current;
    if (!scene) return;

    if (editingWalls) {
      const wallIndex = scene.wallAt(event.clientX, event.clientY);
      const point = scene.floorPoint(event.clientX, event.clientY);
      if (wallIndex === null || !point) return;
      pointerRef.current = {
        pointerId: event.pointerId,
        itemId: null,
        wallIndex,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false,
        offsetX: 0,
        offsetY: 0,
        lastFloorX: point.x,
        lastFloorZ: point.z,
      };
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.style.cursor = 'grabbing';
      return;
    }

    const currentLayout = layoutRef.current;
    const itemId = scene.hitTest(event.clientX, event.clientY);
    const item = currentLayout.items.find((candidate) => candidate.id === itemId);
    const floorPoint = scene.floorPoint(event.clientX, event.clientY);
    if (itemId) handleSelectItem(itemId);
    pointerRef.current = {
      pointerId: event.pointerId,
      itemId,
      wallIndex: null,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      offsetX: item && floorPoint ? floorPoint.x - item.x : 0,
      offsetY: item && floorPoint ? floorPoint.z - item.y : 0,
      lastFloorX: floorPoint?.x ?? 0,
      lastFloorZ: floorPoint?.z ?? 0,
    };
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const pointer = pointerRef.current;
    const scene = sceneRef.current;
    if (!scene) return;
    if (!pointer || pointer.pointerId !== event.pointerId) {
      if (editingWalls) {
        const wallIndex = scene.wallAt(event.clientX, event.clientY);
        scene.setHoveredWall(wallIndex);
        event.currentTarget.style.cursor = wallIndex === null ? 'crosshair' : 'pointer';
      }
      return;
    }

    const deltaX = event.clientX - pointer.lastX;
    const deltaY = event.clientY - pointer.lastY;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 3) pointer.moved = true;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (!pointer.moved) return;

    if (pointer.wallIndex !== null) {
      const point = scene.floorPoint(event.clientX, event.clientY);
      if (!point) return;
      const nextLayout = moveRoomWall(layoutRef.current, pointer.wallIndex, point.x - pointer.lastFloorX, point.z - pointer.lastFloorZ);
      pointer.lastFloorX = point.x;
      pointer.lastFloorZ = point.z;
      if (nextLayout === layoutRef.current) return;
      layoutRef.current = nextLayout;
      scene.render(nextLayout);
    } else if (pointer.itemId) {
      const point = scene.floorPoint(event.clientX, event.clientY);
      if (!point) return;
      const nextLayout = moveItem(layoutRef.current, pointer.itemId, point.x - pointer.offsetX, point.z - pointer.offsetY);
      layoutRef.current = nextLayout;
      scene.render(nextLayout, pointer.itemId);
    } else {
      scene.orbit(deltaX, deltaY);
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    if (pointer.wallIndex !== null && pointer.moved) updateLayout(layoutRef.current, true);
    else if (!pointer.moved && !pointer.itemId) handleSelectItem(null);
    else if (pointer.itemId && pointer.moved) updateLayout(layoutRef.current, true);
    if (!pointer.itemId && pointer.wallIndex === null && pointer.moved && sceneRef.current) setActivePreset(detectCameraPreset(sceneRef.current));
    pointerRef.current = null;
    event.currentTarget.style.cursor = editingWalls ? (sceneRef.current?.wallAt(event.clientX, event.clientY) === null ? 'crosshair' : 'pointer') : '';
  };

  const handleWheel = (event: ReactWheelEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const scene = sceneRef.current;
    if (!scene) return;
    scene.zoom(Math.exp(-event.deltaY * 0.001));
    setActivePreset(detectCameraPreset(scene));
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-6, 0],
      ArrowRight: [6, 0],
      ArrowUp: [0, -6],
      ArrowDown: [0, 6],
    };
    if (event.key === 'Escape') {
      handleSelectItem(null);
      return;
    }
    const key = event.key.toLowerCase();
    if (!['r', 'delete', 'backspace'].includes(key) && !offsets[event.key]) return;
    const currentLayout = layoutRef.current;
    const itemId = currentLayout.selectedId ?? currentLayout.items[0]?.id;
    if (!itemId) return;
    const item = currentLayout.items.find((candidate) => candidate.id === itemId);
    if (!item) return;

    let nextLayout = { ...currentLayout, selectedId: itemId };
    if (key === 'r') {
      event.preventDefault();
      nextLayout = rotateItem(nextLayout, itemId);
    } else if (key === 'delete' || key === 'backspace') {
      event.preventDefault();
      nextLayout = removeItem(nextLayout, itemId);
    } else {
      event.preventDefault();
      const [xOffset, yOffset] = offsets[event.key];
      nextLayout = moveItem(nextLayout, itemId, item.x + xOffset, item.y + yOffset);
    }
    updateLayout(nextLayout, true);
    canvasRef.current?.focus({ preventScroll: true });
  };

  const handleViewPreset = (preset: CameraPreset) => {
    sceneRef.current?.setPreset(preset);
    setActivePreset(preset);
  };

  const handleZoom = (factor: number) => sceneRef.current?.zoom(factor);

  const handleExport = () => {
    const exportData = { ...layoutRef.current, exportedAt: new Date().toISOString(), currency: 'USD' };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'room-studio-plan.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    if (window.confirm('Start over with the sample room layout?')) {
      updateLayout(createInitialLayout(), true);
      handleStopWallEditing();
    }
  };

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Room Studio home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="brand-name">room<span>studio</span></span>
        </a>
        <div className="project-name"><span className="project-dot" /><span>My living room</span><span className="save-status" aria-live="polite">{saveStatus}</span></div>
        <div className="topbar-actions">
          <button className="button button-quiet" type="button" onClick={handleReset}>Start over</button>
          <button className="button button-dark" type="button" onClick={handleExport}><span aria-hidden="true">↗</span> Export plan</button>
        </div>
      </header>
      <main className="app-layout">
        <CatalogPanel onAddProduct={handleAddProduct} formatCurrency={(price) => currency.format(price)} />
        <RoomWorkspace
          layout={layout}
          canvasRef={canvasRef}
          activePreset={activePreset}
          editingWalls={editingWalls}
          onSplitWall={handleSplitWall}
          onStopWallEditing={handleStopWallEditing}
          onResetWalls={handleResetWalls}
          onRoomPreset={handleRoomPreset}
          onSelectItem={handleSelectItem}
          onViewPreset={handleViewPreset}
          onZoom={handleZoom}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={(event) => {
            if (pointerRef.current) return;
            sceneRef.current?.setHoveredWall(null);
            event.currentTarget.style.cursor = editingWalls ? 'crosshair' : '';
          }}
          onWheel={handleWheel}
          onKeyDown={handleKeyDown}
          getProduct={getProduct}
        />
        <DetailsPanel
          layout={layout}
          formatCurrency={(price) => currency.format(price)}
          onRoomDimension={handleRoomDimension}
          onRotate={handleRotate}
          onRemove={handleRemove}
        />
      </main>
    </>
  );
}