// Shared GLSL. Everything in the film is black lacquer with contour lines cut into it.

export const contour = /* glsl */`
  // How much a value changes from one pixel to the next, in whatever direction it changes most.
  // (fwidth adds up both directions and would draw slanted lines too thin.)
  float gradient(float value) {
    return length(vec2(dFdx(value), dFdy(value)));
  }

  // A line of constant width in pixels wherever the field crosses a whole number.
  // Where lines would crowd closer than about two pixels they melt into their average tone.
  float isoline(float field, float slope, float width) {
    float away = abs(fract(field + 0.5) - 0.5) / max(slope, 1e-5);
    float line = 1.0 - smoothstep(width * 0.5 - 0.35, width * 0.5 + 0.65, away);
    return mix(line, min(width * slope, 1.0), smoothstep(0.28, 0.6, slope));
  }
`;

export const lacquer = /* glsl */`
  uniform vec3 uShadow;
  uniform vec3 uBody;
  uniform vec3 uLine;
  uniform vec3 uEdge;
  uniform vec3 uCool;
  uniform float uPixel;
  uniform float uFade;

  float ink = 1.0;      // set to 0 where a surface should stay without lines
  float closeUp = 0.0;  // set towards 1 near the camera: finer contours appear between the lines

  struct Surface {
    vec3 light;   // colour without extra glow
    float lines;  // how much of this pixel is contour line
    float facing; // light from the key lamp
  };

  // normal, view and along are in camera space; along is the direction in which the field grows.
  Surface surface(vec3 normal, vec3 view, vec3 along, float field, float slope, float open) {
    float minor = isoline(field, slope, 1.1 * uPixel) * ink;
    float major = isoline(field / 5.0, slope / 5.0, 1.8 * uPixel) * ink;

    minor = max(minor, 0.6 * isoline(field * 4.0, slope * 4.0, 1.0 * uPixel) * closeUp * ink);

    // Every contour is a fine ridge, so it catches the light like an engraving.
    float relief = (1.0 - smoothstep(0.16, 0.42, slope)) * smoothstep(0.004, 0.030, slope);
    vec3 ridged = normalize(normal + along * sin(fract(field) * 6.28318) * 0.30 * relief * ink);

    vec3 key = normalize(vec3(-0.62, 0.66, 0.52));
    vec3 back = normalize(vec3(0.85, 0.05, -0.50));
    vec3 low = normalize(vec3(-0.90, -0.35, -0.20));
    vec3 halfway = normalize(key + view);

    float facing = max(dot(normal, key), 0.0) * open;
    float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 2.6);
    float edge = fresnel * smoothstep(-0.25, 0.75, dot(normal, back));
    float cool = fresnel * smoothstep(0.1, 0.9, dot(normal, low));
    float gloss = max(dot(ridged, halfway), 0.0);
    float sharp = pow(gloss, 110.0) * open;
    float sheen = pow(gloss, 14.0) * open;

    vec3 light = uShadow + uBody * (0.05 + 0.85 * pow(facing, 2.2)) + uBody * sheen * 1.4;
    vec3 inked = mix(uEdge * 0.35, uLine, smoothstep(0.10, 0.85, facing + sheen * 0.35));
    light += inked * minor * (0.07 + 0.62 * facing);
    light += inked * major * (0.20 + 0.95 * facing);
    light += uEdge * edge * 1.55 + uCool * cool * 0.35;
    light += uLine * sharp * 1.1;

    Surface result;
    result.light = light * mix(0.35, 1.0, open);
    result.lines = max(minor, major);
    result.facing = facing;
    return result;
  }

  vec3 develop(vec3 light) {
    light *= uFade;
    return light * (1.0 + light * 0.10) / (1.0 + light * 0.75);
  }
`;

/** Colours are linear light. */
export const palettes = {
  heart: {
    shadow: [0.0035, 0.0012, 0.0018],
    body: [0.075, 0.006, 0.012],
    line: [1.0, 0.78, 0.66],
    edge: [0.78, 0.022, 0.052],
    cool: [0.2, 0.1, 0.32],
  },
  artery: {
    shadow: [0.006, 0.0008, 0.0012],
    body: [0.11, 0.006, 0.01],
    line: [1.0, 0.46, 0.36],
    edge: [0.85, 0.03, 0.05],
    cool: [0.25, 0.02, 0.05],
  },
  brain: {
    shadow: [0.0014, 0.002, 0.0042],
    body: [0.012, 0.022, 0.06],
    line: [0.8, 0.88, 1.0],
    edge: [0.1, 0.22, 0.95],
    cool: [0.55, 0.1, 0.2],
  },
  device: {
    shadow: [0.006, 0.001, 0.0012],
    body: [0.3, 0.014, 0.02],
    line: [1.0, 0.8, 0.7],
    edge: [1.0, 0.1, 0.1],
    cool: [0.3, 0.12, 0.3],
  },
};
