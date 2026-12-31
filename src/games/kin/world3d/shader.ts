import { ShaderChunk, Vector3, Vector4, type Material } from "three";
import { BANNER } from "../geometry";

// Three clouds of four balls, which are this much lower than they are wide.
const PUFFS = 12;
export const PUFF_HEIGHT = 0.6;

// Movement that is worked out on the graphics card, so that a whole board can move without being built again.
export const uniforms = () => ({
  uTime: { value: 0 },      // Seconds, for the wind.
  uWave: { value: 0 },      // 1 while the wind blows.
  uPuffs: { value: Array.from({ length: PUFFS }, () => new Vector4()) }, // The balls of the clouds: middle and radius, 0 without clouds.
  uSun: { value: new Vector3(0, 1, 0) }, // Towards the sun.
  uAge: { value: 1e9 },     // Milliseconds since the pieces of the board began to drop into place.
  uFlip: { value: [-9, 0, 0, 0] } // The tile that turns over: its number, the angle, how high it is lifted and its middle (z).
});
export type Uniforms = ReturnType<typeof uniforms>;

const HEAD = `#include <common>
attribute vec3 mark;
attribute float sway;
uniform float uTime, uWave, uAge;
uniform vec4 uFlip;
float landing(float t) {
  float n = 7.5625, d = 2.75;
  if (t < 1. / d) return n * t * t;
  if (t < 2. / d) { t -= 1.5 / d; return n * t * t + .75; }
  if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + .9375; }
  t -= 2.625 / d; return n * t * t + .984375;
}`;
const MOVE = `#include <begin_vertex>
  transformed.z += sway * uWave * .9 * sin(uTime * 3.4 + position.x * .22 + position.z * .17 + sway);
  transformed.y += sway * uWave * .35 * sin(uTime * 2.6 + position.x * .3);
  if (mark.z != 0.) {
    float t = clamp((uAge - mark.y) / (mark.z > 0. ? 520. : 420.), 0., 1.);
    if (t <= 0.) transformed = vec3(0., -900., 0.);
    else transformed.y += mark.z * (1. - (mark.z > 0. ? landing(t) : 1. - (1. - t) * (1. - t) * (1. - t)));
  }
  if (abs(mark.x - uFlip.x) < .5) {
    float c = cos(uFlip.y), s = sin(uFlip.y), y = transformed.y, z = transformed.z - uFlip.w;
    transformed.y = y * c - z * s + uFlip.z;
    transformed.z = uFlip.w + y * s + z * c;
  }`;
const TURN = `#include <beginnormal_vertex>
  if (abs(mark.x - uFlip.x) < .5) {
    float c = cos(uFlip.y), s = sin(uFlip.y);
    objectNormal = vec3(objectNormal.x, objectNormal.y * c - objectNormal.z * s, objectNormal.y * s + objectNormal.z * c);
  }`;

const SUN = "getDirectionalLightInfo( directionalLight, directLight );";

export function moving<T extends Material>(material: T, shared: Uniforms): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", HEAD).replace("#include <beginnormal_vertex>", TURN).replace("#include <begin_vertex>", MOVE);
  };
  return material;
}

// The same for what the sun shines on, with the shadows of the clouds. They are worked out for each pixel, because drifting clouds
// would otherwise need the shadows of the whole board again for every frame.
export function sunlit<T extends Material>(material: T, shared: Uniforms): T {
  moving(material, shared);
  const move = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    move.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vSpot;
uniform vec4 uPuffs[${PUFFS}];
uniform vec3 uSun;
float cloudless() {
  vec3 flat_ = vec3(1., ${(1 / PUFF_HEIGHT).toFixed(4)}, 1.), way = normalize(uSun * flat_);
  float shade = 0.;
  for (int i = 0; i < ${PUFFS}; i++) {
    vec3 to = (uPuffs[i].xyz - vSpot) * flat_;
    float r = uPuffs[i].w;
    if (r > 0.) shade = max(shade, 1. - smoothstep(r - .5, r + .1, length(to - way * dot(to, way))));
  }
  return 1. - shade;
}`)
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(SUN, `${SUN}\ndirectLight.color *= cloudless();`));
  };
  material.customProgramCacheKey = () => "kin-sunlit";
  return material;
}

// The cloth of a banner. All its layers and the number bend by the same amount at the same spot, always away from the pole, so they
// never cut through each other. The phase belongs to the army and not to its place, so moving does not make it flutter.
export function hanging<T extends Material>(material: T, shared: Uniforms): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: shared.uTime, uWave: shared.uWave });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float phase;\nuniform float uTime, uWave;\nvarying float vLight;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float low = clamp((${BANNER.top.toFixed(1)} - position.y) / ${(BANNER.top - BANNER.tails).toFixed(1)}, 0., 1.);
        float at = uTime * 3.4 + phase + position.y * .33 + position.x * .22;
        transformed.z += uWave * low * (1. + sin(at)) * .95;
        vLight = 1. + uWave * low * cos(at) * .13;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLight;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vLight;");
  };
  // Without a name of its own three.js would share the program with the other adapted materials.
  material.customProgramCacheKey = () => "kin-cloth";
  return material;
}
