import * as THREE from 'three';

// Atmospheric twilight-sunset sky dome matching Image 3:
// slate-taupe upper sky with warm luminous amber-peach sunset bloom behind the right side of the island.
export function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(420, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#23272f') },
      uMidColor: { value: new THREE.Color('#6f6559') },
      uHorizonColor: { value: new THREE.Color('#8e7b64') },
      uLowMistColor: { value: new THREE.Color('#5a534a') },
      uSunColor: { value: new THREE.Color('#ff8e42') },
      uSunCoreColor: { value: new THREE.Color('#ffd39b') },
      uSunDir: { value: new THREE.Vector3(0.46, 0.04, -0.88).normalize() },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uLowMistColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunCoreColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;

        // Vertical dusk gradient from dark slate top to warm hazy taupe horizon.
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(-0.02, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.18, 0.85, h));
        col = mix(uLowMistColor, col, smoothstep(-0.35, 0.03, h));

        // Soft warm hazy sunset glow behind the right side of the floating island.
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float wideGlow = pow(sunDot, 3.2) * 0.58;
        float midGlow = pow(sunDot, 12.0) * 0.65;
        float coreGlow = pow(sunDot, 68.0) * 0.9;
        col += uSunColor * (wideGlow + midGlow * 0.65);
        col += uSunCoreColor * coreGlow * 0.8;

        // Soft drifting misty horizon cloud bands.
        float bandUv = d.x * 2.8 + d.z * 2.1 + uTime * 0.008;
        float band = noise(vec2(bandUv, h * 9.0 + 2.0));
        float lowLayer = smoothstep(-0.26, -0.02, h) * (1.0 - smoothstep(-0.02, 0.2, h));
        col += vec3(0.12, 0.10, 0.08) * band * lowLayer * 0.65;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

// Stylized painterly ribbon waterfall shader (exact Image 3 cerulean blue + white vertical foam streaks & dashes!).
export function createWaterfallMaterial(tint = '#5eaad6', foam = '#eaf7ff') {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uDeep: { value: new THREE.Color('#2f78aa') },
      uFoam: { value: new THREE.Color(foam) },
      uOpacity: { value: 0.96 }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float edge = sin(uv.y * 10.0 + uTime * 3.8) * 0.04;
        // Gentle billowing ribbon curve outward from the lip.
        float bend = sin(uv.y * 3.14159) * 0.16;
        p.z += bend + edge * (1.0 - uv.y * 0.5);
        vWave = edge;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTint;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(float n) { return fract(sin(n) * 43758.5453123); }

      void main() {
        // Stylized downward flowing cel bands & white droplet dashes (matching Image 3!).
        float edgeMask = smoothstep(0.0, 0.09, vUv.x) * (1.0 - smoothstep(0.91, 1.0, vUv.x));
        float flow = vUv.y * 3.6 + uTime * 0.92;
        float colIdx = floor(vUv.x * 11.0);
        float colOff = hash(colIdx * 17.3);
        float colLocal = fract(vUv.x * 11.0);

        // Crisp stylized vertical light/deep blue stripes.
        float stripe = smoothstep(0.18, 0.25, colLocal) * (1.0 - smoothstep(0.75, 0.82, colLocal));
        float dashPhase = fract(vUv.y * (2.6 + colOff * 1.4) + uTime * (0.85 + colOff * 0.45) + colOff);
        float whiteDash = smoothstep(0.12, 0.22, dashPhase) * (1.0 - smoothstep(0.45, 0.56, dashPhase)) * stripe;
        float secondaryDash = smoothstep(0.68, 0.74, dashPhase) * (1.0 - smoothstep(0.84, 0.90, dashPhase)) * smoothstep(0.32, 0.42, colLocal) * (1.0 - smoothstep(0.60, 0.68, colLocal));

        // Bright white lip crest at top of waterfall and frothy splash near bottom.
        float crest = smoothstep(0.88, 0.98, vUv.y + sin(vUv.x * 24.0 + uTime * 3.0) * 0.02);
        float bottomFade = smoothstep(0.0, 0.12, vUv.y);
        float bottomFoam = (1.0 - smoothstep(0.02, 0.16, vUv.y)) * (0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * 4.5));

        vec3 waterCol = mix(uDeep, uTint, 0.55 + 0.35 * sin(vUv.x * 14.0 + flow * 0.4));
        float foamAmt = clamp(whiteDash * 0.78 + secondaryDash * 0.92 + crest * 0.95 + bottomFoam * 0.65, 0.0, 1.0);
        vec3 col = mix(waterCol, uFoam, foamAmt);

        float alpha = uOpacity * edgeMask * mix(0.65, 1.0, bottomFade);
        if (alpha < 0.05) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

// Translucent animated pond & stream surface with shimmering sky tint and shallow foam rings.
export function createWaterSurfaceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color('#78cae6') },
      uDeep: { value: new THREE.Color('#2c769d') },
      uSkyReflect: { value: new THREE.Color('#f4c8be') }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 1.4 + uTime * 1.6) * 0.025 + cos(p.y * 1.8 - uTime * 1.2) * 0.02;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSkyReflect;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float rainRing(vec2 p, vec2 center, float t, float speed, float offset) {
        float life = fract(t * speed + offset);
        float d = length(p - center);
        float radius = life * 0.14;
        float ring = smoothstep(0.014, 0.0, abs(d - radius)) * (1.0 - life);
        return ring;
      }

      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float r1 = sin(dist * 22.0 - uTime * 2.4) * 0.5 + 0.5;
        float r2 = sin((vWorldPos.x * 1.8 + vWorldPos.z * 1.4) + uTime * 1.5) * 0.5 + 0.5;
        float shimmer = r1 * r2;

        // Animated raindrop ripple rings across the pond surface!
        float drops = 0.0;
        drops += rainRing(vUv, vec2(0.32, 0.42), uTime, 0.72, 0.11);
        drops += rainRing(vUv, vec2(0.64, 0.58), uTime, 0.65, 0.47);
        drops += rainRing(vUv, vec2(0.48, 0.28), uTime, 0.82, 0.73);
        drops += rainRing(vUv, vec2(0.72, 0.34), uTime, 0.68, 0.29);
        drops += rainRing(vUv, vec2(0.28, 0.68), uTime, 0.76, 0.84);

        vec3 col = mix(uDeep, uShallow, smoothstep(0.05, 0.9, dist) * 0.65 + shimmer * 0.25);
        col = mix(col, uSkyReflect, smoothstep(0.7, 0.98, shimmer) * 0.28);
        col += vec3(0.85, 0.95, 1.0) * drops * 0.55;
        float shore = smoothstep(0.84, 0.96, dist);
        col = mix(col, vec3(0.92, 0.98, 1.0), shore * 0.65);
        gl_FragColor = vec4(col, mix(0.84, 0.95, shore));
      }
    `
  });
}

// Low distant misty mountain horizon ring fading smoothly into the twilight fog.
export function createMountainSilhouetteMaterial(color = '#4e4841', haze = '#7c6b58') {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uHaze: { value: new THREE.Color(haze) }
    },
    vertexShader: `
      varying float vHeight;
      void main() {
        vHeight = clamp(position.y / 30.0, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uHaze;
      varying float vHeight;
      void main() {
        vec3 col = mix(uHaze, uColor, smoothstep(0.0, 0.85, vHeight));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
