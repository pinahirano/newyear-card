// WebGL によるスタジオの描画。見た目は毎フレーム、時計の値から計算する。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FOV, TAN2, BOARD, RISER, RING, STAIRS, KIT, CHORUS, CONGA, clamp, lerp, smooth, smoother, rng, MARK, WALL, wallMarks, wallY, launchPad, drumName, solveSet, cameraPose, boardLift, project } from './set.js';
import { Board, W as BW, H as BH } from './board.js';
import { signCanvas } from './sign.js';
import { SheepBand } from './sheep.js';
import { Robot, Rocket } from './robot3d.js';
import { Fete } from './fete3d.js';
import { parade } from './parade.js';
import { satelliteAt, satelliteCanvas } from './satellite.js';
import { TRAIL, ufoAt, ufoCanvas } from './ufo.js';
import { morphAt, robotsAt } from './robot.js';
import { buildPiano } from './piano.js';

const TIERS = [
  { dpr: 2, bloom: true, mirror: true, smoke: true, board: 1 },
  { dpr: 1.75, bloom: false, mirror: true, smoke: true, board: 1 },
  { dpr: 1.35, bloom: false, mirror: false, smoke: true, board: 0.8 },
  { dpr: 1, bloom: false, mirror: false, smoke: false, board: 0.6 },
];
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const glowTexture = () => canvasTexture(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, a] of [[0, 1], [0.1, 0.6], [0.25, 0.25], [0.5, 0.07], [1, 0]]) r.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
/** 角を丸めた箱 */
function rounded(w, h, d, r) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const b = Math.min(r * 0.6, d * 0.3), g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelSize: b * 0.7, bevelThickness: b, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(d - b * 2) / 2); return g;
}
export class Stage3D {
  constructor(canvas, config, { reduced, tier = 0 }) {
    this.tm = config.timingMs; this.style = config.style; this.reduced = reduced; this.tier = tier;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#010804');
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
    this.u = { time: { value: 0 }, power: { value: 0 }, flash: { value: 0 }, px: { value: 1 }, chase: { value: 0 }, dim: { value: 1 } };
    this.glow = glowTexture(); 
    this.board = new Board(config.style);
    this.boardTex = new THREE.CanvasTexture(this.board.canvas); this.boardTex.colorSpace = THREE.SRGBColorSpace; this.boardTex.anisotropy = R.capabilities.getMaxAnisotropy();
    this.env(); this.lights(); this.backdrop();
    this.set = new THREE.Group(); this.scene.add(this.set);
    this.buildBoard(); this.buildStage(); this.buildFloor(); this.buildBeams(); this.buildSmoke();
  }

  env() {
    const t = canvasTexture(512, 256, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#04200f'); q.addColorStop(0.5, '#1c8f4a'); q.addColorStop(0.52, '#07361c'); q.addColorStop(1, '#021008'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      const r = rng(5); for (let i = 0; i < 44; i++) { g.fillStyle = ['#fff2c0', '#ffffff', '#a8ff7a', '#6fffd0'][i % 4]; g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(r() * w, r() * h * 0.6, 3 + r() * 12, 4 + r() * 46); }
    });
    t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(this.renderer); this.scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose();
  }
  lights() {
    this.amb = new THREE.HemisphereLight('#c9ffd8', '#0a3018', 0.5); this.scene.add(this.amb);
    this.key = new THREE.DirectionalLight('#f4ffe6', 1); this.key.position.set(-5, 14, 12); this.scene.add(this.key);
    this.rim = new THREE.DirectionalLight('#4dff8a', 0.6); this.rim.position.set(9, 6, -2); this.scene.add(this.rim);
  }

  /** 奥の幕。やわらかい色の雲がゆっくり流れる */
  backdrop() {
    const m = this.wall = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...this.u, dim: { value: 1 } },
      vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform float time,power,flash,dim;varying vec2 p;
float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=vec2(p.x*.24+p.y*.07,p.y*.20-p.x*.05);float t=time*.10;
 float a=n(q+vec2(t,-t*.4)),b=n(q*1.35+vec2(-t*.8,t*.5)+9.),c=n(q*1.1+vec2(t*.5,t*.7)+23.);
 vec3 k=mix(vec3(.004,.10,.045),vec3(.02,.42,.14),smoothstep(.25,.75,a));k=mix(k,vec3(.40,.62,.06),smoothstep(.52,.88,b)*.75);k=mix(k,vec3(.03,.50,.42),smoothstep(.55,.9,c)*.7);k+=vec3(.55,.62,.30)*pow(smoothstep(.55,1.,a*b*2.2),2.)*.5;
 k=pow(k,vec3(1.3))*mix(.42,1.,smoothstep(16.,4.,p.y))*(.12+.72*power+.35*flash);gl_FragColor=vec4(k*dim,1.);${OUT}}` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), m); q.position.set(0, 20, -14); q.renderOrder = -5; this.scene.add(q);
    const t = new THREE.CanvasTexture(satelliteCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.satellite = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); this.satellite.renderOrder = -4; this.satellite.visible = false; this.scene.add(this.satellite);
    { const t = new THREE.CanvasTexture(ufoCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.ufo = Array.from({ length: TRAIL + 1 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.renderOrder = -3 - i / 10; m.visible = false; this.scene.add(m); return m; }); }
  }

  /** 電球。at: [x, y, z, 流れの順番(0〜1), 大きさ, 色(0 金 / 1 桃 / 2 青)] */
  bulbs(at) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((b) => b.slice(0, 3)), 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(at.flatMap((b) => [b[3], b[4] ?? 1, b[5] ?? 0]), 3));
    this.bulbMat ??= new THREE.ShaderMaterial({ ...additive, uniforms: { ...this.u, map: { value: this.glow } },
      vertexShader: `uniform float time,power,flash,px,dim;attribute vec3 info;varying vec3 col;varying float hot;
void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
 float wave=.5+.5*sin(6.2832*(info.x-time*mix(.18,.75,power)));float on=mix(.22+.40*wave,.42+.62*wave*wave,power)+flash*.9;
 col=(info.z<.5?vec3(1.,.84,.46):info.z<1.5?vec3(.45,1.,.35):vec3(.70,1.,.62))*on*dim;hot=on*dim;gl_PointSize=max(2.,px*info.y*.46/-v.z);}`,
      fragmentShader: `uniform sampler2D map;varying vec3 col;varying float hot;void main(){float a=texture2D(map,gl_PointCoord).a,r=length(gl_PointCoord-.5);gl_FragColor=vec4(col*a*1.5+vec3(1.,.93,.78)*smoothstep(.13,.06,r)*hot,a);${OUT}}` });
    const p = new THREE.Points(g, this.bulbMat); p.frustumCulled = false; return p;
  }

  buildBoard() {
    const G = this.boardG = new THREE.Group(), gold = this.gold = new THREE.MeshStandardMaterial({ color: '#e0a63a', metalness: 0.95, roughness: 0.3 }), black = new THREE.MeshStandardMaterial({ color: '#12131d', metalness: 0.3, roughness: 0.5 });
    const frame = new THREE.Mesh(rounded(BOARD.w, BOARD.h, 0.5, 0.22), gold), inner = new THREE.Mesh(rounded(BOARD.w - 0.16, BOARD.h - 0.16, 0.5, 0.18), black); frame.position.z = -0.3; inner.position.z = -0.26;
    const fw = BOARD.faceW, fh = (fw * BH) / BW; this.faceMat = new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }); const face = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), this.faceMat); face.position.z = 0.06;
    const pts = [], X = BOARD.w / 2 - 0.19, Y = BOARD.h / 2 - 0.19, nx = 34, ny = 17, per = 2 * (nx + ny); let k = 0;
    const put = (x, y) => pts.push([x, y, 0.08, (k++ / per) * 9, 1]);
    for (let i = 0; i < nx; i++) put(lerp(-X, X, i / nx), Y); for (let i = 0; i < ny; i++) put(X, lerp(Y, -Y, i / ny)); for (let i = 0; i < nx; i++) put(lerp(X, -X, i / nx), -Y); for (let i = 0; i < ny; i++) put(-X, lerp(-Y, Y, i / ny));
    // 看板
    const S = this.signG = new THREE.Group(), sw = 5.6, sh = BOARD.sign - 0.12; S.position.set(0, BOARD.h / 2 + BOARD.sign / 2 + 0.02, 0);
    const back = new THREE.Mesh(rounded(sw, sh, 0.4, sh / 2 - 0.01), gold), plate = new THREE.Mesh(rounded(sw - 0.12, sh - 0.12, 0.4, sh / 2 - 0.08), new THREE.MeshStandardMaterial({ color: '#0a5a2c', roughness: 0.45, metalness: 0.2 })); back.position.z = -0.3; plate.position.z = -0.25;
    this.signMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false }); const text = new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.7, ((sw - 0.7) * 160) / 1100), this.signMat); text.position.z = 0.0;
    S.add(back, plate, text);
    for (const x of [-3.3, 3.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 30, 10), gold); p.position.set(x, 15 + BOARD.h / 2, -0.35); G.add(p); }
    G.add(frame, inner, face, S, this.bulbs(pts)); G.position.z = BOARD.z; this.set.add(G);
  }

  /** 楽団の段、両側の階段、中央の光の輪、奥の袖 */
  buildStage() {
    const G = this.stageG = new THREE.Group(), pts = [], add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; };
    const std = (color, roughness = 0.4, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const lacquer = std('#04140b', 0.18, 0.5), step = std('#1f7a45', 0.34, 0.25), chrome = std('#dfeee4', 0.2, 1), vert = 'attribute float run;varying float s;varying vec2 q;void main(){s=run;q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
    // 光る縁。s に沿って明るいところが流れる
    this.edge = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: vert, fragmentShader: `uniform float time,power,flash,dim;varying float s;void main(){float w=.5+.5*sin(6.2832*(s-time*.35));vec3 c=mix(vec3(.55,1.,.42),vec3(1.,.95,.70),w);gl_FragColor=vec4(c*(.14+(.55+.75*w)*power+.5*flash)*dim,1.);${OUT}}` });
    const strip = (geo, x, y, z, run) => { const n = geo.attributes.position.count, a = new Float32Array(n), ps = geo.attributes.position; for (let i = 0; i < n; i++) a[i] = run(ps.getX(i)); geo.setAttribute('run', new THREE.BufferAttribute(a, 1)); return add(geo, this.edge, x, y, z); };
    // 段
    add(new THREE.BoxGeometry(44, RISER.y, 8), std('#0d4526', 0.35, 0.3), 0, RISER.y / 2, RISER.z - 4); strip(new THREE.BoxGeometry(STAIRS.x * 2, 0.07, 0.05), 0, RISER.y - 0.05, RISER.z + 0.03, (x) => x * 0.12); strip(new THREE.BoxGeometry(STAIRS.x * 2, 0.05, 0.05), 0, RISER.y - 0.42, RISER.z + 0.03, (x) => -x * 0.12);
    // 階段
    const { n, w, front } = STAIRS, sh = RISER.y / n, sd = (front - RISER.z) / n;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = front - i * sd, x = s * (STAIRS.x + w / 2); add(new THREE.BoxGeometry(w, sh, sd + 0.02), step, x, sh * (i + 0.5), z - sd / 2); strip(new THREE.BoxGeometry(w, 0.045, 0.04), x, sh * (i + 1) - 0.03, z + 0.01, (q) => q * 0.1 * s + i * 0.13); }
    // 光の輪。円環を、奥が高く手前が低い楕円に置き直す
    const at = (k, a) => [Math.cos(a) * RING.rx * k, RING.y + Math.sin(a) * RING.rise * k, RING.z - Math.sin(a) * RING.rz * k], N = 120;
    const band = (f, g, mat) => { const pos = [], run = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; pos.push(...f(a), ...g(a)); run.push(i / N, i / N); uv.push(i / N, 0, i / N, 1); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('run', new THREE.Float32BufferAttribute(run, 1)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return add(geo, mat); };
    this.ringMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.u, open: { value: 0 } }, vertexShader: vert, fragmentShader: `uniform float time,power,flash,dim,open;varying float s;varying vec2 q;void main(){float a=.5+.5*sin(6.2832*(s*5.-time*.22)),b=.5+.5*sin(6.2832*(s*8.+time*.13)+1.);vec3 c=mix(vec3(.05,.62,.26),vec3(.62,.92,.30),a*.7);c=mix(c,vec3(.92,1.,.86),b*b*.45);float e=smoothstep(.06,.0,q.y)+smoothstep(.94,1.,q.y);c+=vec3(.8,1.,.65)*e;gl_FragColor=vec4(c*(.10+.50*power+.4*flash+.9*open)*dim,1.);${OUT}}` });
    band((a) => at(1, a), (a) => at(RING.inner, a), this.ringMat);
    const dark = std('#03100a', 0.22, 0.4); dark.side = THREE.DoubleSide; const bowl = std('#1d6b41', 0.45, 0.2); bowl.side = THREE.DoubleSide;
    band((a) => at(1, a), (a) => { const p = at(1, a); const f = Math.max(0, -Math.sin(a)); return [p[0] * (1 + 0.14 * f), lerp(p[1] - 0.12, 0, smooth(f, 0, 0.12)), p[2] + 0.55 * f]; }, dark); band((a) => at(RING.inner, a), (a) => { const p = at(RING.inner, a); return [p[0], 0.3, p[2]]; }, bowl);
    const floor = add(new THREE.CircleGeometry(1, 72), lacquer, 0, 0.3, RING.z); floor.rotation.x = -Math.PI / 2; floor.scale.set(RING.rx * RING.inner, RING.rz * RING.inner, 1);
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2, p = at(0.93, a); pts.push([p[0], p[1] + 0.05, p[2] + 0.03, i / 8, 0.55, 0]); }
    // 奥の袖。内側へ向かって斜めに下がる
    this.wing = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `uniform float time,power,flash,dim;varying vec3 w;void main(){float g=smoothstep(3.,9.,w.y);vec3 c=mix(vec3(.02,.36,.15),vec3(.004,.10,.06),g)+vec3(.20,.60,.12)*exp(-pow((w.y-4.9)/.7,2.))*.42;gl_FragColor=vec4(c*(.10+.56*power+.3*flash)*dim,1.);${OUT}}` });
    const W = this.wallG = new THREE.Group(); G.add(W); for (const s of [-1, 1]) { const p = new THREE.Shape(WALL.line.map(([x, y]) => new THREE.Vector2(x * s, y))), face = add(new THREE.ShapeGeometry(p), this.wing, 0, 0, WALL.z); W.add(face); for (const [[x0, y0], [x1, y1]] of [[WALL.line[0], WALL.line[1]], [WALL.line[1], WALL.line[2]]]) { const L = Math.hypot(x1 - x0, y1 - y0), m = add(new THREE.BoxGeometry(L, 0.09, 0.1), lacquer, (s * (x0 + x1)) / 2, (y0 + y1) / 2, WALL.z + 0.05); m.rotation.z = s * Math.atan2(y1 - y0, x1 - x0); W.add(m); } for (let i = 0; i < 22; i++) pts.push([s * (5 + i * 0.95), 4.9, -11.4, i / 7, 2.4, i % 3 === 1 ? 2 : 0]); }
    // 壁のロゴと題字。画像を読み終えてから出す
    this.markMat = []; this.marks = wallMarks(false).map((o) => {
      const mat = new THREE.MeshBasicMaterial({ color: MARK.color, transparent: true, opacity: 0, depthWrite: false }), m = add(new THREE.PlaneGeometry(1, 1), mat, 0, 0, WALL.z + 0.04); this.markMat.push(mat);
      new THREE.TextureLoader().load(new URL('../assets/' + o.src, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.y = o.rows; t.offset.y = 1 - o.rows; mat.map = t; mat.needsUpdate = true; }); return m;
    });
    // 手すり
    for (const s of [-1, 1]) { for (const y of [0.45, 0.85, 1.2]) { const m = add(new THREE.CylinderGeometry(0.025, 0.025, 13, 8), chrome, s * 12, RISER.y + y, -8.4); m.rotation.z = Math.PI / 2; } for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), chrome, s * (5.6 + i * 2.5), RISER.y + 0.6, -8.4); }
    G.add(this.bulbs(pts)); this.set.add(G); this.buildBand(add, { lacquer, chrome, std });
    // 輪の中から立ち上がる光（ドローンが飛び立つとき）
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: '#c8ffb0', ...additive, opacity: 0 })); this.halo.scale.set(13, 8, 1); this.halo.position.set(0, RISER.y + 0.2, -12.9); this.set.add(this.halo);
  }

  /** 楽器と、羊の楽団 */
  buildBand(add, { lacquer, chrome, std }) {
    const matte = std('#101312', 0.6, 0.2), wood = std('#a4501c', 0.35, 0.1), brass = std('#d9b44a', 0.28, 1), shell = std('#b9d8c6', 0.3, 0.5), skin = std('#f2f0ea', 0.6, 0);
    const cyl = (r0, r1, h, mat, x, y, z) => add(new THREE.CylinderGeometry(r0, r1, h, 28), mat, x, y, z), box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const f = 0.3; this.stageG.add(buildPiano(f));
    // 譜面台
    const y = RISER.y; const stand = (x, z) => { const m = box(0.78, 0.44, 0.03, matte, x, y + 0.98, z); m.rotation.x = -0.3; cyl(0.018, 0.018, 0.95, matte, x, y + 0.48, z - 0.03); for (const a of [0.4, 2.5, 4.6]) { const l = cyl(0.014, 0.014, 0.42, matte, x + Math.cos(a) * 0.13, y + 0.12, z + Math.sin(a) * 0.13); l.rotation.set(Math.sin(a) * -0.9, 0, Math.cos(a) * 0.9); } };
    // コーラスの譜面台、コンガ、ドラム。縦画面で位置を変えるので、それぞれまとめておく
    const G = this.stageG, pack = (from) => { const g = new THREE.Group(); g.add(...G.children.slice(from)); G.add(g); return g; }; let mark = G.children.length;
    for (const i of [-1, 0, 1]) stand(CHORUS.x + i * CHORUS.gap, -6.6); this.chorus = pack(mark); mark = G.children.length;
    for (const [x, z] of [[5.5, -6.4], [6.1, -6.3], [6.65, -6.7]]) { const p = [[0.2, 0], [0.27, 0.35], [0.33, 0.75], [0.27, 1.12]].map(([r, h]) => new THREE.Vector2(r, h)); add(new THREE.LatheGeometry(p, 28), wood, x, y + 0.1, z); cyl(0.28, 0.28, 0.05, skin, x, y + 1.24, z); cyl(0.29, 0.29, 0.05, chrome, x, y + 1.17, z); }
    this.conga = pack(mark); mark = G.children.length;
    const X = KIT, Z = -6.7, bass = cyl(0.52, 0.52, 0.5, shell, X, y + 0.55, Z); bass.rotation.x = Math.PI / 2; const head = cyl(0.5, 0.5, 0.02, skin, X, y + 0.55, Z + 0.26); head.rotation.x = Math.PI / 2; const hoop = add(new THREE.TorusGeometry(0.52, 0.03, 10, 40), chrome, X, y + 0.55, Z + 0.26); hoop.rotation.z = 0;
    { const t = new THREE.CanvasTexture(drumName()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; add(new THREE.CircleGeometry(0.48, 40), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false }), X, y + 0.55, Z + 0.275); }
    for (const [x, yy, z, r, h] of [[-0.3, 1.22, 0, 0.2, 0.22], [0.25, 1.22, 0, 0.22, 0.24], [-0.85, 0.62, 0.1, 0.25, 0.42], [0.85, 0.7, 0.1, 0.23, 0.18]]) { cyl(r, r, h, shell, X + x, y + yy, Z + z).rotation.x = 0.15; cyl(r, r, 0.02, skin, X + x, y + yy + h / 2 + 0.01, Z + z).rotation.x = 0.15; }
    for (const [x, h, r] of [[-1.05, 1.65, 0.34], [1.0, 1.72, 0.36], [-1.4, 1.1, 0.24]]) { const c = cyl(0.03, r, 0.05, brass, X + x, y + h, Z); c.rotation.z = x > 0 ? 0.18 : -0.18; cyl(0.016, 0.016, h, chrome, X + x, y + h / 2, Z); }
    this.kit = pack(mark); this.band = new SheepBand(G, this.kit, this.chorus, this.conga, { floor: f, drum: [X, y, Z] });
  }

  buildFloor() {
    // 映り込みは、上下を反転した写しを半透明の床の下に置いて表す
    this.robots = [new Robot(), new Robot()]; this.rocket = new Rocket(this.glow); this.set.add(...this.robots.map((r) => r.group), this.rocket.group, this.rocket.smoke); this.mirrorSet = this.set.clone(true); this.mirrorSet.scale.y = -1; this.scene.add(this.mirrorSet);
    this.fete = new Fete(this.glow); this.scene.add(this.fete.group);      // 奥の段だけに出るので、床には映さない
    const A = [], B = []; this.set.traverse((o) => A.push(o)); this.mirrorSet.traverse((o) => B.push(o)); this.pairs = [this.wallG, ...this.marks, this.boardG, this.halo, this.kit, this.conga, this.chorus, ...this.band.movers, ...this.robots.flatMap((r) => r.movers)].map((o) => [o, B[A.indexOf(o)]]);
    this.floor = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.u, solid: { value: 0 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform float power,flash,solid,dim;varying vec3 w;void main(){vec2 g=abs(fract(w.xz/2.4)-.5);vec2 fw=fwidth(w.xz/2.4);float l=1.-min(smoothstep(0.,fw.x*1.4+.004,.5-g.x),smoothstep(0.,fw.y*1.4+.004,.5-g.y));
 float far=smoothstep(24.,-9.,w.z);vec3 c=mix(vec3(.02,.10,.055),vec3(.06,.34,.17),far)*(.18+.9*power+.35*flash)+vec3(.25,.55,.32)*l*.05*(.3+power);gl_FragColor=vec4(c*dim,mix(mix(.72,.50,far),1.,solid));${OUT}}` });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), this.floor); f.rotation.x = -Math.PI / 2; f.position.set(0, 0, 17); f.renderOrder = 1; this.scene.add(f);
  }

  buildBeams() {
    this.beams = []; this.rig = new THREE.Group(); this.scene.add(this.rig);
    const geo = new THREE.CylinderGeometry(0.1, 1.5, 16, 28, 1, true); geo.translate(0, -8, 0);
    const lamp = new THREE.CylinderGeometry(0.2, 0.3, 0.55, 18), lm = new THREE.MeshStandardMaterial({ color: '#20222e', metalness: 0.7, roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      const u = { ...this.u, on: { value: 0 }, tint: { value: new THREE.Color(['#49ff7a', '#d8ff9a', '#1fe0a0', '#8dff3a'][i % 4]) } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...additive, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 q;varying vec3 n,e;void main(){q=uv;vec4 v=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-v.xyz);gl_Position=projectionMatrix*v;}',
        fragmentShader: `uniform float on,dim;uniform vec3 tint;varying vec2 q;varying vec3 n,e;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(tint*f*pow(clamp(q.y,0.,1.),1.5)*on*.30*dim,1.);${OUT}}` }));
      const pivot = new THREE.Group(), body = new THREE.Mesh(lamp, lm), eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: u.tint.value, ...additive })); eye.scale.set(1.8, 1.8, 1); eye.position.y = -0.3; pivot.add(m, body, eye); this.rig.add(pivot); this.beams.push({ pivot, u, eye, i });
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(60, 0.16, 0.16), lm); bar.position.y = 0.35; this.rig.add(bar);
  }
  buildSmoke() {
    this.smoke = new THREE.Group(); const r = rng(8);
    for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: i % 2 ? '#3dff8a' : '#b8ff8a', ...additive, opacity: 0 })); s.scale.set(9 + r() * 6, 1.9 + r(), 1); s.userData = { x: (r() - 0.5) * 24, z: -7 + r() * 9, s: r() }; this.smoke.add(s); }
    this.scene.add(this.smoke);
  }

  setSign(text) { const c = signCanvas(text, this.style); this.signMat.map?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.signMat.map = t; this.signMat.needsUpdate = true; }

  resize(w, h, dpr) {
    Object.assign(this, { w, h, dpr }); const S = this.sets = parade(solveSet(w / h)), n = S.narrow; this.wallG.scale.y = wallY(1, n) - wallY(0, n); this.wallG.position.y = wallY(0, n); wallMarks(n).forEach((o, i) => { this.marks[i].position.set(o.x, o.y, WALL.z + 0.04); this.marks[i].scale.set(o.w, o.w * o.tall, 1); });
    this.boardG.position.set(S.board.x, S.board.y, BOARD.z); this.kit.position.x = S.kit - KIT; this.chorus.position.x = S.chorus - CHORUS.x; this.conga.position.x = S.conga - CONGA;
    const top = this.rigY = S.wide.y + S.wide.h * (n ? 0.43 : 0.49); this.rig.position.set(0, top, -8.4); this.beams.forEach((b, i) => { b.pivot.position.x = (i - 3.5) * (n ? 1.75 : 2.7); b.pivot.scale.setScalar(n ? 1.15 : 0.9); });
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.applyTier();
  }
  applyTier() {
    const t = TIERS[this.tier], { w, h } = this, dpr = Math.min(this.dpr, t.dpr);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.u.px.value = (h * dpr) / (TAN2);
    if (t.bloom) {
      if (!this.composer) { this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(w * dpr, h * dpr, { type: THREE.HalfFloatType, samples: 4 })); this.composer.addPass(new RenderPass(this.scene, this.camera)); 
        // 計算できない値（NaN）が1点でもあると、にじみの処理で大きく広がる。先に取り除く
        this.composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 v;void main(){vec4 c=texture2D(tDiffuse,v);bvec3 ok=bvec3(c.r>=0.&&c.r<1e3,c.g>=0.&&c.g<1e3,c.b>=0.&&c.b<1e3);gl_FragColor=vec4(all(ok)?c.rgb:vec3(0.),1.);}' }));
        this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.6, 0.9)); this.composer.addPass(new OutputPass()); }
      this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    } else if (this.composer) { this.composer.passes.forEach((p) => p.dispose?.()); this.composer.dispose(); this.composer = null; }
    this.mirrorSet.visible = t.mirror; this.floor.uniforms.solid.value = t.mirror ? 0 : 1; this.smoke.visible = t.smoke && !this.reduced;
    if (this.board.k !== t.board) { this.board.setScale(t.board); this.boardTex.dispose(); }
  }
  lower() { if (this.tier < TIERS.length - 1) { this.tier++; this.applyTier(); return true; } return false; }
  raise() { if (this.tier > 0) { this.tier--; this.applyTier(); return true; } return false; }
  setBackdrop(id) { this.fete.setBackdrop(id); }
  async prepare() {
    this.board.draw(0); this.fete.group.traverse(({ material: m }) => { for (const t of [m?.map, m?.bumpMap]) if (t) this.renderer.initTexture(t); });      // 門松が現れる瞬間に止まらないように、先に送っておく
    await this.renderer.compileAsync?.(this.scene, this.camera).catch(() => {});
  }

  render(v) {
    const { S, G, F, now } = v, tm = this.tm, st = tm.start, fi = tm.finale, u = this.u, calm = this.reduced;
    const p = this.pose = cameraPose(this.sets, v, tm); this.camera.position.set(p.x, p.y, BOARD.z + p.h / TAN2);
    const lift = boardLift(this.sets, v, tm); this.boardG.position.y = this.sets.board.y + lift; this.boardG.visible = lift < this.sets.lift - 0.01;
    u.time.value = calm ? 0 : now / 1000; u.power.value = S < 0 ? 0 : smooth(S, st.lights, st.lights + 1300); u.flash.value = F < 0 ? 0 : smooth(F, 0, 70) * (1 - smooth(F, 160, 1100)) * (calm ? 0.4 : 1);
    for (const m of this.markMat) m.opacity = m.map ? MARK.alpha * lerp(0.12, 1, u.power.value) : 0;
    const lit = u.power.value, end = G < 0 ? 0 : smoother(G, 0, fi.signature); this.wall.uniforms.dim.value = lerp(1, 0.62, end);
    this.amb.intensity = lerp(0.35, 0.9, lit); this.key.intensity = lerp(0.12, 1.5, lit); this.rim.intensity = lerp(0.2, 1.1, lit); this.scene.environmentIntensity = lerp(0.35, 0.8, lit);
    this.faceMat.color.setScalar(lerp(0.4, 0.88, lit)); this.signMat.color?.setScalar(lerp(0.55, 1, lit));
    // 中央の輪が光り、ドローンが飛び立つ
    const open = G < 0 ? 0 : smooth(G, fi.gate - 250, fi.gate + 500) * lerp(1, 0.35, smooth(G, fi.signature, fi.signature + 2500));
    this.ringMat.uniforms.open.value = G < 0 ? 0 : 0.35 * smooth(G, fi.signature, fi.signature + 2500); this.halo.material.opacity = open * 0.6 * (G < 0 ? 1 : 1 - 0.75 * smooth(G, fi.signature, fi.signature + 2500));
    this.rig.position.y = this.rigY + end * (this.sets.narrow ? this.sets.wide.h * 0.12 : 4);      // 最後は、ドローンの文字に重ならない高さへ上げる
    // スポットライト。順に灯り、ゆっくり首を振る
    this.beams.forEach((b, i) => { const on = S < 0 ? 0 : smooth(S - st.lights - Math.abs(i - 3.5) * 170, 0, 260); b.u.on.value = on * lerp(1, 0.6, end) * (1 + u.flash.value * 0.8); b.eye.material.opacity = on * 0.8; b.pivot.rotation.z = (i - 3.5) * -0.05 + (calm ? 0 : 0.2 * Math.sin(now * 0.00042 + i * 1.7)); b.pivot.rotation.x = 0.08 + (calm ? 0 : 0.06 * Math.sin(now * 0.0003 + i)); });
    this.band.update(v.beat, now, calm, S, this.sets, tm, morphAt(v.run, this.sets), v.solo, v.hush, v.O, v.M); robotsAt(v.run, this.sets, v.cue).forEach((p, i) => this.robots[i].update(p)); this.rocket.update(v.run, this.sets);
    // 門松、富士山、花火。山が浮かぶと幕を暗くする
    this.wall.uniforms.dim.value *= lerp(1, 0.6, this.fete.update(v.fete, v.feteStop, this.sets, calm, u.px.value));
    // 幕のすぐ手前を、人工衛星がうっすらと横切る
    { const a = this.w / this.h, z = -13.5, H = p.h - (z - BOARD.z) * TAN2, list = ufoAt(v.run, this.sets, v.cue, a); this.ufo.forEach((m, i) => { const o = list[i]; m.visible = !!o; if (o) { m.position.set(p.x + (o.x - 0.5) * H * a, p.y + (0.5 - o.y) * H, z); m.scale.setScalar(o.size * H); m.rotation.z = -o.turn; m.material.opacity = o.alpha; } }); }
    { const a = this.w / this.h, o = satelliteAt(v.orbit, this.sets.narrow, a), m = this.satellite, z = -13.6, H = p.h - (z - BOARD.z) * TAN2; m.visible = !!o; if (o) { m.position.set(p.x + (o.x - 0.5) * H * a, p.y + (0.5 - o.y) * H, z); m.scale.setScalar(o.size * H); m.rotation.z = o.turn; m.material.opacity = o.alpha; } }
    if (this.smoke.visible) for (const s of this.smoke.children) { const d = s.userData; s.position.set(((d.x + now * 0.0003 * (0.5 + d.s) + 60) % 24) - 12, 0.7 + 0.2 * Math.sin(now * 0.0004 + d.s * 9), d.z); s.material.opacity = (0.05 + 0.1 * lit) * (1 - Math.pow(Math.abs(s.position.x) / 12, 3)); }
    if (this.board.draw(v.B)) this.boardTex.needsUpdate = true;
    if (this.mirrorSet.visible) for (const [a, b] of this.pairs) { b.position.copy(a.position); b.rotation.copy(a.rotation); b.scale.copy(a.scale); b.visible = a.visible; }
    this.pad = launchPad(p, this.w, this.h, this.sets);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}
