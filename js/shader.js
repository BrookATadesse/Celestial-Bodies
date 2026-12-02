/*
 * Gravity Well — GPU shaders
 * ---------------------------------------------------------------
 * 1. SCENE  — every pixel fires a light ray from the camera and
 *    "marches" it through curved spacetime. Gravity bends the ray
 *    with the photon equation of motion in Schwarzschild spacetime:
 *
 *        a = -1.5 * h² * r̂ / r⁴     (units: Schwarzschild radius = 1)
 *
 *    which reproduces the photon sphere (r = 1.5), the black-hole
 *    shadow (apparent radius ≈ 2.6) and the lensed accretion disk.
 *    Light is gathered in linear HDR (no clamping), like a camera sensor.
 *
 * 2. BLOOM  — bright light is blurred through a chain of
 *    downsample / upsample passes so hot regions glow like real optics.
 *
 * 3. COMPOSITE — bloom + slight chromatic aberration + filmic (ACES)
 *    tone mapping + vignette + film grain.
 */

window.GW_VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

window.GW_FRAGMENT = `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2  uRes;
uniform vec2  uCenter;    // screen point (px) the camera looks at (keeps the object clear of the panel)
uniform float uTime;
uniform vec3  uCamPos, uCamR, uCamU, uCamF;
uniform float uFov;
uniform int   uMode;      // 0 black hole, 1 quasar, 2 neutron star / pulsar, 3 white dwarf
uniform int   uHi;        // highlighted anatomy part (0 = none)
uniform float uLens;      // strength of gravitational light bending
uniform float uSurfR;     // radius of the central body
uniform vec2  uDiskR;     // accretion disk inner / outer radius
uniform float uDiskGain;
uniform float uDiskTemp;
uniform float uDoppler;   // relativistic Doppler effects on/off
uniform float uSpin;      // star rotation angle
uniform float uTilt;      // angle between spin axis and magnetic axis
uniform float uBeams;     // pulsar beams on/off
uniform float uPWN;       // pulsar wind nebula on/off
uniform float uField;     // magnetic field line brightness
uniform float uStepK;     // ray-march step size factor
uniform float uFar;       // escape radius
// per-object colour palette (neutron star vs pulsar)
uniform vec3  uSurfCol, uCapCol, uRimCol, uFieldCol, uBeamCol, uNebCol, uNebCol2;

const vec3 HL = vec3(0.30, 0.85, 1.0);   // highlight colour
const int MAX_STEPS = 380;

// ---------- noise ----------
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x),
                 mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
                 mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * noise3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
// ridged noise -> thin bright filaments
float ridged(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { float n = 1.0 - abs(2.0 * noise3(p) - 1.0); s += a * n * n; p = p * 2.1 + vec3(3.1, 1.7, 5.3); a *= 0.5; }
  return s;
}

// ---------- physics helpers ----------
// Colour of a glowing body at temperature T (kelvin), normalised to max channel = 1
vec3 blackbody(float T) {
  float t = clamp(T, 1000.0, 40000.0) / 100.0;
  vec3 c;
  c.r = t <= 66.0 ? 1.0 : clamp(1.292936 * pow(t - 60.0, -0.1332047), 0.0, 1.0);
  c.g = t <= 66.0 ? clamp(0.3900816 * log(t) - 0.6318414, 0.0, 1.0)
                  : clamp(1.1298909 * pow(t - 60.0, -0.0755148), 0.0, 1.0);
  c.b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.5432068 * log(t - 10.0) - 1.1962541, 0.0, 1.0));
  return c * c;   // to linear light
}
float hl(int id) { return uHi == id ? 1.0 : 0.0; }

// ---------- background sky ----------
// Pitch-black ("Musou black") space with stars in a palette of distinct colours.
vec3 starColor(float h) {
  // white, red, green, yellow, deep blue, orange, cyan, violet
  if (h < 0.30) return vec3(1.00, 1.00, 1.00);
  if (h < 0.42) return vec3(1.00, 0.16, 0.12);
  if (h < 0.52) return vec3(0.25, 1.00, 0.35);
  if (h < 0.64) return vec3(1.00, 0.85, 0.20);
  if (h < 0.74) return vec3(0.15, 0.30, 1.00) * 1.6;   // boosted so dark blue still reads on black
  if (h < 0.84) return vec3(1.00, 0.50, 0.10);
  if (h < 0.92) return vec3(0.25, 0.90, 1.00);
  return vec3(0.75, 0.30, 1.00);
}

vec3 sky(vec3 d) {
  vec3 col = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float sc = 80.0 + float(l) * 90.0;
    vec3 p = d * sc;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash13(id + float(l) * 17.0);
    if (h > 0.88) {
      vec3 off = vec3(hash13(id + 3.1), hash13(id + 7.7), hash13(id + 1.3)) - 0.5;
      float dd = length(f - off * 0.6);
      float mag = pow((h - 0.88) / 0.12, 3.0);
      float b = exp(-dd * dd * 150.0) * mag * 8.0 + exp(-dd * dd * 30.0) * mag * 0.3;
      col += starColor(hash13(id + 5.0)) * b;
    }
  }

  // "Gravitational lensing" highlight: a straight lat/long grid painted on the sky
  if (uHi == 11) {
    float th = acos(clamp(d.y, -1.0, 1.0)) * 18.0 / 3.14159;
    float ph = atan(d.z, d.x) * 36.0 / 6.28318;
    vec2 g = abs(fract(vec2(th, ph)) - 0.5);
    float line = smoothstep(0.06, 0.0, min(g.x, g.y) * 0.5 - 0.01);
    col += HL * line * 0.12;
  }
  return col;
}

// ---------- accretion disk ----------
float diskNoise(float rr, float a, float seed) {
  float c = cos(a), s = sin(a);
  return 0.55 * fbm(vec3(rr * 1.8, c * 4.0, s * 4.0) + seed)
       + 0.25 * fbm(vec3(rr * 5.0, c * 1.6, s * 1.6) + seed * 1.7)
       + 0.35 * ridged(vec3(rr * 3.2, c * 7.0, s * 7.0) + seed * 0.3);
}

vec4 disk(vec3 p, vec3 rd, float rr) {
  float rin = uDiskR.x, rout = uDiskR.y;
  float ang = atan(p.z, p.x);

  // orbital speed of the gas (fraction of light speed) around a Schwarzschild black hole
  float v = min(sqrt(0.5 / max(rr - 1.0, 0.2)), 0.75);
  float omega = v / rr;

  // two noise layers cross-faded so the differential rotation never over-winds
  float per = 24.0;
  float f1 = fract(uTime / per), f2 = fract(uTime / per + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * f1);
  float n = mix(diskNoise(rr, ang - omega * f2 * per * 3.0, 13.7),
                diskNoise(rr, ang - omega * f1 * per * 3.0, 0.0), w1);
  n = clamp(n - 0.15, 0.0, 1.2);

  float edge = smoothstep(rin * 0.8, rin * 1.06, rr) * smoothstep(rout, rout * 0.6, rr);
  float prof = pow(rin / rr, 1.8);
  float Tk = uDiskTemp * pow(rr / rin, -0.75);

  // Relativistic Doppler shift + beaming, and gravitational redshift
  vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
  float bdot = v * dot(vdir, -rd);
  float gam = inversesqrt(1.0 - v * v);
  float D = 1.0 / (gam * (1.0 - bdot));
  float grav = sqrt(max(1.0 - 1.0 / rr, 0.02));
  float g = mix(1.0, D, uDoppler) * mix(1.0, grav, uLens * uDoppler);

  vec3 em = blackbody(Tk * g) * prof * pow(g, 3.5) * uDiskGain * (0.15 + 2.6 * n * n);
  em *= 1.0 + 2.5 * exp(-pow((rr - rin) / 0.5, 2.0));         // hot inner rim
  float a = clamp(edge * (0.35 + 0.9 * n), 0.0, 0.97);

  // anatomy highlights
  if (uHi == 3) em += HL * (smoothstep(0.35, 0.0, abs(rr - rin)) + smoothstep(0.6, 0.0, abs(rr - rout * 0.88))) * 1.5;
  if (uHi == 4) { float k = smoothstep(0.22, 0.0, abs(rr - rin)); em += HL * k * 3.0; a = max(a, k); }
  if (uHi == 13) em = mix(em, length(em) * (bdot > 0.0 ? vec3(0.25, 0.5, 1.0) : vec3(1.0, 0.3, 0.2)), 0.6);

  return vec4(em, a);
}

// ---------- volumetric effects ----------
float lineGlow(vec3 m, vec3 axis, float w) {
  float d = length(m - dot(m, axis) * axis);
  return exp(-pow(d / w, 2.0));
}

void volume(vec3 m, vec3 rd, float dt, inout vec3 col, inout float T, vec3 mAx) {
  float r = length(m);

  if (uMode == 1) {
    // Relativistic jets along the spin axis
    float along = abs(m.y), rho = length(m.xz);
    float w = 0.35 + 0.07 * along;
    float core = exp(-pow(rho / w, 2.0));
    if (core > 0.003 && along > 1.5) {
      float sgn = sign(m.y);
      float n = fbm(vec3(m.xz / w * 0.8, along * 0.10 - uTime * 1.2 * sgn));
      float knots = 0.2 + 1.8 * n * n * n;
      float mu = dot(vec3(0.0, sgn, 0.0), -rd);
      float Dj = 1.0 / (3.2 * (1.0 - 0.95 * mu));          // jet moving at 0.95c
      float beam = mix(1.0, pow(Dj, 1.4), uDoppler);
      float fade = smoothstep(1.5, 6.0, along) * exp(-along / 110.0);
      vec3 jc = mix(vec3(0.35, 0.5, 1.0), vec3(0.7, 0.45, 1.0), smoothstep(0.0, 90.0, along));
      float e = core * knots * fade * beam * 0.5;
      if (uHi == 5) { jc = mix(jc, HL, 0.6); e *= 1.8; }
      col += T * jc * e * dt;
    }
    // Dusty torus
    float R0 = 46.0;
    float q = pow(rho - R0, 2.0) + pow(m.y * 1.5, 2.0);
    float tor = exp(-q / 128.0);
    if (tor > 0.01) {
      float cl = fbm(m * 0.08 + vec3(0.0, uTime * 0.02, 0.0));
      float dens = tor * smoothstep(0.25, 0.75, cl) * 1.6;
      vec3 em = vec3(0.5, 0.16, 0.05) * dens * 0.005 * (1.0 + 5.0 * smoothstep(R0, R0 - 12.0, rho));
      if (uHi == 6) em += HL * dens * 0.03;
      col += T * em * dt;
      T *= exp(-0.10 * dens * dt);
    }
  }

  if (uMode == 2) {
    vec3 mh = m / max(r, 1e-3);
    float c = dot(mh, mAx);

    // Pulsar beams: a bright core plus a hollow cone, flickering
    if (uBeams > 0.0) {
      float ang = acos(min(abs(c), 1.0));
      float beam = exp(-pow(ang / 0.06, 2.0)) + 0.35 * exp(-pow((ang - 0.13) / 0.025, 2.0));
      float bfall = smoothstep(uSurfR, uSurfR + 1.5, r) * exp(-r / 22.0);
      float flick = 0.6 + 0.4 * noise3(vec3(r * 0.7 - uTime * 8.0, ang * 20.0, 0.0));
      vec3 bc = uHi == 8 ? HL * 1.5 : uBeamCol;
      col += T * bc * beam * bfall * flick * 0.07 * dt;
    }

    // Dipole magnetic field lines:  r = L sin²θ
    float s2 = max(1.0 - c * c, 0.02);
    float Lr = r / s2;
    vec3 b1 = normalize(cross(mAx, vec3(1.0, 0.0, 0.0)));
    vec3 b2 = cross(mAx, b1);
    float phi = atan(dot(m, b2), dot(m, b1));
    float lines = smoothstep(0.88, 1.0, cos(phi * 6.0));
    float fl = exp(-pow((Lr - 5.5) / 0.22, 2.0)) + exp(-pow((Lr - 8.5) / 0.32, 2.0)) + exp(-pow((Lr - 13.0) / 0.5, 2.0));
    fl *= lines * smoothstep(uSurfR, uSurfR + 0.3, r);
    vec3 fc = uHi == 9 ? HL * 3.0 : uFieldCol;
    col += T * fc * fl * 0.12 * uField * dt * (uHi == 9 ? 2.0 : 1.0);

    // spin axis (white) and magnetic axis (cyan)
    if (uHi == 18 && r > uSurfR && r < 16.0) {
      col += T * vec3(1.0) * lineGlow(m, vec3(0.0, 1.0, 0.0), 0.18) * 0.5 * dt;
      col += T * HL * lineGlow(m, mAx, 0.18) * 0.8 * dt;
    }

    // light cylinder: where co-rotating field lines would have to move at light speed
    if (uHi == 15) {
      float rho = length(m.xz);
      col += T * HL * exp(-pow((rho - 22.0) / 0.5, 2.0)) * exp(-abs(m.y) / 14.0) * 0.12 * dt;
    }

    // Pulsar wind nebula: equatorial torus with outward-moving wisps + polar jets
    if (uPWN > 0.0) {
      float rho = length(m.xz);
      float tq = pow(rho - 17.0, 2.0) / 32.0 + m.y * m.y / 5.0;
      float torus = exp(-tq);
      float wisp = 0.5 + 0.5 * sin(rho * 1.1 - uTime * 2.5 + fbm(m * 0.25) * 5.0);
      float n = fbm(m * 0.18 + vec3(0.0, uTime * 0.05, 0.0));
      float d = torus * (0.25 + wisp) * (0.3 + n);
      float jet = exp(-pow(rho / (0.6 + 0.06 * abs(m.y)), 2.0)) * smoothstep(3.0, 6.0, abs(m.y)) * exp(-abs(m.y) / 16.0)
                * (0.5 + fbm(vec3(m.xz, abs(m.y) * 0.3 - uTime * 1.5)));
      float cloud = exp(-r / 14.0) * smoothstep(0.4, 0.85, fbm(m * 0.08 + 3.0));
      vec3 pc = mix(uNebCol2, uNebCol, wisp);
      vec3 jc = uBeamCol;
      if (uHi == 16) pc = mix(pc, HL, 0.6) * 2.0;
      if (uHi == 19) jc = HL * 2.5;
      col += T * (pc * d * 0.035 + uNebCol2 * cloud * 0.010 + jc * jet * 0.05) * dt;
    }
  }

  if (uMode == 3) {
    // Planetary nebula: shed outer layers, bipolar, filamentary
    float cy = abs(m.y) / max(r, 1e-3);
    float Rs = 24.0 + 14.0 * cy * cy;
    float shell = exp(-pow((r - Rs) / 3.5, 2.0));
    if (shell > 0.01) {
      float n = fbm(m * 0.09 + vec3(uTime * 0.01));
      float fil = ridged(m * 0.14 + 1.3);
      float d = shell * (0.05 + 1.6 * n * n * n + 0.9 * fil * fil);
      float knotsN = smoothstep(0.7, 0.9, fbm(m * 0.3 + 7.0));
      vec3 nc = mix(vec3(0.10, 0.75, 0.70), vec3(1.0, 0.22, 0.28), smoothstep(Rs - 3.0, Rs + 3.0, r));
      nc += vec3(1.0, 0.45, 0.3) * knotsN * 0.6;
      if (uHi == 10) nc = mix(nc, HL, 0.5) * 1.6;
      col += T * nc * d * 0.010 * dt;
      T *= exp(-d * 0.004 * dt);
    }
    col += T * vec3(0.55, 0.7, 1.0) * 0.03 * exp(-(r - uSurfR) / 2.0) * dt;   // hot inner glow
  }
}

// ---------- star surfaces ----------
vec3 surface(vec3 n, vec3 rd, vec3 mAx) {
  float mu = max(dot(n, -rd), 0.0);
  vec3 c;
  if (uMode == 2) {
    float cs = cos(-uSpin), sn = sin(-uSpin);
    vec3 q = vec3(cs * n.x - sn * n.z, n.y, sn * n.x + cs * n.z);
    float g = fbm(q * 5.0), g2 = fbm(q * 15.0 + 7.0);
    float capA = abs(dot(n, mAx));
    float cap = smoothstep(0.80, 0.995, capA);
    float hot = smoothstep(0.975, 0.999, capA);
    // illustrative palette: base colour with mottled crust, brighter polar caps
    float crack = smoothstep(0.55, 0.75, ridged(q * 8.0));
    c = uSurfCol * (0.30 + 0.45 * g2 + 0.25 * crack) * (0.8 + 0.4 * g)
      + uCapCol * (1.8 * cap * cap) + mix(uCapCol, vec3(1.0), 0.6) * hot * 4.0;
    c *= 0.45 + 0.55 * pow(mu, 0.6);                              // limb darkening
    c += uRimCol * pow(1.0 - mu, 3.0) * (0.8 + 2.5 * hl(17));     // thin glowing atmosphere
    if (uHi == 12) c += HL * (hot * 3.0 + smoothstep(0.80, 0.93, capA) * 1.0);
    c *= 0.9;
  } else {
    float g = fbm(n * 5.0 + uTime * 0.03);
    c = blackbody(26000.0) * (0.9 + 0.25 * g) * 1.6;
    c *= 0.3 + 0.7 * pow(mu, 0.5);
    c += vec3(0.4, 0.55, 1.0) * pow(1.0 - mu, 3.0) * 0.5;
  }
  if (uHi == 7) c += HL * pow(1.0 - mu, 3.0) * 2.5;
  return c;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - uCenter) / uRes.y;
  vec3 dir = normalize(uCamF + uFov * (uv.x * uCamR + uv.y * uCamU));
  vec3 pos = uCamPos;

  vec3 col = vec3(0.0);
  float T = 1.0;
  vec3 Lv = cross(pos, dir);
  float h2 = dot(Lv, Lv);
  float minR = 1e5;
  int outcome = 1;              // 0 escaped, 1 captured, 2 hit surface
  vec3 hitN = vec3(0.0), hitD = vec3(0.0);

  vec3 mAx = normalize(vec3(sin(uTilt) * cos(uSpin), cos(uTilt), sin(uTilt) * sin(uSpin)));

  for (int i = 0; i < MAX_STEPS; i++) {
    float r = length(pos);
    minR = min(minR, r);
    float dt = clamp(uStepK * r, 0.012, 8.0);
    dt = min(dt, max(r - uSurfR, 0.0) * 0.6 + 0.012);

    vec3 acc = -1.5 * h2 * pos / pow(r, 5.0) * uLens;
    vec3 nd = dir + acc * dt;
    vec3 np = pos + nd * dt;

    if (uDiskGain > 0.0 && pos.y * np.y < 0.0) {
      float t = pos.y / (pos.y - np.y);
      vec3 p = mix(pos, np, t);
      float rr = length(p.xz);
      if (rr > uDiskR.x * 0.8 && rr < uDiskR.y) {
        vec4 d = disk(p, normalize(nd), rr);
        col += T * d.rgb * d.a;
        T *= 1.0 - d.a;
      }
    }

    volume(0.5 * (pos + np), normalize(nd), dt, col, T, mAx);

    pos = np; dir = nd;
    float nr = length(pos);
    if (nr < uSurfR) { outcome = uMode <= 1 ? 1 : 2; hitN = normalize(pos); hitD = normalize(dir); break; }
    if (nr > uFar && dot(pos, dir) > 0.0) { outcome = 0; break; }
    if (T < 0.01) { outcome = 3; break; }
  }

  if (outcome == 0) col += T * sky(normalize(dir));
  else if (outcome == 2) col += T * surface(hitN, hitD, mAx);
  else if (outcome == 1) col += T * HL * 0.04 * hl(1);

  // the photon ring: light that skimmed the photon sphere at r = 1.5
  if (uMode <= 1 && uHi == 2) col += HL * smoothstep(0.12, 0.0, abs(minR - 1.5)) * 0.6;
  if (uMode == 1 && uHi == 1) col += HL * smoothstep(0.12, 0.0, abs(minR - 1.5)) * 0.3;

  fragColor = vec4(col, 1.0);   // linear HDR
}`;

// ---------- bloom: 13-tap downsample (first pass also extracts bright light) ----------
window.GW_DOWN = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uSrcTexel, uDstRes;
uniform int uPrefilter;
uniform float uThreshold;
out vec4 o;
vec3 s(vec2 uv) { return texture(uSrc, uv).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy / uDstRes, t = uSrcTexel;
  vec3 a = s(uv + t * vec2(-2, 2)), b = s(uv + t * vec2(0, 2)), c = s(uv + t * vec2(2, 2));
  vec3 d = s(uv + t * vec2(-2, 0)), e = s(uv),                 f = s(uv + t * vec2(2, 0));
  vec3 g = s(uv + t * vec2(-2, -2)), h = s(uv + t * vec2(0, -2)), i = s(uv + t * vec2(2, -2));
  vec3 j = s(uv + t * vec2(-1, 1)), k = s(uv + t * vec2(1, 1)), l = s(uv + t * vec2(-1, -1)), m = s(uv + t * vec2(1, -1));
  vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  if (uPrefilter == 1) {
    float br = max(col.r, max(col.g, col.b));
    float knee = uThreshold * 0.5;
    float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    col *= max(soft, br - uThreshold) / max(br, 1e-4);
    col = min(col, vec3(30.0));
  }
  o = vec4(col, 1.0);
}`;

// ---------- bloom: 9-tap tent upsample (added on top of the next level) ----------
window.GW_UP = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uSrcTexel, uDstRes;
uniform float uRadius;
out vec4 o;
vec3 s(vec2 uv) { return texture(uSrc, uv).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy / uDstRes, t = uSrcTexel * uRadius;
  vec3 c = s(uv + vec2(-t.x, t.y)) + s(uv + vec2(0.0, t.y)) * 2.0 + s(uv + t)
         + s(uv + vec2(-t.x, 0.0)) * 2.0 + s(uv) * 4.0 + s(uv + vec2(t.x, 0.0)) * 2.0
         + s(uv - t) + s(uv + vec2(0.0, -t.y)) * 2.0 + s(uv + vec2(t.x, -t.y));
  o = vec4(c / 16.0, 1.0);
}`;

// ---------- final composite ----------
window.GW_COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uScene, uBloom;
uniform vec2 uRes, uCenter;
uniform float uBloomStr, uExposure, uTime;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 dc = (gl_FragCoord.xy - uCenter) / uRes.y;
  vec2 shift = (uv - uCenter / uRes) * 0.006 * length(dc);       // lens chromatic aberration
  vec3 col = vec3(texture(uScene, uv - shift).r, texture(uScene, uv).g, texture(uScene, uv + shift).b);
  col += texture(uBloom, uv).rgb * uBloomStr;
  col = aces(col * uExposure);
  col = pow(col, vec3(1.0 / 2.2));
  col *= 1.0 - 0.3 * dot(dc * 0.9, dc * 0.9);
  float lum = max(col.r, max(col.g, col.b));
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.13) * 91.0) - 0.5) * 0.022 * smoothstep(0.02, 0.15, lum);
  col = max(col, 0.0);
  o = vec4(col, 1.0);
}`;
