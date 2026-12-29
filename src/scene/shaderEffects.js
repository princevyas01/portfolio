import * as THREE from 'three';

/**
 * Shared live uniforms driven every frame by createWorld.js (frozen under prefers-reduced-motion).
 * Every custom shader across the Sakura Isles references these exact uniform objects so lighting,
 * drifting cloud shadows, post-rain wetness, and water waves stay 100% synchronized with zero drift.
 */
export const SHARED_SHADER_UNIFORMS = {
  uTime: { value: 0 },
  uWaterTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.45, 0.28, -0.85).normalize() },
  uWetness: { value: 0.52 },
  uCloudShadowStrength: { value: 0.36 },
  uRainIntensity: { value: 1.0 }
};

export function syncSharedUniforms({ elapsed, sunDir, wetness, cloudStrength, rainIntensity } = {}) {
  if (typeof elapsed === 'number') {
    SHARED_SHADER_UNIFORMS.uTime.value = elapsed;
    SHARED_SHADER_UNIFORMS.uWaterTime.value = elapsed;
  }
  if (sunDir) {
    SHARED_SHADER_UNIFORMS.uSunDir.value.copy(sunDir).normalize();
  }
  if (typeof wetness === 'number') {
    SHARED_SHADER_UNIFORMS.uWetness.value = wetness;
  }
  if (typeof cloudStrength === 'number') {
    SHARED_SHADER_UNIFORMS.uCloudShadowStrength.value = cloudStrength;
  }
  if (typeof rainIntensity === 'number') {
    SHARED_SHADER_UNIFORMS.uRainIntensity.value = rainIntensity;
  }
}

/**
 * Shared analytical wave displacement matched identically between GLSL water shaders and JS lily-pad bobbing.
 * Returns vertical height offset in world units at (wx, wz, t).
 */
export function sampleWaterWaveHeight(wx, wz, t) {
  let h = 0;
  h += Math.sin(wx * 1.15 + wz * 0.65 + t * 1.95) * 0.032;
  h += Math.sin(wx * -0.85 + wz * 1.38 - t * 1.55) * 0.024;
  h += Math.sin(wx * 2.1 - wz * 1.4 + t * 2.65) * 0.011;
  // Gentle radial ripple swell from upper waterfall plunge (-1.6, -5.2)
  const d1 = Math.hypot(wx + 1.6, wz + 5.2);
  h += Math.sin(d1 * 3.4 - t * 4.2) * 0.028 * Math.exp(-d1 * 0.24);
  // Secondary swell from cascade plunge (6.2, -7.2)
  const d2 = Math.hypot(wx - 6.2, wz + 7.2);
  h += Math.sin(d2 * 3.8 - t * 4.6) * 0.022 * Math.exp(-d2 * 0.28);
  return h;
}

export const GLSL_NOISE_LIB = /* glsl */ `
float seHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float seNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(seHash(i), seHash(i + vec2(1.0, 0.0)), u.x),
    mix(seHash(i + vec2(0.0, 1.0)), seHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float seFbm(vec2 p) {
  float v = 0.0;
  v += 0.54 * seNoise(p);
  v += 0.30 * seNoise(p * 2.07 + vec2(13.1, 7.7));
  v += 0.16 * seNoise(p * 4.11 - vec2(5.4, 19.3));
  return v;
}
/**
 * Soft drifting cloud shadow gobo projected along -uSunDir so sunlit pools sweep cleanly
 * across terrain, cliffs, architecture, sakura blossoms, grass, and balloon silk.
 */
float seCloudShadow(vec3 worldPos, vec3 sunDir, float t, float strength) {
  float invY = 1.0 / max(0.22, sunDir.y);
  vec2 proj = worldPos.xz - sunDir.xz * (worldPos.y * min(invY, 3.2));
  vec2 driftA = proj * 0.036 + vec2(t * 0.042, t * 0.024);
  vec2 driftB = proj * 0.072 + vec2(-t * 0.026, t * 0.033);
  float c = seNoise(driftA) * 0.65 + seNoise(driftB) * 0.35;
  float mask = smoothstep(0.32, 0.72, c);
  return mix(1.0 - strength, 1.0 + strength * 0.18, mask);
}
/**
 * Dancing dual-layer underwater caustic filaments (sharp bright ridges without expensive Voronoi loops).
 */
float seCaustics(vec2 xz, float t) {
  vec2 p1 = xz * 0.85 + vec2(t * 0.34, -t * 0.22);
  vec2 p2 = mat2(0.76, -0.65, 0.65, 0.76) * (xz * 1.12) + vec2(-t * 0.28, t * 0.31);
  float w1 = abs(sin(p1.x * 2.4 + seNoise(p1 * 1.4) * 3.1) + cos(p1.y * 2.6 - seNoise(p1 * 1.1) * 2.8));
  float w2 = abs(sin(p2.x * 2.2 - seNoise(p2 * 1.3) * 2.9) + cos(p2.y * 2.5 + seNoise(p2 * 1.2) * 3.0));
  float f = 1.0 - clamp(min(w1, w2) * 0.62, 0.0, 1.0);
  return pow(f, 3.4);
}
`;

export const GLSL_WATER_WAVE_LIB = /* glsl */ `
float seWaterWave(vec2 xz, float t) {
  float h = 0.0;
  h += sin(xz.x * 1.15 + xz.y * 0.65 + t * 1.95) * 0.032;
  h += sin(xz.x * -0.85 + xz.y * 1.38 - t * 1.55) * 0.024;
  h += sin(xz.x * 2.10 - xz.y * 1.40 + t * 2.65) * 0.011;
  float d1 = length(xz - vec2(-1.6, -5.2));
  h += sin(d1 * 3.4 - t * 4.2) * 0.028 * exp(-d1 * 0.24);
  float d2 = length(xz - vec2(6.2, -7.2));
  h += sin(d2 * 3.8 - t * 4.6) * 0.022 * exp(-d2 * 0.28);
  return h;
}
`;

function buildSafeChain(mat, key, patchFn) {
  const prev = mat.onBeforeCompile;
  const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev && prev !== THREE.Material.prototype.onBeforeCompile) {
      prev(shader, renderer);
    }
    patchFn(shader);
  };
  mat.customProgramCacheKey = () => `${prevKey}|${key}`;
  mat.userData.shaderUniforms = true;
  mat.needsUpdate = true;
}

/**
 * Attach cohesive world-space cloud shadows, optional rain wetness/puddles/ripple glint,
 * optional golden backlit rim, optional shoreline caustics, and optional vertex wind sway.
 * Also supports safely chaining onto materials that already have custom onBeforeCompile hooks.
 */
export function attachAtmosphericShader(material, {
  key = 'atmo',
  cloudStrength = 1.0,
  wetnessScale = 0.0,
  puddles = false,
  causticsNearWater = false,
  waterY = 0.22,
  windAmp = 0.0,
  windFreq = 1.35,
  windHeightBase = 0.0,
  windHeightSpan = 2.0,
  backlightColor = null,
  backlightStrength = 0.0,
  submergedCaustics = false
} = {}) {
  const tag = `${key}-cs${cloudStrength.toFixed(1)}-w${wetnessScale.toFixed(1)}-p${puddles ? 1 : 0}-cw${causticsNearWater ? 1 : 0}-sc${submergedCaustics ? 1 : 0}-wa${windAmp.toFixed(2)}-bl${backlightStrength.toFixed(2)}`;
  const hasWind = windAmp > 0.0001;

  buildSafeChain(material, `se-atmo-v1-${tag}`, (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.uniforms.uSeSunDir = SHARED_SHADER_UNIFORMS.uSunDir;
    shader.uniforms.uSeWetness = SHARED_SHADER_UNIFORMS.uWetness;
    shader.uniforms.uSeCloudStrength = SHARED_SHADER_UNIFORMS.uCloudShadowStrength;
    shader.uniforms.uSeRainIntensity = SHARED_SHADER_UNIFORMS.uRainIntensity;

    // --- Vertex Shader ---
    let vCommon = `
      uniform float uSeTime;
      uniform vec3 uSeSunDir;
      varying vec3 vSeWorldPos;
      varying vec3 vSeWorldNorm;
    `;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vCommon}`);

    if (hasWind) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 _seInstP = vec3(0.0);
        #ifdef USE_INSTANCING
          _seInstP = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float _seH = clamp((position.y - ${windHeightBase.toFixed(3)}) / max(0.05, ${windHeightSpan.toFixed(3)}), 0.0, 1.0);
        float _sePhase = _seInstP.x * 0.45 + _seInstP.z * 0.35 + position.x * 0.18 + position.z * 0.14;
        float _seGust = sin(uSeTime * ${(windFreq * 0.52).toFixed(3)} + _sePhase * 0.65);
        float _seFlut = sin(uSeTime * ${windFreq.toFixed(3)} + _sePhase * 2.1 + position.y * 0.65) * 0.38;
        float _seW = (_seGust + _seFlut) * ${windAmp.toFixed(4)} * _seH * _seH;
        transformed.x += _seW;
        transformed.z += _seW * 0.58;
        transformed.y -= abs(_seW) * 0.18;`
      );
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 _seWp = vec4(transformed, 1.0);
      mat3 _seNM = mat3(modelMatrix);
      #ifdef USE_INSTANCING
        _seWp = instanceMatrix * _seWp;
        _seNM = _seNM * mat3(instanceMatrix);
      #endif
      _seWp = modelMatrix * _seWp;
      vSeWorldPos = _seWp.xyz;
      vec3 _seObjN = normalize(objectNormal);
      vSeWorldNorm = normalize(_seNM * _seObjN);`
    );

    // --- Fragment Shader ---
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uSeTime;
      uniform vec3 uSeSunDir;
      uniform float uSeWetness;
      uniform float uSeCloudStrength;
      uniform float uSeRainIntensity;
      varying vec3 vSeWorldPos;
      varying vec3 vSeWorldNorm;
      ${GLSL_NOISE_LIB}`
    );

    let mapPatch = `
      float _seCloud = seCloudShadow(vSeWorldPos, uSeSunDir, uSeTime, uSeCloudStrength * ${cloudStrength.toFixed(3)});
      diffuseColor.rgb *= _seCloud;
    `;
    if (wetnessScale > 0.001) {
      mapPatch += `
      float _seUp = smoothstep(0.15, 0.85, normalize(vSeWorldNorm).y);
      float _seWetAmt = clamp(uSeWetness * ${wetnessScale.toFixed(3)} * (0.28 + 0.72 * _seUp), 0.0, 0.92);
      `;
      if (puddles) {
        mapPatch += `
        float _sePudN = seFbm(vSeWorldPos.xz * 0.22 + vec2(3.1, -1.7));
        float _sePud = smoothstep(0.56, 0.74, _sePudN) * _seUp * uSeWetness;
        _seWetAmt = max(_seWetAmt, _sePud * 0.95);
        `;
      }
      mapPatch += `diffuseColor.rgb *= mix(1.0, 0.72, _seWetAmt * 0.65);`;
    }
    if (causticsNearWater) {
      mapPatch += `
      float _seShoreDist = length((vSeWorldPos.xz - vec2(3.2, -3.4)) / vec2(6.6, 5.1));
      float _seSubm = (1.0 - smoothstep(${(waterY - 0.02).toFixed(3)}, ${(waterY + 0.55).toFixed(3)}, vSeWorldPos.y)) * smoothstep(1.25, 0.75, _seShoreDist);
      float _seDamp = (1.0 - smoothstep(${(waterY + 0.04).toFixed(3)}, ${(waterY + 0.72).toFixed(3)}, vSeWorldPos.y)) * smoothstep(1.25, 0.82, _seShoreDist);
      diffuseColor.rgb *= mix(1.0, 0.58, _seDamp);
      if (_seSubm > 0.01) {
        float _seCaust = seCaustics(vSeWorldPos.xz, uSeTime) * _seSubm * smoothstep(0.0, 0.7, normalize(vSeWorldNorm).y);
        diffuseColor.rgb += vec3(0.46, 0.74, 0.80) * _seCaust * 0.78 * _seCloud;
      }
      `;
    }
    if (submergedCaustics) {
      mapPatch += `
      float _seSubU = smoothstep(-0.2, 0.75, normalize(vSeWorldNorm).y);
      float _seCst = seCaustics(vSeWorldPos.xz, uSeTime) * _seSubU;
      diffuseColor.rgb += vec3(0.42, 0.78, 0.84) * _seCst * 0.92 * _seCloud;
      `;
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>\n${mapPatch}`
    );

    if (wetnessScale > 0.001) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float _seRUp = smoothstep(0.15, 0.85, normalize(vSeWorldNorm).y);
        float _seRWet = clamp(uSeWetness * ${wetnessScale.toFixed(3)} * (0.28 + 0.72 * _seRUp), 0.0, 0.92);
        ${puddles ? 'float _seRPud = smoothstep(0.56, 0.74, seFbm(vSeWorldPos.xz * 0.22 + vec2(3.1, -1.7))) * _seRUp * uSeWetness; _seRWet = max(_seRWet, _seRPud * 0.98);' : ''}
        roughnessFactor = mix(roughnessFactor, ${puddles ? '0.13' : '0.20'}, _seRWet * 0.78);`
      );
      if (puddles) {
        // Subtle animated raindrop ring glints inside wet puddles!
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (uSeRainIntensity > 0.05) {
            float _pGlintUp = smoothstep(0.65, 0.95, normalize(vSeWorldNorm).y);
            float _pGlintMask = smoothstep(0.58, 0.74, seFbm(vSeWorldPos.xz * 0.22 + vec2(3.1, -1.7))) * _pGlintUp * uSeWetness * uSeRainIntensity;
            if (_pGlintMask > 0.02) {
              vec2 _rc = floor(vSeWorldPos.xz * 1.45);
              vec2 _rf = fract(vSeWorldPos.xz * 1.45) - 0.5;
              float _rh = seHash(_rc);
              float _rl = fract(uSeTime * (0.9 + _rh * 0.4) + _rh);
              float _rr = smoothstep(0.055, 0.0, abs(length(_rf) - _rl * 0.44)) * (1.0 - _rl);
              totalEmissiveRadiance += vec3(0.52, 0.56, 0.62) * _rr * _pGlintMask * 0.55;
            }
          }`
        );
      }
    }

    if (backlightColor && backlightStrength > 0.001) {
      const c = new THREE.Color(backlightColor);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 _seVDir = normalize(vViewPosition);
        vec3 _seSunV = normalize(mat3(viewMatrix) * uSeSunDir);
        float _seBack = pow(clamp(dot(_seVDir, -_seSunV), 0.0, 1.0), 2.8);
        float _seFres = pow(1.0 - max(dot(_seVDir, normalize(normal)), 0.0), 2.6);
        float _seRim = clamp(_seBack * 0.75 + _seFres * 0.45, 0.0, 1.0);
        float _seCloudRim = seCloudShadow(vSeWorldPos, uSeSunDir, uSeTime, uSeCloudStrength);
        totalEmissiveRadiance += vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) * _seRim * ${backlightStrength.toFixed(3)} * _seCloudRim;`
      );
    }
  });

  if (hasWind) {
    material.userData.windUniforms = SHARED_SHADER_UNIFORMS;
  }
  return material;
}

/**
 * Matching animated MeshDepthMaterial so wind-swaying alpha-card canopies cast live moving shadows!
 */
export function createWindDepthMaterial(tex, {
  alphaTest = 0.45,
  windAmp = 0.12,
  windFreq = 1.35,
  windHeightBase = 0.0,
  windHeightSpan = 2.0,
  key = 'wind-depth'
} = {}) {
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest,
    side: THREE.DoubleSide
  });
  depthMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSeTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 _seInstP = vec3(0.0);
        #ifdef USE_INSTANCING
          _seInstP = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float _seH = clamp((position.y - ${windHeightBase.toFixed(3)}) / max(0.05, ${windHeightSpan.toFixed(3)}), 0.0, 1.0);
        float _sePhase = _seInstP.x * 0.45 + _seInstP.z * 0.35 + position.x * 0.18 + position.z * 0.14;
        float _seGust = sin(uSeTime * ${(windFreq * 0.52).toFixed(3)} + _sePhase * 0.65);
        float _seFlut = sin(uSeTime * ${windFreq.toFixed(3)} + _sePhase * 2.1 + position.y * 0.65) * 0.38;
        float _seW = (_seGust + _seFlut) * ${windAmp.toFixed(4)} * _seH * _seH;
        transformed.x += _seW;
        transformed.z += _seW * 0.58;
        transformed.y -= abs(_seW) * 0.18;`
      );
  };
  depthMat.customProgramCacheKey = () => `se-wind-depth-${key}-${windAmp.toFixed(3)}`;
  return depthMat;
}

/**
 * Organic candle / lantern / shoji breathing flicker shader (emissive modulation + warm drift).
 */
export function attachFlickerEmissiveShader(material, {
  key = 'flicker',
  speed = 4.2,
  amp = 0.16,
  phaseOffset = 0.0
} = {}) {
  buildSafeChain(material, `se-flicker-${key}-${speed.toFixed(1)}`, (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlkPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFlkPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSeTime;\nvarying vec3 vFlkPos;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float _fp = ${phaseOffset.toFixed(2)} + vFlkPos.x * 0.73 + vFlkPos.z * 0.91;
        float _flk = 1.0 + (sin(uSeTime * ${speed.toFixed(2)} + _fp) * 0.6 + sin(uSeTime * ${(speed * 2.37).toFixed(2)} + _fp * 1.9) * 0.4) * ${amp.toFixed(3)};
        totalEmissiveRadiance *= _flk;`
      );
  });
  return material;
}

/**
 * Iridescent animated crystal energy shader (stays safely below harsh bloom washout).
 */
export function attachCrystalShader(material) {
  buildSafeChain(material, 'se-crystal-irid-v1', (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCryWorldPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCryWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSeTime;\nvarying vec3 vCryWorldPos;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 _cv = normalize(vViewPosition);
        float _cf = pow(1.0 - max(dot(_cv, normalize(normal)), 0.0), 2.4);
        float _cp = 0.72 + 0.28 * sin(uSeTime * 1.85 + vCryWorldPos.x * 2.1 + vCryWorldPos.y * 1.6);
        vec3 _cirid = mix(vec3(0.42, 0.22, 0.78), vec3(0.42, 0.78, 0.95), 0.5 + 0.5 * sin(uSeTime * 0.9 + _cf * 4.0));
        totalEmissiveRadiance = totalEmissiveRadiance * _cp + _cirid * _cf * 0.65;`
      );
  });
  return material;
}

/**
 * Heated animated flame shader (scrolling turbulent licks + golden core) for campfire / sword ember pit.
 */
export function createAnimatedFlameMaterial({ inner = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: SHARED_SHADER_UNIFORMS.uTime,
      uInner: { value: inner ? 1.0 : 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uInner;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float sway = sin(uTime * (uInner > 0.5 ? 11.2 : 8.4) - h * 5.0) * 0.14 * h;
        p.x += sway;
        p.z += cos(uTime * 9.5 - h * 4.2) * 0.09 * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uInner;
      varying vec2 vUv;
      ${GLSL_NOISE_LIB}
      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float n = seFbm(vec2(vUv.x * 5.0, h * 3.8 - uTime * (uInner > 0.5 ? 6.5 : 4.8)));
        float alpha = smoothstep(0.0, 0.25, h) * (1.0 - smoothstep(0.32, 0.98, h + (n - 0.5) * 0.45));
        vec3 outerC = mix(vec3(1.15, 0.34, 0.08), vec3(1.45, 0.85, 0.22), 1.0 - h);
        vec3 innerC = mix(vec3(1.55, 1.15, 0.42), vec3(1.85, 1.55, 0.82), 1.0 - h);
        vec3 col = mix(outerC, innerC, uInner * 0.85 + smoothstep(0.45, 0.85, n) * 0.35);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col * alpha, alpha * 0.92);
      }
    `
  });
}

/**
 * Animated glowing ember-pit shader for the Twisted Sword courtyard.
 */
export function attachEmberPitShader(material) {
  buildSafeChain(material, 'se-ember-pit-v1', (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEmbUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmbUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSeTime;\nvarying vec2 vEmbUv;\n' + GLSL_NOISE_LIB)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float _eHeat = seFbm(vEmbUv * 8.0 + vec2(uSeTime * 0.35, -uSeTime * 0.28));
        float _ePulse = 0.72 + 0.52 * smoothstep(0.28, 0.82, _eHeat) + 0.14 * sin(uSeTime * 3.1);
        totalEmissiveRadiance *= _ePulse;`
      );
  });
  return material;
}

/**
 * Subtle heat-shimmer steel sheen for the hero Twisted Blade.
 */
export function attachSwordBladeShader(material) {
  buildSafeChain(material, 'se-sword-blade-v1', (shader) => {
    shader.uniforms.uSeTime = SHARED_SHADER_UNIFORMS.uTime;
    shader.uniforms.uSeSunDir = SHARED_SHADER_UNIFORMS.uSunDir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSwLocalPos;\nvarying vec3 vSwWorldPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSwLocalPos = position;\nvSwWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSeTime;\nuniform vec3 uSeSunDir;\nvarying vec3 vSwLocalPos;\nvarying vec3 vSwWorldPos;\n' + GLSL_NOISE_LIB)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float _swWave = smoothstep(0.2, 1.0, sin(vSwLocalPos.y * 5.2 - uSeTime * 2.8) * 0.5 + 0.5);
        float _swBaseHeat = 1.0 - smoothstep(0.0, 2.2, vSwLocalPos.y);
        float _swFres = pow(1.0 - max(dot(normalize(vViewPosition), normalize(normal)), 0.0), 2.8);
        totalEmissiveRadiance += vec3(0.95, 0.34, 0.12) * (_swBaseHeat * 0.42 + _swWave * 0.16) + vec3(0.85, 0.62, 0.45) * _swFres * 0.35;`
      );
  });
  return material;
}
