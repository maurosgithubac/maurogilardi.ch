/**
 * Golfball in Echtzeit (WebGL2, ein einziger Fragment-Shader, keine 3D-Bibliothek).
 *
 * Die Dimples liegen auf einem Fibonacci-Gitter. Für jedes Pixel wird der nächste Dimple direkt berechnet
 * (inverse Abbildung nach Keinert et al. 2015), deshalb bleibt der Ball in jeder Grösse scharf.
 * `map` blendet vom echten Ball (rund 390 Dimples, MG-Logo) zur Welt über (6000 Dimples, Land schwarz gefüllt).
 */

export type Vec3 = [number, number, number];
/** Zeilenweise: Blickrichtung = m · Ball-Koordinate */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export const MAP_DIMPLES = 6000;
export const MAX_STOPS = 40;
const PHI = 1.618033988749895;

/** Breite und Länge in Grad → Punkt auf der Einheitskugel (y = Norden) */
export function latLonToVec(lat: number, lon: number): Vec3 {
  const a = (lat * Math.PI) / 180;
  const o = (lon * Math.PI) / 180;
  return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)];
}

/** Drehung, die (lat, lon) zum Betrachter bringt, Norden oben. `roll` neigt den Ball in der Bildebene. */
export function lookAt(lat: number, lon: number, roll = 0): Mat3 {
  const a = (lat * Math.PI) / 180;
  const o = (lon * Math.PI) / 180;
  const [ca, sa, co, so, cr, sr] = [Math.cos(a), Math.sin(a), Math.cos(o), Math.sin(o), Math.cos(roll), Math.sin(roll)];
  const r0: Vec3 = [co, 0, -so];
  const r1: Vec3 = [-sa * so, ca, -sa * co];
  const r2: Vec3 = [ca * so, sa, ca * co];
  return [
    cr * r0[0] - sr * r1[0], cr * r0[1] - sr * r1[1], cr * r0[2] - sr * r1[2],
    sr * r0[0] + cr * r1[0], sr * r0[1] + cr * r1[1], sr * r0[2] + cr * r1[2],
    r2[0], r2[1], r2[2],
  ];
}

export function apply(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** Mittelpunkt des Dimples, der einem Ort am nächsten liegt: dieser Dimple leuchtet rot. */
export function snapToDimple(v: Vec3): Vec3 {
  let best: Vec3 = v;
  let bestDot = -2;
  for (let i = 0; i < MAP_DIMPLES; i++) {
    const y = 1 - (2 * i + 1) / MAP_DIMPLES;
    const s = Math.sqrt(1 - y * y);
    const p = 2 * Math.PI * ((i * PHI) % 1);
    const q: Vec3 = [Math.cos(p) * s, y, Math.sin(p) * s];
    const d = q[0] * v[0] + q[1] * v[1] + q[2] * v[2];
    if (d > bestDot) {
      bestDot = d;
      best = q;
    }
  }
  return best;
}

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
out vec4 o;
uniform vec2 uC; uniform float uR; uniform mat3 uM; uniform float uMap; uniform float uH;
uniform sampler2D uMask; uniform sampler2D uLogo; uniform float uLogoA; uniform mat3 uLM;
uniform vec4 uS[${MAX_STOPS}]; uniform int uN;
const float PI=3.14159265359, PHI=1.61803398875;

// xyz = Dimple-Mitte, w = Abstand
vec4 dimple(vec3 v, float n){
  vec3 p=v.xzy;
  float ph=min(atan(p.y,p.x),PI), c=p.z;
  float k=max(2.,floor(log(n*PI*sqrt(5.)*max(1.-c*c,1e-6))/log(PHI+1.)));
  float Fk=pow(PHI,k)/sqrt(5.);
  vec2 F=vec2(round(Fk),round(Fk*PHI));
  vec2 ka=2.*F/n, kb=2.*PI*(fract((F+1.)*PHI)-(PHI-1.));
  mat2 iB=mat2(ka.y,-ka.x,kb.y,-kb.x)/(ka.y*kb.x-ka.x*kb.y);
  vec2 g=floor(iB*vec2(ph,c-(1.-1./n)));
  float d=8.; vec3 b=p;
  for(int s=0;s<4;s++){
    vec2 uv=vec2(float(s&1),float(s>>1));
    float i=clamp(dot(F,uv+g),0.,n-1.);
    float a=2.*PI*fract(i*PHI), z=1.-(2.*i+1.)/n, t=sqrt(max(0.,1.-z*z));
    vec3 q=vec3(cos(a)*t,sin(a)*t,z);
    float e=dot(q-p,q-p);
    if(e<d){d=e;b=q;}
  }
  return vec4(b.xzy,sqrt(d));
}

float light(vec3 n, vec3 L){ return max(dot(n,L),0.); }

void main(){
  vec2 q=(gl_FragCoord.xy-uC)/uR;
  float r2=dot(q,q), px=1.4/uR;
  float edge=1.-smoothstep(1.-px,1.+px*.2,sqrt(r2));
  if(edge<=0.){ o=vec4(0.); return; }
  vec3 V=vec3(q,sqrt(max(0.,1.-r2)));
  vec3 P=normalize(transpose(uM)*V);
  float foot=px/max(V.z,.12);

  // echter Ball
  float n1=392., rd1=sqrt(4.*PI/n1)*.485;
  // Welt
  float n2=${MAP_DIMPLES}., rd2=sqrt(4.*PI/n2)*.45;
  vec3 N=P; float land=0., red=0., glow=0., ao=1.;
  if(uMap<.999){
    vec4 d=dimple(P,n1); float t=d.w/rd1, aa=foot/rd1;
    float inside=1.-smoothstep(.86-aa,1.+aa,t);
    N-= (P-d.xyz)/rd1*.62*inside*(1.-uMap);
    ao*=mix(1.,.90+.10*smoothstep(.0,1.,t),inside*(1.-uMap));
  }
  if(uMap>.001){
    vec4 d=dimple(P,n2); float t=d.w/rd2, aa=foot/rd2;
    float vis=1.-smoothstep(.35,1.1,aa);
    float inside=1.-smoothstep(.9-aa,1.+aa,t);
    N-= (P-d.xyz)/rd2*.42*inside*uMap*vis;
    vec2 uv=vec2(atan(d.x,d.z)/(2.*PI)+.5,.5-asin(clamp(d.y,-1.,1.))/PI);
    float m=smoothstep(.35,.6,textureLod(uMask,uv,0.).r);
    land=m*(1.-smoothstep(.93-aa,.97+aa,t))*uMap;
    for(int i=0;i<uN;i++){
      float same=step(distance(d.xyz,uS[i].xyz),.004);
      red=max(red,same*(1.-smoothstep(.96-aa,1.+aa,t))*(.88+.12*uS[i].w)*uMap);
      float gd=distance(P,uS[i].xyz)/rd2;
      glow=max(glow,uS[i].w*exp(-gd*gd*.12)*uMap);
    }
  }
  N=normalize(uM*N);
  vec3 L=normalize(mix(vec3(-.52,.62,.58),vec3(-.42,.5,.78),uMap));
  float df=light(N,L), wrap=light(normalize(V+vec3(0.)),L);
  float sh=pow(wrap,.8);
  vec3 cool=vec3(.90,.94,1.), warm=vec3(1.,.985,.96);
  vec3 base=vec3(.955);
  float ink=land;
  // aufgedrucktes MG-Logo
  if(uLogoA>.001){
    vec3 l=uLM*P;
    if(l.z>0.){
      vec2 u=l.xy/vec2(.92,.92*.4677)+.5;
      if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))
        ink=max(ink,texture(uLogo,vec2(u.x,1.-u.y)).a*uLogoA);
    }
  }
  base=mix(base,vec3(.045),ink);
  base=mix(base,vec3(.86,.075,.10),red);
  vec3 col=base*(warm*df*mix(1.0,.95,uMap)*mix(.55,1.,sh)+cool*(.055+.10*V.z*uMap+.035))*ao;
  col+=vec3(.86,.075,.10)*red*.55;
  col+=vec3(.86,.05,.08)*glow*.16*(1.-land*.4);
  vec3 H=normalize(L+vec3(0.,0.,1.));
  float sp=pow(max(dot(N,H),0.),70.)*mix(.42,.16,uMap)+pow(max(dot(N,H),0.),14.)*mix(.05,.0,uMap);
  col+=sp*(1.-ink*.75);
  // Randlicht von hinten rechts, damit sich die Schattenseite vom Schwarz löst
  float rim=pow(1.-V.z,3.4)*max(0.,dot(normalize(vec3(q,.0)+1e-4),normalize(vec3(.8,-.45,0.))));
  col+=cool*rim*.42;
  col=pow(clamp(col,0.,1.),vec3(1./1.12));
  o=vec4(col*edge,edge);
}`;

export type BallFrame = {
  /** Mitte und Radius in CSS-Pixeln (y nach unten) */
  x: number;
  y: number;
  r: number;
  m: Mat3;
  map: number;
  logo: number;
  /** Mitte des Logos auf dem Ball */
  logoM: Mat3;
  stops: { v: Vec3; on: number }[];
};

export type BallRenderer = {
  resize: (w: number, h: number, dpr: number) => void;
  draw: (f: BallFrame) => void;
  destroy: () => void;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Gibt null zurück, wenn der Browser kein WebGL2 kann. Ohne Weltkarte (`maskUrl` null) nur für den Ball selbst. */
export async function createBallRenderer(canvas: HTMLCanvasElement, maskUrl: string | null, logoUrl: string): Promise<BallRenderer | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      if (process.env.NODE_ENV !== "production") console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const [mask, logo] = await Promise.all([maskUrl ? loadImage(maskUrl) : new ImageData(1, 1), loadImage(logoUrl)]);
  // SVG zuerst auf eine Leinwand, sonst laden manche Browser es ohne feste Grösse nicht als Textur
  const lc = document.createElement("canvas");
  lc.width = 1024;
  lc.height = 479;
  lc.getContext("2d")!.drawImage(logo, 0, 0, 1024, 479);

  const tex = (unit: number, src: TexImageSource, mip: boolean) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mip ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const t0 = tex(0, mask, false);
  const t1 = tex(1, lc, true);

  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = { c: u("uC"), r: u("uR"), m: u("uM"), map: u("uMap"), la: u("uLogoA"), lm: u("uLM"), s: u("uS"), n: u("uN") };
  gl.uniform1i(u("uMask"), 0);
  gl.uniform1i(u("uLogo"), 1);

  let dpr = 1;
  let H = 1;
  const stops = new Float32Array(MAX_STOPS * 4);

  return {
    resize(w, h, ratio) {
      dpr = ratio;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = H = Math.max(1, Math.round(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(f) {
      // Nur den Bereich des Balls rechnen
      const W = canvas.width;
      const cx = f.x * dpr;
      const cy = H - f.y * dpr;
      const r = f.r * dpr;
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const x0 = Math.max(0, Math.floor(cx - r - 2));
      const y0 = Math.max(0, Math.floor(cy - r - 2));
      const x1 = Math.min(W, Math.ceil(cx + r + 2));
      const y1 = Math.min(H, Math.ceil(cy + r + 2));
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
      gl.uniform2f(U.c, cx, cy);
      gl.uniform1f(U.r, r);
      // GLSL liest spaltenweise, unsere Matrizen sind zeilenweise → transponieren
      gl.uniformMatrix3fv(U.m, true, f.m);
      gl.uniformMatrix3fv(U.lm, true, f.logoM);
      gl.uniform1f(U.map, f.map);
      gl.uniform1f(U.la, f.logo);
      const n = Math.min(MAX_STOPS, f.stops.length);
      for (let i = 0; i < n; i++) stops.set([...f.stops[i].v, f.stops[i].on], i * 4);
      gl.uniform4fv(U.s, stops);
      gl.uniform1i(U.n, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteTexture(t0);
      gl.deleteTexture(t1);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    },
  };
}
