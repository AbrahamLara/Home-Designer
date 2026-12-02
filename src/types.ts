export interface RoomDimensions {
  widthFt: number;
  depthFt: number;
}

export interface RoomPoint {
  x: number;
  z: number;
}

export interface RoomShape extends RoomDimensions {
  outline: RoomPoint[];
}

export interface FurnitureItem {
  id: string;
  productId: string;
  x: number;
  y: number;
  rotation: number;
}

export interface RoomLayout {
  room: RoomShape;
  items: FurnitureItem[];
  selectedId: string | null;
}