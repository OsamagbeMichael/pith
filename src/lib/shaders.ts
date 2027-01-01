// Everything behind the fruit is one picture: the black room, the orange flood and the giant word.
export const backVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;

export const backFrag = /* glsl */ `
precision highp float; varying vec2 vUv;
uniform vec2 uRes, uMouse, uCenter; uniform float uTime, uFlood, uWord, uForm, uHeat; uniform sampler2D uAtlas; uniform vec3 uDeep, uMain, uGlow, uEmber; uniform vec4 uBox[2];
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }
// the word sits in two halves, each a small reel with three rows
float word(vec2 px){
  float m = 0.;
  for (int i = 0; i < 2; i++) {
    vec2 q = (px - uBox[i].xy) / uBox[i].zw + .5;
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) continue;
    float w0 = floor(uWord), w1 = fract(uWord), lag = (q.x + float(i)) * .22;
    float w = w0 + smoothstep(0., 1., clamp((w1 * 1.44 - lag), 0., 1.));
    float y = q.y + w, row = clamp(floor(y), 0., 2.);
    m = max(m, texture2D(uAtlas, vec2((q.x + float(i)) * .5, 1. - (row + fract(y)) / 3.)).r);
  }
  return m;
}
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes; float s = min(uRes.x, uRes.y);
  vec2 c = (px - uCenter) / s; float d = length(c);
  // cold: black room, the word drawn in dust that the pointer pushes away
  vec2 away = px - uMouse; float r = length(away) / (s * .13);
  vec2 drift = (vec2(noise(px*.012 + uTime*.25), noise(px*.012 - uTime*.2 + 40.)) - .5) * s * (1.25 * pow(1. - uForm, 2.) + .012 + uHeat * .05);
  vec2 loose = vec2(hash(floor(px / 1.5)), hash(floor(px / 1.5) + 71.)) - .5;
  drift += loose * s * (.5 * pow(1. - uForm, 1.5) + .006 + uHeat * uHeat * .05);
  vec2 from = px - normalize(away + .001) * s * .05 * exp(-r * r) + drift;
  vec2 cell = floor(px / 1.5); float grain = hash(cell + floor(uTime * 2.5 + hash(cell) * 9.) * .01), keep = hash(cell * 1.7 + 3.);
  float mask = word(from) * smoothstep(0., .5, uForm);
  float dust = mask * step(.55, keep) * (.22 + .5 * grain) * (1. - .55 * exp(-r * r));
  vec3 cold = vec3(.0016) + vec3(.0042) * exp(-d * d * 4.) + vec3(dust) * mix(vec3(.92), mix(uEmber, vec3(1.), .35), uHeat);
  cold += uEmber * vec3(1., .7, .6) * uHeat * uHeat * .5 * exp(-d * d * 9.);
  // hot: the flood pours out from the fruit
  float glow = fbm(c * 1.5 + vec2(uTime * .05, -uTime * .035));
  vec3 hot = mix(uDeep, uMain, smoothstep(.2, .8, glow + .35 * exp(-d * d * 2.5)));
  hot = mix(hot, uGlow, .55 * exp(-d * d * 7.));
  hot = mix(hot, vec3(.012, .006, .004), word(px));
  float edge = d + (fbm(c * 5. + uTime * .3) - .5) * .34 * (1. - uFlood * .4), R = uFlood * 2.3 - .2;
  float in_ = smoothstep(R + .006, R - .006, edge), rim = smoothstep(.1, 0., abs(edge - R)) * step(.001, uFlood) * step(uFlood, .999);
  vec3 col = mix(cold, hot, in_) + uMain * rim * .5 * (1. - in_ * .5);
  col += (hash(px + fract(uTime) * 91.) - .5) * mix(.006, .035, in_) * (col + .1);
  gl_FragColor = vec4(max(col, 0.), 1.);
  #include <colorspace_fragment>
}`;

export const dustVert = /* glsl */ `
attribute vec3 aNormal, aFrom, aPrev, aPrevNormal; uniform float uMorph; attribute vec4 aRand; uniform float uTime, uForm, uHeat, uGone, uSize; uniform vec2 uPoint; varying float vA; varying float vHot;
void main(){
  float t = clamp((uForm * 1.6 - aRand.x * .6), 0., 1.); t = 1. - pow(1. - t, 3.);
  // one fruit becomes the next: each grain leaves in its own time and swings wide on the way
  float m = clamp(uMorph * 1.7 - aRand.y * .7, 0., 1.); m = m * m * (3. - 2. * m); float wide = sin(m * 3.1416);
  vec3 spot = mix(aPrev, position, m), nrm = mix(aPrevNormal, aNormal, m);
  spot = spot * (1. + wide * (.35 + aRand.z * 1.3)) + normalize(aFrom) * wide * .5; float tw = wide * (1.2 + aRand.w); spot.xz = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * spot.xz;
  vec3 p = spot * (1. + (aRand.y - .5) * .012 - uHeat * .03);
  // while held, the dust shivers and boils
  p += normalize(aFrom) * uHeat * uHeat * .09 * sin(uTime * 26. * (.5 + aRand.z) + aRand.w * 40.);
  p += spot * step(.93, aRand.w) * (.06 + .1 * aRand.z) * (.6 + .4 * sin(uTime * (.4 + aRand.y) + aRand.x * 30.));
  vec3 f = aFrom; float a = uTime * .12 + (1. - t) * 2.4; f.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * f.xz;
  p = mix(f, p, t) * (1. + uGone * (.25 + aRand.y * 1.6));
  vec4 v = modelViewMatrix * vec4(p, 1.);
  vec2 away = v.xy - uPoint * -v.z; float r = length(away) / .36, k = exp(-r * r);
  v.xy += normalize(away + .0001) * k * .3 * (.5 + aRand.z * .7); v.z += k * (aRand.y - .3) * .5;
  vec3 n = normalize(normalMatrix * (nrm + 1e-4)); float face = dot(nrm, nrm) < .1 ? .9 : mix(.16, 1., smoothstep(-.15, .9, n.z * .55 + n.y * .45 + n.x * -.35));
  vHot = uHeat; vA = mix(.28, face, t) * (.35 + .65 * aRand.w) * (1. - uGone);
  gl_Position = projectionMatrix * v; gl_PointSize = uSize * (.65 + aRand.z * .9) * (8. / -v.z);
}`;

export const dustFrag = /* glsl */ `
varying float vA, vHot; uniform vec3 uEmber;
void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(mix(vec3(.94), uEmber * 1.4, vHot), vA * smoothstep(.5, .25, d));
  #include <colorspace_fragment>
}`;
