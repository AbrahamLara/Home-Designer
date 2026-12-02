import * as THREE from 'three';
import { addBox, addCylinder, addSphere, material } from './three-helpers.js';

const tones = {
  sage: { main: 0x829985, light: 0xa8b7a4, dark: 0x617464 },
  clay: { main: 0xac775d, light: 0xc99576, dark: 0x835744 },
  oak: { main: 0xb8925e, light: 0xd3b27e, dark: 0x886844 },
  sand: { main: 0xb9aa89, light: 0xd5c9a9, dark: 0x92856b },
  blue: { main: 0x718991, light: 0x8fa5ad, dark: 0x526b73 },
};

const heights = { sofa: 32, chair: 34, 'coffee-table': 17, rug: 1, bed: 25, dresser: 35, 'dining-table': 30, bookcase: 78, plant: 44 };

function createSofa(group, width, depth, height, palette) {
  const upholstery = material(palette.main);
  const cushions = material(palette.light);
  const seams = material(palette.dark);
  const wood = material(0x72583e);
  const armWidth = Math.min(7, width * 0.16);
  addBox(group, width - 4, 10, depth * 0.78, 0, 6, depth * 0.1, upholstery);
  addBox(group, width - armWidth * 2 - 5, 4, depth * 0.58, 0, 13, depth * 0.16, cushions);
  addBox(group, width - 6, height - 13, Math.min(12, depth * 0.28), 0, height - (height - 13) / 2, -depth / 2 + Math.min(7, depth * 0.18), upholstery);
  for (const side of [-1, 1]) {
    addBox(group, armWidth, 15, depth * 0.78, side * (width / 2 - armWidth / 2), 9, depth * 0.08, upholstery);
    addBox(group, 3, 6, 3, side * (width / 2 - armWidth / 2), 3, depth * 0.32, wood);
  }
  for (const x of [-width * 0.24, width * 0.24]) {
    addBox(group, 3, 6, 3, x, 3, -depth * 0.32, wood);
  }
  addBox(group, 1, 3, depth * 0.5, 0, 13, depth * 0.18, seams);
}

export function createFurnitureModel(product) {
  const group = new THREE.Group();
  group.name = product.id;
  const width = product.widthIn;
  const depth = product.depthIn;
  const height = heights[product.id] ?? 30;
  const palette = tones[product.tone] ?? tones.oak;
  const main = material(palette.main);
  const light = material(palette.light);
  const dark = material(palette.dark);
  const wood = material(0x765d41);

  if (product.id === 'rug') {
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material(palette.main, { side: THREE.DoubleSide }));
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.35;
    surface.receiveShadow = true;
    group.add(surface);
    for (const edge of [-1, 1]) {
      addBox(group, width, 0.25, 1.2, 0, 0.52, edge * (depth / 2 - 0.8), light);
      addBox(group, 1.2, 0.25, depth - 2, edge * (width / 2 - 0.8), 0.52, 0, light);
    }
  } else if (product.id === 'sofa' || product.id === 'chair') {
    createSofa(group, width, depth, height, palette);
  } else if (product.id === 'coffee-table') {
    addBox(group, width, 3.5, depth, 0, 14, 0, light);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      addBox(group, 3, 13, 3, x * (width / 2 - 4), 6.5, z * (depth / 2 - 4), wood);
    }
  } else if (product.id === 'bed') {
    addBox(group, width + 4, 8, depth + 4, 0, 5, 0, dark);
    addBox(group, width - 3, 10, depth - 5, 0, 14, 2, light);
    addBox(group, width + 5, 25, 5, 0, 15, -depth / 2 + 2.5, main);
    for (const x of [-width * 0.23, width * 0.23]) {
      addBox(group, width * 0.36, 3, 13, x, 20, -depth * 0.34, material(0xf1eee6));
    }
    addBox(group, width - 8, 2, depth * 0.34, 0, 20, depth * 0.2, material(0x9caeb2));
  } else if (product.id === 'dresser') {
    addBox(group, width, height, depth, 0, height / 2, 0, main);
    for (let row = 0; row < 3; row += 1) {
      const y = height * (row + 0.5) / 3;
      addBox(group, width - 3, height / 3 - 1, 0.8, 0, y, depth / 2 + 0.45, light);
      for (const side of [-1, 1]) {
        addSphere(group, side * 4, y, depth / 2 + 1.1, [0.8, 0.8, 0.8], dark);
      }
    }
    addBox(group, width + 2, 2, depth + 2, 0, height + 1, 0, light);
  } else if (product.id === 'dining-table') {
    addBox(group, width, 3, depth, 0, 28, 0, light);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      addBox(group, 4, 27, 4, x * (width / 2 - 5), 13.5, z * (depth / 2 - 5), wood);
    }
  } else if (product.id === 'bookcase') {
    addBox(group, width - 2, height, 2, 0, height / 2, -depth / 2 + 1, dark);
    for (const x of [-1, 1]) addBox(group, 2, height, depth, x * (width / 2 - 1), height / 2, 0, main);
    for (let shelf = 1; shelf <= 5; shelf += 1) {
      const y = height * shelf / 6;
      addBox(group, width - 3, 2, depth - 2, 0, y, 0, light);
      for (let book = 0; book < 3; book += 1) {
        const bookWidth = Math.max(3, (width - 10) / 7);
        addBox(group, bookWidth, 8 + (book % 2) * 3, depth * 0.45, -width * 0.28 + book * bookWidth * 1.2, y + 5, depth * 0.06, material([0x718991, 0xac775d, 0x829985][book]));
      }
    }
  } else if (product.id === 'plant') {
    addCylinder(group, 6, 4.5, 12, 0, 6, 0, material(0xc17e5d), 18);
    addCylinder(group, 5.7, 5.7, 1, 0, 12.5, 0, material(0x594532), 18);
    addCylinder(group, 1, 1.5, 14, 0, 19, 0, material(0x587044), 8);
    const leaf = material(0x66805c);
    const leafPositions = [
      [-5, 25, 0], [5, 28, 1], [0, 31, -5], [2, 35, 4], [-4, 38, 2], [0, 41, -1],
    ];
    leafPositions.forEach(([x, y, z], index) => {
      addSphere(group, x, y, z, [2.4, 5 + index % 2, 2.4], index % 2 ? light : leaf);
    });
  } else {
    addBox(group, width, height, depth, 0, height / 2, 0, main);
  }

  group.userData.productId = product.id;
  return group;
}