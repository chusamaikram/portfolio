varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);
  if (dist > 0.5) discard;

  // Crisp bright pinpoint center with soft radial falloff so outer ring particles stay luminous
  float core = exp(-dist * dist * 20.0);
  float softHalo = smoothstep(0.5, 0.0, dist);
  float intensity = core * 0.82 + softHalo * 0.24;

  float alpha = clamp(intensity * vAlpha * 0.95, 0.0, 1.0);
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(vColor * (1.05 + core * 0.42), alpha);
}
