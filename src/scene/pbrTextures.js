import * as THREE from 'three';

const DEFAULT_ANISOTROPY = 8;

function configureTex(tex, { isColor = false, repeatX = 1, repeatY = 1, wrap = THREE.RepeatWrapping, anisotropy = DEFAULT_ANISOTROPY } = {}) {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (tex.image) tex.needsUpdate = true;
  return tex;
}

/**
 * Load a Poly Haven CC0 PBR texture trio from public/textures/<name>/
 * Enforces Spec §1D: diff = SRGBColorSpace, nor_gl & rough = NoColorSpace, anisotropy = 8.
 */
export function loadPbrSet(name, { repeatX = 1, repeatY = 1, manager, anisotropy = DEFAULT_ANISOTROPY } = {}) {
  const loader = new THREE.TextureLoader(manager);
  const base = `./textures/${name}`;

  const map = configureTex(loader.load(`${base}/diff.jpg`), { isColor: true, repeatX, repeatY, anisotropy });
  const normalMap = configureTex(loader.load(`${base}/nor_gl.jpg`), { isColor: false, repeatX, repeatY, anisotropy });
  const roughnessMap = configureTex(loader.load(`${base}/rough.jpg`), { isColor: false, repeatX, repeatY, anisotropy });

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    }
  };
}

export function createPbrAssets(manager) {
  return {
    cliff: loadPbrSet('cliff', { repeatX: 1, repeatY: 1, manager }),
    ground: loadPbrSet('ground', { repeatX: 6, repeatY: 6, manager }),
    bark: loadPbrSet('bark', { repeatX: 1, repeatY: 2.5, manager }),
    wood: loadPbrSet('wood', { repeatX: 1, repeatY: 1, manager }),
    roof: loadPbrSet('roof', { repeatX: 2.5, repeatY: 1.5, manager }),
    balloonFabric: loadPbrSet('balloon_fabric', { repeatX: 4, repeatY: 2, manager }),
    rope: loadPbrSet('rope', { repeatX: 1, repeatY: 12, manager }),
    stone: loadPbrSet('stone', { repeatX: 1.5, repeatY: 1.5, manager }),
    dispose() {
      this.cliff.dispose();
      this.ground.dispose();
      this.bark.dispose();
      this.wood.dispose();
      this.roof.dispose();
      this.balloonFabric.dispose();
      this.rope.dispose();
      this.stone.dispose();
    }
  };
}
