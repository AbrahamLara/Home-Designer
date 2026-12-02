import type { KeyboardEventHandler, PointerEventHandler, RefObject, WheelEventHandler } from 'react';
import { getRoomAreaSqFt } from '../core/planner.js';
import type { RoomLayout } from '../types';

export type CameraPreset = 'dollhouse' | 'top' | 'side';

interface RoomWorkspaceProps {
  layout: RoomLayout;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  activePreset: CameraPreset;
  editingWalls: boolean;
  onSplitWall: () => void;
  onStopWallEditing: () => void;
  onResetWalls: () => void;
  onRoomPreset: (widthFt: number, depthFt: number) => void;
  onSelectItem: (itemId: string | null) => void;
  onViewPreset: (preset: CameraPreset) => void;
  onZoom: (factor: number) => void;
  onPointerDown: PointerEventHandler<HTMLCanvasElement>;
  onPointerMove: PointerEventHandler<HTMLCanvasElement>;
  onPointerUp: PointerEventHandler<HTMLCanvasElement>;
  onPointerCancel: PointerEventHandler<HTMLCanvasElement>;
  onPointerLeave: PointerEventHandler<HTMLCanvasElement>;
  onWheel: WheelEventHandler<HTMLCanvasElement>;
  onKeyDown: KeyboardEventHandler<HTMLCanvasElement>;
  getProduct: (productId: string) => { name: string } | undefined;
}

const roomPresets = [
  { widthFt: 12, depthFt: 10, label: 'Compact' },
  { widthFt: 16, depthFt: 12, label: 'Medium' },
  { widthFt: 20, depthFt: 16, label: 'Open' },
];

const cameraPresets: { id: CameraPreset; label: string }[] = [
  { id: 'dollhouse', label: 'Dollhouse' },
  { id: 'top', label: 'Top view' },
  { id: 'side', label: 'Side view' },
];

export default function RoomWorkspace({
  layout,
  canvasRef,
  activePreset,
  editingWalls,
  onSplitWall,
  onStopWallEditing,
  onResetWalls,
  onRoomPreset,
  onSelectItem,
  onViewPreset,
  onZoom,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  onWheel,
  onKeyDown,
  getProduct,
}: RoomWorkspaceProps) {
  const selectedProductId = layout.items.find((item) => item.id === layout.selectedId)?.productId;
  const selectedName = selectedProductId ? getProduct(selectedProductId)?.name : undefined;

  return (
    <section className="workspace" aria-label="Room planner">
      <div className="workspace-heading">
        <div><span className="eyebrow">YOUR FLOOR PLAN</span><h2>Living room <span className="heading-edit" aria-hidden="true">↗</span></h2></div>
        <div className="view-chip"><span className="view-dot" /> 3D room <span className="view-divider" /><span className="view-muted">{cameraPresets.find((preset) => preset.id === activePreset)?.label}</span></div>
      </div>
      <div className="room-toolbar">
        <div className="room-label"><span className="room-icon" aria-hidden="true">⌗</span><span><strong>Room size</strong><small>{layout.room.widthFt}′ × {layout.room.depthFt}′</small></span></div>
        <div className="preset-group" aria-label="Room size presets">
          {roomPresets.map((preset) => {
            const active = layout.room.widthFt === preset.widthFt && layout.room.depthFt === preset.depthFt;
            return (
              <button
                className={active ? 'preset-active' : ''}
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => onRoomPreset(preset.widthFt, preset.depthFt)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="wall-edit-controls" aria-label="Wall editing controls">
          {editingWalls ? (
            <>
              <button className="wall-edit-active" type="button" onClick={onStopWallEditing}>Done</button>
              <button type="button" onClick={onResetWalls}>Reset walls</button>
              <button type="button" onClick={onSplitWall}>+ Split wall</button>
            </>
          ) : (
            <button type="button" onClick={onSplitWall}>⌖ Split wall</button>
          )}
        </div>
        <div className="room-unit">Dimensions in feet <span aria-hidden="true">⌄</span></div>
      </div>
      <div className="floor-wrap">
        <div className="floor-mat">
          <span className="floor-compass" aria-hidden="true">N <b>↑</b></span>
          <canvas
            ref={canvasRef}
            className={`floor${editingWalls ? ' floor-editing-walls' : ''}`}
            role="application"
            aria-label={`Interactive 3D room, ${layout.items.length} furniture items. ${editingWalls ? 'Drag a wall to resize it; corner joints are fixed.' : 'Drag empty space to orbit; drag furniture to move.'} ${selectedName ? `${selectedName} selected.` : 'No furniture selected.'} Use arrow keys to move, R to rotate, and Delete to remove selected furniture.`}
            aria-describedby="sceneHelp"
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onPointerLeave={onPointerLeave}
            onWheel={onWheel}
            onKeyDown={onKeyDown}
          />
          <span className="floor-scale"><i /> 2 ft</span>
          <div className="scene-controls" aria-label="3D view controls">
            <div className="scene-view-buttons" aria-label="Camera views">
              {cameraPresets.map((preset) => (
                <button
                  className={activePreset === preset.id ? 'view-preset-active' : ''}
                  key={preset.id}
                  type="button"
                  aria-pressed={activePreset === preset.id}
                  onClick={() => onViewPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <span className="scene-control-divider" aria-hidden="true" />
            <div className="scene-zoom-controls" aria-label="Zoom">
              <button type="button" aria-label="Zoom out" onClick={() => onZoom(1 / 1.16)}>−</button>
              <span>Zoom</span>
              <button type="button" aria-label="Zoom in" onClick={() => onZoom(1.16)}>+</button>
            </div>
          </div>
        </div>
        <div className="scene-item-list" aria-label="Furniture in room">
          {layout.items.map((item) => (
            <button
              className={`scene-item${layout.selectedId === item.id ? ' is-selected' : ''}`}
              key={item.id}
              type="button"
              aria-pressed={layout.selectedId === item.id}
              onClick={() => onSelectItem(item.id)}
            >
              {getProduct(item.productId)?.name ?? 'Furniture'}
            </button>
          ))}
        </div>
      </div>
      <div className="workspace-footer">
        <span id="sceneHelp"><span className="keyboard-icon">↖</span> {editingWalls ? 'Hover then drag a wall to resize' : 'Drag furniture to move'} <span className="footer-dot">·</span> {editingWalls ? 'Corner joints stay fixed' : 'Drag empty space to orbit'} <span className="footer-dot">·</span> Scroll to zoom</span>
        <span>{Math.round(getRoomAreaSqFt(layout.room))} sq ft</span>
      </div>
    </section>
  );
}