import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PRODUCTS } from '../src/core/planner.js';
import { createFurnitureModel, createRoomModel, RoomScene } from '../src/frameworks/three/scene3d.js';

test('every catalog item builds a Three.js furniture model', () => {
  for (const product of PRODUCTS) {
    const model = createFurnitureModel(product);
    const meshes = [];
    model.traverse((object) => {
      if (object.isMesh) meshes.push(object);
    });

    assert.equal(model.userData.productId, product.id);
    assert.ok(meshes.length > 0, `${product.id} should contain renderable meshes`);
    assert.ok(meshes.every((mesh) => mesh.geometry instanceof THREE.BufferGeometry));
  }
});

test('rug model uses a horizontal plane matching its catalog footprint', () => {
  const rug = createFurnitureModel(PRODUCTS.find((product) => product.id === 'rug'));
  const surface = rug.children[0];

  assert.ok(surface.geometry instanceof THREE.PlaneGeometry);
  assert.equal(surface.geometry.parameters.width, 96);
  assert.equal(surface.geometry.parameters.height, 72);
  assert.equal(surface.rotation.x, -Math.PI / 2);
});

test('room model keeps all perimeter walls visible regardless of camera position', () => {
  const room = createRoomModel({ widthFt: 16, depthFt: 12 }, true);
  const floor = room.getObjectByName('room-floor');

  assert.ok(floor.geometry instanceof THREE.PlaneGeometry);
  assert.equal(floor.geometry.parameters.width, 192);
  assert.equal(floor.geometry.parameters.height, 144);
  const walls = room.children.filter((child) => child.userData.isRoomWall);
  assert.equal(walls.length, 4);
  assert.ok(walls.every((wall) => wall.geometry instanceof THREE.BoxGeometry));
  assert.equal(room.userData.wallCount, 4);
  assert.equal(room.getObjectByName('room-wall-joint-0').userData.isRoomJoint, true);
  assert.equal(room.getObjectByName('room-wall-joint-0').userData.wallVertexIndex, undefined);
});

test('wall hover has a distinct highlight color', () => {
  const room = createRoomModel({ widthFt: 16, depthFt: 12 }, true, 2);

  assert.equal(room.getObjectByName('room-wall-2').material.color.getHex(), 0xf3b544);
  assert.equal(room.getObjectByName('room-wall-1').material.color.getHex(), 0xf1efed);
});

test('all walls are translucent at low angles and solid in top view', () => {
  const angledRoom = createRoomModel({ widthFt: 16, depthFt: 12 });
  const topRoom = createRoomModel({ widthFt: 16, depthFt: 12 }, false, null, true);

  assert.ok(angledRoom.children.filter((child) => child.userData.isRoomWall)
    .every((wall) => wall.material.transparent && wall.material.opacity === 0.42));
  assert.ok(topRoom.children.filter((child) => child.userData.isRoomWall)
    .every((wall) => !wall.material.transparent && wall.material.opacity === 1));
});

test('wall picking ignores joint handles and targets the wall segment', () => {
  const room = createRoomModel({ widthFt: 16, depthFt: 12 }, true);
  const joint = room.getObjectByName('room-wall-joint-0');
  const wall = room.getObjectByName('room-wall-0');
  const scene = Object.create(RoomScene.prototype);
  scene.roomGroup = room;
  scene.wallEditing = true;
  scene.setRayFromClient = () => {};
  scene.raycaster = {
    intersectObjects: (objects) => objects.includes(joint)
      ? [{ object: joint }]
      : [{ object: wall }],
  };

  assert.equal(scene.wallAt(10, 10), null);
  scene.raycaster.intersectObjects = (objects) => objects.includes(joint) ? [] : [{ object: wall }];
  assert.equal(scene.wallAt(10, 10), 0);
});

test('room model triangulates a split-wall outline into a non-rectangular floor', () => {
  const room = createRoomModel({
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
  }, true);

  assert.ok(room.getObjectByName('room-floor').geometry instanceof THREE.ShapeGeometry);
  assert.equal(room.userData.outline.length, 6);
  assert.equal(room.userData.wallCount, 6);
  assert.equal(room.children.filter((child) => child.userData.isRoomWall).length, 6);
});