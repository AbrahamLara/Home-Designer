import * as THREE from 'three';
import { getOrientedSize } from '../../core/planner.js';
import { clamp } from '../../utils/math.js';
import { createFurnitureModel } from './furniture-models.js';
import { createRoomModel, ROOM_HEIGHT } from './room-model.js';
import { createSelectionFootprint, disposeObject, setModelOpacity } from './three-helpers.js';

export { createFurnitureModel, createRoomModel };

export class RoomScene {
  constructor(canvas, getProduct) {
    this.canvas = canvas;
    this.getProduct = getProduct;
    this.view = { azimuth: 0.68, elevation: 0.48, zoom: 1 };
    this.layout = null;
    this.roomGroup = null;
    this.roomSignature = null;
    this.wallEditing = false;
    this.hoveredWallIndex = null;
    this.furniture = new Map();
    this.raycaster = new THREE.Raycaster();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8d9d7);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene.add(new THREE.HemisphereLight(0xfffaf2, 0x827362, 2.1));
    this.sun = new THREE.DirectionalLight(0xfff3df, 3.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 800;
    this.sun.shadow.bias = -0.0002;
    this.scene.add(this.sun, this.sun.target);
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  updateCamera(room) {
    const width = room.widthFt * 12;
    const depth = room.depthFt * 12;
    const target = new THREE.Vector3(width / 2, 19, depth / 2);
    const distance = Math.hypot(width, depth) * 2.05 / this.view.zoom;
    const horizontal = Math.cos(this.view.elevation) * distance;
    this.camera.position.set(
      target.x + Math.sin(this.view.azimuth) * horizontal,
      target.y + Math.sin(this.view.elevation) * distance,
      target.z + Math.cos(this.view.azimuth) * horizontal,
    );
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    this.sun.position.set(width * 0.72, ROOM_HEIGHT * 3, depth * 0.8);
    this.sun.target.position.set(width / 2, 0, depth / 2);
    this.sun.target.updateMatrixWorld();
    this.sun.shadow.camera.left = -width;
    this.sun.shadow.camera.right = width;
    this.sun.shadow.camera.top = depth;
    this.sun.shadow.camera.bottom = -depth;
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  updateRoom(room) {
    const width = room.widthFt * 12;
    const depth = room.depthFt * 12;
    const outlineSignature = JSON.stringify(room.outline ?? []);
    const wallsOpaque = this.view.elevation > 1.2;
    const signature = `${width}:${depth}:${this.wallEditing}:${wallsOpaque}:${outlineSignature}`;
    if (signature === this.roomSignature) return;
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      disposeObject(this.roomGroup);
    }
    this.roomGroup = createRoomModel(room, this.wallEditing, this.hoveredWallIndex, wallsOpaque);
    this.roomSignature = signature;
    this.scene.add(this.roomGroup);
  }

  updateFurniture(layout, draggingItemId) {
    const currentIds = new Set(layout.items.map((item) => item.id));
    for (const [itemId, entry] of this.furniture) {
      if (currentIds.has(itemId)) continue;
      this.scene.remove(entry.root);
      disposeObject(entry.root);
      this.furniture.delete(itemId);
    }

    for (const item of layout.items) {
      const product = this.getProduct(item.productId);
      if (!product) continue;
      let entry = this.furniture.get(item.id);
      if (!entry || entry.productId !== product.id) {
        if (entry) {
          this.scene.remove(entry.root);
          disposeObject(entry.root);
        }
        const root = new THREE.Group();
        root.userData.itemId = item.id;
        const model = createFurnitureModel(product);
        model.userData.itemId = item.id;
        root.add(model, createSelectionFootprint(product.widthIn, product.depthIn));
        entry = { root, model, productId: product.id };
        this.furniture.set(item.id, entry);
        this.scene.add(root);
      }

      const { widthIn, depthIn } = getOrientedSize(product, item.rotation);
      entry.root.position.set(item.x + widthIn / 2, 0, item.y + depthIn / 2);
      entry.root.rotation.y = item.rotation === 90 ? Math.PI / 2 : 0;
      entry.root.children[1].visible = item.id === layout.selectedId;
      setModelOpacity(entry.model, item.id === draggingItemId);
    }
  }

  /** @param {string | null} [draggingItemId=null] */
  render(layout, draggingItemId = null) {
    this.layout = layout;
    this.resize();
    this.updateCamera(layout.room);
    this.updateRoom(layout.room);
    this.updateFurniture(layout, draggingItemId);
    this.renderer.render(this.scene, this.camera);
  }

  setRayFromClient(clientX, clientY) {
    const bounds = this.canvas.getBoundingClientRect();
    const point = new THREE.Vector2(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      -((clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(point, this.camera);
  }

  floorPoint(clientX, clientY) {
    this.setRayFromClient(clientX, clientY);
    const point = this.raycaster.ray.intersectPlane(this.floorPlane, new THREE.Vector3());
    return point ? { x: point.x, z: point.z } : null;
  }

  hitTest(clientX, clientY) {
    this.setRayFromClient(clientX, clientY);
    const roots = [...this.furniture.values()].map(({ root }) => root);
    const intersections = this.raycaster.intersectObjects(roots, true);
    for (const intersection of intersections) {
      let object = intersection.object;
      while (object && !object.userData.itemId) object = object.parent;
      if (object?.userData.itemId) return object.userData.itemId;
    }
    return null;
  }

  wallAt(clientX, clientY) {
    if (!this.roomGroup || !this.wallEditing) return null;
    this.setRayFromClient(clientX, clientY);
    const joints = this.roomGroup.children.filter((child) => child.userData.isRoomJoint);
    if (this.raycaster.intersectObjects(joints, false).length) return null;
    const walls = this.roomGroup.children.filter((child) => child.userData.isRoomWall);
    const intersection = this.raycaster.intersectObjects(walls, false)[0];
    return intersection ? intersection.object.userData.wallIndex : null;
  }

  setHoveredWall(wallIndex) {
    if (this.hoveredWallIndex === wallIndex) return;
    this.hoveredWallIndex = wallIndex;
    this.roomGroup?.children.forEach((child) => {
      if (!child.userData.isRoomWall) return;
      child.material.color.setHex(child.userData.wallIndex === wallIndex ? 0xf3b544 : child.userData.baseColor);
    });
    this.renderer.render(this.scene, this.camera);
  }

  setWallEditing(enabled) {
    this.wallEditing = enabled;
    if (!enabled) this.setHoveredWall(null);
    if (this.layout) this.render(this.layout);
  }

  orbit(deltaX, deltaY) {
    this.view.azimuth -= deltaX * 0.008;
    this.view.elevation = clamp(this.view.elevation + deltaY * 0.006, 0.16, 1.48);
    if (this.layout) this.render(this.layout);
  }

  zoom(factor) {
    this.view.zoom = clamp(this.view.zoom * factor, 0.55, 2.4);
    if (this.layout) this.render(this.layout);
  }

  setPreset(preset) {
    if (preset === 'top') this.view = { ...this.view, azimuth: 0.68, elevation: 1.43 };
    else if (preset === 'side') this.view = { ...this.view, azimuth: 1.57, elevation: 0.34 };
    else this.view = { azimuth: 0.68, elevation: 0.48, zoom: 1 };
    if (this.layout) this.render(this.layout);
  }

  dispose() {
    for (const child of [...this.scene.children]) {
      this.scene.remove(child);
      disposeObject(child);
    }
    this.furniture.clear();
    this.roomGroup = null;
    this.renderer.dispose();
  }
}