import * as THREE from 'three';

export interface EyeConfigSide {
  centerPx: [number, number];
  centerUv: [number, number];
  radiusPx: number;
  radiusUv: number;
  maxShiftPx: [number, number];
  maxShiftUv: [number, number];
  contourPx: [number, number][];
  contourUv: [number, number][];
}

export interface EyeConfigFile {
  imageSize: [number, number];
  sourceRefSize: [number, number];
  irisPatchSizePx: number;
  irisPatchScale: number;
  irisCanvasSize: number;
  eyes: {
    left: EyeConfigSide;
    right: EyeConfigSide;
  };
}

/**
 * Custom ShaderMaterial that composites the sclera-filled portrait base,
 * both cut-out iris textures, anti-aliased eyelid masks, and natural
 * upper-eyelid shadow directly in the mesh's interpolated UV space (vUv).
 *
 * Because every sample runs in vUv, both irises, sclera, shadows, and
 * eyelid clipping automatically stretch, squish, tilt, and jiggle in
 * exact lockstep with the 60x60 deformed mesh!
 */
export function createAvatarMaterial(
  baseTex: THREE.Texture,
  irisLeftTex: THREE.Texture,
  irisRightTex: THREE.Texture,
  eyeMasksTex: THREE.Texture,
  config: EyeConfigFile
): THREE.ShaderMaterial {
  const [imgW, imgH] = config.imageSize;
  const patchSizeUv = config.irisPatchSizePx / imgW;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      tBase: { value: baseTex },
      tIrisLeft: { value: irisLeftTex },
      tIrisRight: { value: irisRightTex },
      tEyeMasks: { value: eyeMasksTex },
      uPatchSizeUv: { value: new THREE.Vector2(patchSizeUv, (config.irisPatchSizePx / imgH)) },
      uLeftCenterUv: { value: new THREE.Vector2(...config.eyes.left.centerUv) },
      uRightCenterUv: { value: new THREE.Vector2(...config.eyes.right.centerUv) },
      uLeftOffsetUv: { value: new THREE.Vector2(0, 0) },
      uRightOffsetUv: { value: new THREE.Vector2(0, 0) },
      uLeftRadiusScale: { value: 1.0 },
      uRightRadiusScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBase;
      uniform sampler2D tIrisLeft;
      uniform sampler2D tIrisRight;
      uniform sampler2D tEyeMasks;
      uniform vec2 uPatchSizeUv;
      uniform vec2 uLeftCenterUv;
      uniform vec2 uRightCenterUv;
      uniform vec2 uLeftOffsetUv;
      uniform vec2 uRightOffsetUv;
      uniform float uLeftRadiusScale;
      uniform float uRightRadiusScale;

      varying vec2 vUv;

      vec3 blendIris(
        vec3 baseColor,
        sampler2D irisTex,
        vec2 centerUv,
        vec2 offsetUv,
        float radiusScale,
        float eyeMask,
        float lidShadow
      ) {
        vec2 localUv = (vUv - (centerUv + offsetUv)) / (uPatchSizeUv * radiusScale) + 0.5;
        vec2 inBounds = step(vec2(0.0), localUv) * step(localUv, vec2(1.0));
        vec4 iris = texture2D(irisTex, clamp(localUv, 0.0, 1.0));
        // Subtle ambient shadow directly under the upper eyelid so the iris sits inside the socket
        vec3 shadedIris = iris.rgb * mix(1.0, lidShadow, 0.52);
        float a = clamp(iris.a * eyeMask * inBounds.x * inBounds.y, 0.0, 1.0);
        return mix(baseColor, shadedIris, a);
      }

      void main() {
        vec4 base = texture2D(tBase, vUv);
        if (base.a < 0.004) discard;

        // Raw linear masks: r = left eye opening, g = right eye opening, b = upper-eyelid shadow
        vec3 masks = texture2D(tEyeMasks, vUv).rgb;

        vec3 rgb = base.rgb;
        rgb = blendIris(rgb, tIrisLeft, uLeftCenterUv, uLeftOffsetUv, uLeftRadiusScale, masks.r, masks.b);
        rgb = blendIris(rgb, tIrisRight, uRightCenterUv, uRightOffsetUv, uRightRadiusScale, masks.g, masks.b);

        gl_FragColor = vec4(rgb, base.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
