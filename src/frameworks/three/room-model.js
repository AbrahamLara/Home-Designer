import * as THREE from 'three';
import { addBox, material } from './three-helpers.js';
import { getRoomOutline } from '../../core/planner.js';

export const ROOM_HEIGHT = 96;
const WALL_THICKNESS = 3;

function addRoomLine(parent, points, color = 0x745a42, opacity = 0.22) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const line = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  parent.add(line);
  return line;
}

function addFloorboards(group, outline, width, depth) {
  const lines = [];
  const intersectionsAt = (value, axis) => {
    const otherAxis = axis === 'x' ? 'z' : 'x';
    const intersections = [];
    outline.forEach((start, index) => {
      const end = outline[(index + 1) % outline.length];
      const startValue = start[axis];
      const endValue = end[axis];
      if ((startValue <= value && endValue > value) || (endValue <= value && startValue > value)) {
        const ratio = (value - startValue) / (endValue - startValue);
        intersections.push(start[otherAxis] + (end[otherAxis] - start[otherAxis]) * ratio);
      }
    });
    return intersections.sort((a, b) => a - b);
  };

  for (let z = 12; z < depth; z += 12) {
    const intersections = intersectionsAt(z, 'z');
    for (let index = 0; index + 1 < intersections.length; index += 2) {
      lines.push([intersections[index], 0.035, z], [intersections[index + 1], 0.035, z]);
    }
  }
  for (let row = 0, z = 0; z < depth; row += 1, z += 36) {
    const offset = row % 2 ? 18 : 0;
    for (let x = offset; x < width; x += 42) {
      if (x <= 0) continue;
      const intersections = intersectionsAt(x, 'x');
      for (let index = 0; index + 1 < intersections.length; index += 2) {
        lines.push([x, 0.04, intersections[index]], [x, 0.04, intersections[index + 1]]);
      }
    }
  }
  addRoomLine(group, lines, 0x694a34, 0.28);
}

const HOVERED_WALL_COLOR = 0xf3b544;

export function createRoomModel(room, wallEditing = false, hoveredWallIndex = null, wallsOpaque = false) {
  const group = new THREE.Group();
  const width = room.widthFt * 12;
  const depth = room.depthFt * 12;
  const outline = getRoomOutline(room);
  const isLegacyRectangle = !room.outline;
  let floorGeometry;
  if (isLegacyRectangle) {
    floorGeometry = new THREE.PlaneGeometry(width, depth);
  } else {
    const shape = new THREE.Shape();
    outline.forEach((point, index) => {
      if (index === 0) shape.moveTo(point.x, -point.z);
      else shape.lineTo(point.x, -point.z);
    });
    shape.closePath();
    floorGeometry = new THREE.ShapeGeometry(shape);
  }
  const floor = new THREE.Mesh(
    floorGeometry,
    material(0xa77e59, { roughness: 0.9, side: THREE.DoubleSide }),
  );
  floor.name = 'room-floor';
  floor.rotation.x = -Math.PI / 2;
  if (isLegacyRectangle) floor.position.set(width / 2, 0, depth / 2);
  floor.receiveShadow = true;
  group.add(floor);

  addFloorboards(group, outline, width, depth);

  const baseboard = material(0xd7d2ce);
  const trim = material(0xfafafa);
  let wallCount = 0;
  outline.forEach((start, index) => {
    const end = outline[(index + 1) % outline.length];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = Math.hypot(dx, dz);
    const orientation = outline.reduce((sum, point, pointIndex) => {
      const next = outline[(pointIndex + 1) % outline.length];
      return sum + point.x * next.z - next.x * point.z;
    }, 0) >= 0 ? 1 : -1;
    const outwardX = (dz / length) * orientation;
    const outwardZ = (-dx / length) * orientation;
    const centerX = (start.x + end.x) / 2 + outwardX * WALL_THICKNESS / 2;
    const centerZ = (start.z + end.z) / 2 + outwardZ * WALL_THICKNESS / 2;
    const yaw = -Math.atan2(dz, dx);
    const wallColor = wallCount % 2 ? 0xf1efed : 0xe3e1de;
    const wall = addBox(group, length, ROOM_HEIGHT, WALL_THICKNESS, centerX, ROOM_HEIGHT / 2, centerZ, material(wallColor, {
      side: THREE.DoubleSide,
      transparent: !wallsOpaque,
      opacity: wallsOpaque ? 1 : 0.42,
      depthWrite: wallsOpaque,
    }));
    wall.name = `room-wall-${index}`;
    wall.userData.wallIndex = index;
    wall.userData.baseColor = wallColor;
    wall.userData.isRoomWall = true;
    if (index === hoveredWallIndex) wall.material.color.setHex(HOVERED_WALL_COLOR);
    wall.rotation.y = yaw;
    const base = addBox(group, length, 4, 1, centerX, 2, centerZ, baseboard);
    base.rotation.y = yaw;
    const topTrim = addBox(group, length, 2, 1, centerX, ROOM_HEIGHT - 1, centerZ, trim);
    topTrim.rotation.y = yaw;
    wallCount += 1;
  });

  if (wallEditing) {
    const handleMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
    outline.forEach((point, index) => {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), handleMaterial.clone());
      joint.name = `room-wall-joint-${index}`;
      joint.userData.isRoomJoint = true;
      joint.position.set(point.x, 5, point.z);
      joint.scale.setScalar(5.5);
      joint.renderOrder = 5;
      group.add(joint);
    });
    handleMaterial.dispose();
  }

  group.userData.dimensions = { width, depth };
  group.userData.outline = outline.map((point) => ({ ...point }));
  group.userData.wallCount = wallCount;
  return group;
}