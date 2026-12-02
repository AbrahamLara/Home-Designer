import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  addItem,
  clampItem,
  createInitialLayout,
  getLayoutTotal,
  getOrientedSize,
  getRoomAreaSqFt,
  getProduct,
  moveItem,
  moveRoomWall,
  moveRoomVertex,
  normalizeLayout,
  removeItem,
  resizeRoom,
  rotateItem,
  splitRoomWall,
} from '../src/core/planner.js';

test('new furniture is centered inside the room and selected', () => {
  const layout = addItem(createInitialLayout(), 'chair', 'chair-1');
  const item = layout.items.at(-1);
  assert.equal(item.x, 78);
  assert.equal(item.y, 54);
  assert.equal(layout.selectedId, 'chair-1');
});

test('moving an item clamps its footprint to the room edges', () => {
  const layout = createInitialLayout();
  const moved = moveItem(layout, 'initial-sofa', 500, -30);
  const sofa = moved.items.find((item) => item.id === 'initial-sofa');
  assert.equal(sofa.x, 108);
  assert.equal(sofa.y, 0);
});

test('rotating swaps footprint dimensions and keeps the item in bounds', () => {
  const layout = { room: { widthFt: 10, depthFt: 8 }, items: [{ id: 's', productId: 'sofa', x: 30, y: 20, rotation: 0 }], selectedId: 's' };
  const rotated = rotateItem(layout, 's');
  assert.deepEqual(getOrientedSize(PRODUCTS[0], rotated.items[0].rotation), { widthIn: 36, depthIn: 84 });
  assert.equal(rotated.items[0].x, 54);
  assert.equal(rotated.items[0].y, 0);
});

test('removing the selected item clears selection and its price', () => {
  const layout = { room: { widthFt: 10, depthFt: 10 }, items: [{ id: 'p', productId: 'plant', x: 10, y: 10, rotation: 0 }], selectedId: 'p' };
  assert.equal(getLayoutTotal(layout), 29);
  const updated = removeItem(layout, 'p');
  assert.equal(updated.items.length, 0);
  assert.equal(updated.selectedId, null);
  assert.equal(getLayoutTotal(updated), 0);
});

test('saved layouts are clamped, bounded, and ignore unknown products', () => {
  const saved = normalizeLayout({
    room: { widthFt: 100, depthFt: 7 },
    items: [
      { id: 'known', productId: 'chair', x: 999, y: -2, rotation: 90 },
      { id: 'unknown', productId: 'not-a-product', x: 0, y: 0 },
    ],
    selectedId: 'missing',
  });
  assert.deepEqual({ widthFt: saved.room.widthFt, depthFt: saved.room.depthFt }, { widthFt: 30, depthFt: 8 });
  assert.equal(saved.items.length, 1);
  assert.equal(saved.items[0].x, 324);
  assert.equal(saved.items[0].y, 0);
  assert.equal(saved.selectedId, null);
});

test('items larger than a room remain anchored at its origin', () => {
  const result = clampItem({ id: 'big', productId: 'rug', x: 25, y: 20, rotation: 0 }, PRODUCTS.find((product) => product.id === 'rug'), { widthFt: 6, depthFt: 6 });
  assert.equal(result.x, 0);
  assert.equal(result.y, 0);
});

test('resizing a room keeps existing items inside its new boundaries', () => {
  const layout = { room: { widthFt: 16, depthFt: 12 }, items: [{ id: 'chair', productId: 'chair', x: 150, y: 100, rotation: 0 }], selectedId: 'chair' };
  const resized = resizeRoom(layout, { widthFt: 10, depthFt: 8 });
  assert.deepEqual({ widthFt: resized.room.widthFt, depthFt: resized.room.depthFt }, { widthFt: 10, depthFt: 8 });
  assert.equal(resized.items[0].x, 84);
  assert.equal(resized.items[0].y, 60);
});

test('splitting a wall inserts a midpoint and moving it changes the floor area', () => {
  const split = splitRoomWall(createInitialLayout());

  assert.equal(split.room.outline.length, 5);
  assert.deepEqual(split.room.outline[1], { x: 96, z: 0 });
  assert.equal(getRoomAreaSqFt(split.room), 192);

  const reshaped = moveRoomVertex(split, 1, 96, 48);
  assert.deepEqual(reshaped.room.outline[1], { x: 96, z: 48 });
  assert.equal(getRoomAreaSqFt(reshaped.room), 160);
});

test('dragging a wall translates its segment without independently moving its joints', () => {
  const split = splitRoomWall(createInitialLayout());
  const moved = moveRoomWall(split, 1, 0, 24);

  assert.deepEqual(moved.room.outline[1], { x: 96, z: 24 });
  assert.deepEqual(moved.room.outline[2], { x: 192, z: 24 });
  assert.equal(moved.room.outline.length, split.room.outline.length);
});

test('saved wall outlines survive normalization and invalid outlines fall back to a rectangle', () => {
  const split = splitRoomWall(createInitialLayout());
  const restored = normalizeLayout(split);
  assert.deepEqual(restored.room.outline, split.room.outline);

  const invalid = normalizeLayout({
    ...split,
    room: { ...split.room, outline: [{ x: 0, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }, { x: 10, z: 0 }] },
  });
  assert.equal(invalid.room.outline.length, 4);
});

test('furniture placement is kept within a reshaped room footprint', () => {
  const room = {
    widthFt: 16,
    depthFt: 12,
    outline: [
      { x: 0, z: 0 },
      { x: 96, z: 0 },
      { x: 96, z: 48 },
      { x: 192, z: 48 },
      { x: 192, z: 144 },
      { x: 0, z: 144 },
    ],
  };
  const placed = clampItem({ id: 'plant', productId: 'plant', x: 108, y: 0, rotation: 0 }, getProduct('plant'), room);

  assert.deepEqual({ x: placed.x, y: placed.y }, { x: 72, y: 0 });
});