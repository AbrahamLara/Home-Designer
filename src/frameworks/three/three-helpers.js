import * as THREE from 'three';

export function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...options });
}

export function addBox(parent, width, height, depth, x, y, z, surface) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addCylinder(parent, topRadius, bottomRadius, height, x, y, z, surface, segments = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments), surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addSphere(parent, x, y, z, scale, surface) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), surface);
  mesh.position.set(x, y, z);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createSelectionFootprint(width, depth) {
  const group = new THREE.Group();
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ color: 0x8eaa7a, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  );
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.14;
  fill.userData.isSelection = true;
  group.add(fill);

  const points = [
    new THREE.Vector3(-width / 2, 0.2, -depth / 2),
    new THREE.Vector3(width / 2, 0.2, -depth / 2),
    new THREE.Vector3(width / 2, 0.2, depth / 2),
    new THREE.Vector3(-width / 2, 0.2, depth / 2),
  ];
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0x547653, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  outline.userData.isSelection = true;
  group.add(outline);
  return group;
}

export function disposeObject(object) {
  object.traverse((child) => {
    child.geometry?.dispose();
    if (Array.isArray(child.material)) child.material.forEach((entry) => entry.dispose());
    else child.material?.dispose();
  });
}

export function setModelOpacity(group, isDragging) {
  group.traverse((child) => {
    if (!child.isMesh || child.userData.isSelection) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const entry of materials) {
      const transparent = isDragging;
      if (entry.transparent !== transparent || entry.opacity !== (isDragging ? 0.48 : 1)) {
        entry.transparent = transparent;
        entry.opacity = isDragging ? 0.48 : 1;
        entry.depthWrite = !isDragging;
        entry.needsUpdate = true;
      }
    }
  });
}