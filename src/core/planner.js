import { clamp } from '../utils/math.js';

export const PRODUCTS = [
  { id: 'sofa', name: 'Söderhamn sofa', category: 'Living', price: 699, widthIn: 84, depthIn: 36, icon: '▰', tone: 'sage' },
  { id: 'chair', name: 'Strandmon chair', category: 'Living', price: 249, widthIn: 36, depthIn: 36, icon: '◉', tone: 'clay' },
  { id: 'coffee-table', name: 'Lack coffee table', category: 'Living', price: 49, widthIn: 35, depthIn: 22, icon: '▱', tone: 'oak' },
  { id: 'rug', name: 'Vedbæk rug', category: 'Living', price: 179, widthIn: 96, depthIn: 72, icon: '▧', tone: 'sand' },
  { id: 'bed', name: 'Malm bed frame', category: 'Bedroom', price: 399, widthIn: 64, depthIn: 84, icon: '▤', tone: 'blue' },
  { id: 'dresser', name: 'Kullen dresser', category: 'Bedroom', price: 149, widthIn: 28, depthIn: 18, icon: '▥', tone: 'oak' },
  { id: 'dining-table', name: 'Mörbylånga table', category: 'Dining', price: 449, widthIn: 63, depthIn: 35, icon: '▱', tone: 'oak' },
  { id: 'bookcase', name: 'Billy bookcase', category: 'Storage', price: 89, widthIn: 32, depthIn: 11, icon: '▥', tone: 'blue' },
  { id: 'plant', name: 'Potted plant', category: 'Decor', price: 29, widthIn: 16, depthIn: 16, icon: '✳', tone: 'sage' },
];

const productById = new Map(PRODUCTS.map((product) => [product.id, product]));
const MIN_ROOM_SIZE_IN = 96;
const MAX_ROOM_SIZE_IN = 360;
const MIN_WALL_LENGTH_IN = 12;

export function createRoomOutline(room) {
  const width = room.widthFt * 12;
  const depth = room.depthFt * 12;
  return [
    { x: 0, z: 0 },
    { x: width, z: 0 },
    { x: width, z: depth },
    { x: 0, z: depth },
  ];
}

export function getRoomOutline(room) {
  return Array.isArray(room.outline) && room.outline.length >= 4 ? room.outline : createRoomOutline(room);
}

export function getLongestWallIndex(room) {
  const outline = getRoomOutline(room);
  return outline.reduce((longestIndex, point, index) => {
    const next = outline[(index + 1) % outline.length];
    const longest = outline[longestIndex];
    const longestNext = outline[(longestIndex + 1) % outline.length];
    return Math.hypot(next.x - point.x, next.z - point.z)
      > Math.hypot(longestNext.x - longest.x, longestNext.z - longest.z) ? index : longestIndex;
  }, 0);
}

function crossProduct(a, b, c) {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function segmentsIntersect(a, b, c, d) {
  const epsilon = 1e-8;
  const abC = crossProduct(a, b, c);
  const abD = crossProduct(a, b, d);
  const cdA = crossProduct(c, d, a);
  const cdB = crossProduct(c, d, b);
  const onSegment = (point, start, end) => point.x >= Math.min(start.x, end.x) - epsilon
    && point.x <= Math.max(start.x, end.x) + epsilon
    && point.z >= Math.min(start.z, end.z) - epsilon
    && point.z <= Math.max(start.z, end.z) + epsilon;
  if (abC * abD < 0 && cdA * cdB < 0) return true;
  return (Math.abs(abC) < epsilon && onSegment(c, a, b))
    || (Math.abs(abD) < epsilon && onSegment(d, a, b))
    || (Math.abs(cdA) < epsilon && onSegment(a, c, d))
    || (Math.abs(cdB) < epsilon && onSegment(b, c, d));
}

function isValidOutline(outline) {
  if (!Array.isArray(outline) || outline.length < 4 || outline.length > 32) return false;
  if (outline.some((point) => !Number.isFinite(point?.x) || !Number.isFinite(point?.z)
    || point.x < 0 || point.z < 0 || point.x > MAX_ROOM_SIZE_IN || point.z > MAX_ROOM_SIZE_IN)) return false;

  for (let index = 0; index < outline.length; index += 1) {
    const point = outline[index];
    const next = outline[(index + 1) % outline.length];
    if (Math.hypot(next.x - point.x, next.z - point.z) < MIN_WALL_LENGTH_IN) return false;
    for (let other = index + 1; other < outline.length; other += 1) {
      const otherNext = (other + 1) % outline.length;
      if (other === (index + 1) % outline.length || otherNext === index) continue;
      if (segmentsIntersect(point, next, outline[other], outline[otherNext])) return false;
    }
  }
  return Math.abs(signedOutlineArea(outline)) >= MIN_ROOM_SIZE_IN * MIN_ROOM_SIZE_IN / 2;
}

function signedOutlineArea(outline) {
  return outline.reduce((area, point, index) => {
    const next = outline[(index + 1) % outline.length];
    return area + point.x * next.z - next.x * point.z;
  }, 0) / 2;
}

function isPointInsideOutline(point, outline) {
  let inside = false;
  for (let index = 0, previous = outline.length - 1; index < outline.length; previous = index, index += 1) {
    const start = outline[previous];
    const end = outline[index];
    const cross = crossProduct(start, end, point);
    if (Math.abs(cross) < 1e-8
      && point.x >= Math.min(start.x, end.x) && point.x <= Math.max(start.x, end.x)
      && point.z >= Math.min(start.z, end.z) && point.z <= Math.max(start.z, end.z)) return true;
    if ((start.z > point.z) !== (end.z > point.z)
      && point.x < ((end.x - start.x) * (point.z - start.z)) / (end.z - start.z) + start.x) inside = !inside;
  }
  return inside;
}

function fitsInRoom(item, widthIn, depthIn, room) {
  const outline = getRoomOutline(room);
  const left = item.x;
  const right = item.x + widthIn;
  const top = item.y;
  const bottom = item.y + depthIn;
  return [
    { x: left, z: top }, { x: right, z: top }, { x: right, z: bottom }, { x: left, z: bottom },
    { x: (left + right) / 2, z: top }, { x: right, z: (top + bottom) / 2 },
    { x: (left + right) / 2, z: bottom }, { x: left, z: (top + bottom) / 2 },
    { x: (left + right) / 2, z: (top + bottom) / 2 },
  ].every((point) => isPointInsideOutline(point, outline));
}

export function getProduct(productId) {
  return productById.get(productId);
}

export function getOrientedSize(product, rotation = 0) {
  return Math.abs(rotation) % 180 === 90
    ? { widthIn: product.depthIn, depthIn: product.widthIn }
    : { widthIn: product.widthIn, depthIn: product.depthIn };
}

export function clampItem(item, product, room) {
  const { widthIn, depthIn } = getOrientedSize(product, item.rotation);
  const maxX = Math.max(0, room.widthFt * 12 - widthIn);
  const maxY = Math.max(0, room.depthFt * 12 - depthIn);
  const clamped = {
    ...item,
    x: clamp(item.x, 0, maxX),
    y: clamp(item.y, 0, maxY),
  };
  if (fitsInRoom(clamped, widthIn, depthIn, room)) return clamped;

  let nearest = clamped;
  let nearestDistance = Infinity;
  for (let x = 0; x <= maxX; x += 12) {
    for (let y = 0; y <= maxY; y += 12) {
      const candidate = { ...clamped, x, y };
      if (!fitsInRoom(candidate, widthIn, depthIn, room)) continue;
      const distance = (x - clamped.x) ** 2 + (y - clamped.y) ** 2;
      if (distance < nearestDistance) {
        nearest = candidate;
        nearestDistance = distance;
      }
    }
  }
  return nearest;
}

export function createInitialLayout() {
  const dimensions = { widthFt: 16, depthFt: 12 };
  const room = { ...dimensions, outline: createRoomOutline(dimensions) };
  const items = [
    { id: 'initial-rug', productId: 'rug', x: 48, y: 34, rotation: 0 },
    { id: 'initial-sofa', productId: 'sofa', x: 54, y: 10, rotation: 0 },
    { id: 'initial-table', productId: 'coffee-table', x: 78, y: 56, rotation: 0 },
    { id: 'initial-chair', productId: 'chair', x: 20, y: 54, rotation: 0 },
    { id: 'initial-plant', productId: 'plant', x: 166, y: 14, rotation: 0 },
  ];
  return { room, items, selectedId: null };
}

export function addItem(layout, productId, id) {
  const product = getProduct(productId);
  if (!product) return layout;

  const item = clampItem({
    id,
    productId,
    x: (layout.room.widthFt * 12 - product.widthIn) / 2,
    y: (layout.room.depthFt * 12 - product.depthIn) / 2,
    rotation: 0,
  }, product, layout.room);

  return { ...layout, items: [...layout.items, item], selectedId: item.id };
}

export function moveItem(layout, itemId, x, y) {
  return {
    ...layout,
    items: layout.items.map((item) => {
      if (item.id !== itemId) return item;
      const product = getProduct(item.productId);
      return clampItem({ ...item, x, y }, product, layout.room);
    }),
  };
}

export function resizeRoom(layout, room) {
  const resizedRoom = { ...room, outline: createRoomOutline(room) };
  return {
    ...layout,
    room: resizedRoom,
    items: layout.items.map((item) => clampItem(item, getProduct(item.productId), resizedRoom)),
  };
}

export function splitRoomWall(layout, edgeIndex) {
  const outline = getRoomOutline(layout.room);
  const selectedEdge = Number.isInteger(edgeIndex)
    ? ((edgeIndex % outline.length) + outline.length) % outline.length
    : getLongestWallIndex(layout.room);
  const start = outline[selectedEdge];
  const end = outline[(selectedEdge + 1) % outline.length];
  if (Math.hypot(end.x - start.x, end.z - start.z) < MIN_WALL_LENGTH_IN * 2 || outline.length >= 32) return layout;

  const split = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const nextOutline = [...outline.slice(0, selectedEdge + 1), split, ...outline.slice(selectedEdge + 1)];
  return { ...layout, room: { ...layout.room, outline: nextOutline } };
}

export function moveRoomVertex(layout, vertexIndex, x, z) {
  const outline = getRoomOutline(layout.room);
  if (!Number.isInteger(vertexIndex) || vertexIndex < 0 || vertexIndex >= outline.length) return layout;
  const nextOutline = outline.map((point, index) => index === vertexIndex
    ? { x: clamp(x, 0, MAX_ROOM_SIZE_IN), z: clamp(z, 0, MAX_ROOM_SIZE_IN) }
    : point);
  if (!isValidOutline(nextOutline)) return layout;

  const widthFt = clamp(Math.max(...nextOutline.map((point) => point.x)) / 12, 8, 30);
  const depthFt = clamp(Math.max(...nextOutline.map((point) => point.z)) / 12, 8, 30);
  const room = { ...layout.room, widthFt, depthFt, outline: nextOutline };
  return { ...layout, room, items: layout.items.map((item) => clampItem(item, getProduct(item.productId), room)) };
}

export function moveRoomWall(layout, edgeIndex, deltaX, deltaZ) {
  const outline = getRoomOutline(layout.room);
  if (!Number.isInteger(edgeIndex) || edgeIndex < 0 || edgeIndex >= outline.length
    || !Number.isFinite(deltaX) || !Number.isFinite(deltaZ)) return layout;

  const start = outline[edgeIndex];
  const end = outline[(edgeIndex + 1) % outline.length];
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  const normalX = -(end.z - start.z) / length;
  const normalZ = (end.x - start.x) / length;
  let distance = deltaX * normalX + deltaZ * normalZ;
  if (Math.abs(distance) < 0.001) return layout;

  let minDistance = -Infinity;
  let maxDistance = Infinity;
  for (const point of [start, end]) {
    for (const [coordinate, normal] of [[point.x, normalX], [point.z, normalZ]]) {
      if (Math.abs(normal) < 1e-8) continue;
      const lower = -coordinate / normal;
      const upper = (MAX_ROOM_SIZE_IN - coordinate) / normal;
      minDistance = Math.max(minDistance, Math.min(lower, upper));
      maxDistance = Math.min(maxDistance, Math.max(lower, upper));
    }
  }
  distance = clamp(distance, minDistance, maxDistance);
  if (Math.abs(distance) < 0.001) return layout;

  const outlineAt = (fraction) => outline.map((point, index) => (
    index === edgeIndex || index === (edgeIndex + 1) % outline.length
      ? { x: point.x + normalX * distance * fraction, z: point.z + normalZ * distance * fraction }
      : point
  ));
  let nextOutline = outlineAt(1);
  if (!isValidOutline(nextOutline)) {
    let low = 0;
    let high = 1;
    for (let iteration = 0; iteration < 24; iteration += 1) {
      const middle = (low + high) / 2;
      if (isValidOutline(outlineAt(middle))) low = middle;
      else high = middle;
    }
    if (low < 0.001) return layout;
    nextOutline = outlineAt(low);
  }

  const widthFt = clamp(Math.max(...nextOutline.map((point) => point.x)) / 12, 8, 30);
  const depthFt = clamp(Math.max(...nextOutline.map((point) => point.z)) / 12, 8, 30);
  const room = { ...layout.room, widthFt, depthFt, outline: nextOutline };
  return { ...layout, room, items: layout.items.map((item) => clampItem(item, getProduct(item.productId), room)) };
}

export function getRoomAreaSqFt(room) {
  return Math.abs(signedOutlineArea(getRoomOutline(room))) / 144;
}

export function rotateItem(layout, itemId) {
  return {
    ...layout,
    items: layout.items.map((item) => {
      if (item.id !== itemId) return item;
      const product = getProduct(item.productId);
      const { widthIn, depthIn } = getOrientedSize(product, item.rotation);
      const rotated = {
        ...item,
        rotation: (item.rotation + 90) % 180,
        x: item.x + (widthIn - depthIn) / 2,
        y: item.y + (depthIn - widthIn) / 2,
      };
      return clampItem(rotated, product, layout.room);
    }),
  };
}

export function removeItem(layout, itemId) {
  return {
    ...layout,
    items: layout.items.filter((item) => item.id !== itemId),
    selectedId: layout.selectedId === itemId ? null : layout.selectedId,
  };
}

export function getLayoutTotal(layout) {
  return layout.items.reduce((total, item) => total + (getProduct(item.productId)?.price ?? 0), 0);
}

export function normalizeLayout(value) {
  const fallback = createInitialLayout();
  if (!value || typeof value !== 'object' || !value.room || !Array.isArray(value.items)) return fallback;

  const widthFt = Number(value.room.widthFt);
  const depthFt = Number(value.room.depthFt);
  if (!Number.isFinite(widthFt) || !Number.isFinite(depthFt)) return fallback;

  const dimensions = {
    widthFt: clamp(widthFt, 8, 30),
    depthFt: clamp(depthFt, 8, 30),
  };
  const fallbackOutline = createRoomOutline(dimensions);
  const candidateOutline = Array.isArray(value.room.outline)
    ? value.room.outline.map((point) => ({ x: Number(point?.x), z: Number(point?.z) }))
    : fallbackOutline;
  const outline = isValidOutline(candidateOutline) ? candidateOutline : fallbackOutline;
  const room = {
    ...dimensions,
    widthFt: clamp(Math.max(dimensions.widthFt, ...outline.map((point) => point.x / 12)), 8, 30),
    depthFt: clamp(Math.max(dimensions.depthFt, ...outline.map((point) => point.z / 12)), 8, 30),
    outline,
  };
  const items = value.items.slice(0, 80).flatMap((item, index) => {
    const product = getProduct(item?.productId);
    const x = Number(item?.x);
    const y = Number(item?.y);
    if (!product || !Number.isFinite(x) || !Number.isFinite(y)) return [];
    const normalized = {
      id: typeof item.id === 'string' && item.id ? item.id.slice(0, 80) : `saved-${index}`,
      productId: product.id,
      x,
      y,
      rotation: Number(item.rotation) === 90 ? 90 : 0,
    };
    return [clampItem(normalized, product, room)];
  });

  return {
    room,
    items,
    selectedId: items.some((item) => item.id === value.selectedId) ? value.selectedId : null,
  };
}