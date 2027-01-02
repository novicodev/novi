/**
 * El cielo de Cenit: un solo lienzo fijo para toda la invitación. Cada sección
 * dice qué hora es y hacia dónde se mira, y aquí se pasa de una a la otra sin
 * cortes. Sobre la línea del ecuador el cielo gira alrededor de dos puntos del
 * horizonte; en esta proyección (estereográfica, mirando al occidente) cada
 * estrella recorre un círculo exacto, y el agua completa la mitad que falta.
 */
import { dias, sideral, sol } from "./astro.js";
import { clamp, lerp, part } from "./comun.js";
import { ESTRELLAS } from "./estrellas.js";

/** Cómo se ve el cielo en un punto de la bajada. Las medidas van en pantallas. */

                                                                                         

                                                                     

                                                                                                                            







                                                                 


export const VISTA        = { hora: -4, horizonte: 0.7, centro: 0, escala: 160, rastro: 3, lineas: 1, puntos: 1, luces: 0, argollas: 0, union: 0 };



const V3 = (hex        ) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), G = Math.PI / 180;
/** Altura del sol → color arriba, en medio y en el horizonte. La mañana es más fría que la tarde. */
const TARDE                                          = [[-90, "#0a1722", "#102a39", "#1d4450"], [-17, "#0b1823", "#122c3b", "#245059"], [-10, "#12273a", "#274358", "#b9795a"], [-6, "#1b3549", "#3c5568", "#e09a68"], [-2.5, "#44627a", "#a08f97", "#f3ae76"], [0, "#7695a8", "#e2bfa8", "#f9c285"], [8, "#adc3c8", "#f1d8b8", "#fbd29b"], [25, "#c6d6d5", "#f3e6cf", "#f8deb6"], [55, "#c0d5db", "#e7ebe3", "#f5eddd"]];
const MANANA                                          = [[-90, "#0a1722", "#102a39", "#1d4450"], [-17, "#0b1823", "#122c3b", "#245059"], [-10, "#12273a", "#264156", "#7f7480"], [-6, "#1c3850", "#40586f", "#c58c86"], [-2.5, "#466681", "#9c94a5", "#e6aa9a"], [0, "#7f9db2", "#dfc0bb", "#f3c5ad"], [8, "#a9c2cf", "#efdcd1", "#f6d7bd"], [25, "#bdd2da", "#e9e8df", "#f6e7d5"], [55, "#c0d5db", "#e7ebe3", "#f5eddd"]];
const mezcla = (a          , b          , t        ) => a.map((v, i) => lerp(v, b[i], t));
function colores(altura        , tarde         ) {
  const T = tarde ? TARDE : MANANA; let i = 1; while (i < T.length - 1 && T[i][0] < altura) i++;
  const [a, b] = [T[i - 1], T[i]], t = clamp((altura - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map((k) => mezcla(V3(a[k]          ), V3(b[k]          ), t));
}
/** Altura del sol a esa hora, en grados, y si ya pasó el mediodía. */
export function altura(fecha        , hora        ) { const { h, de } = sol(dias(fecha, hora)); return { alto: Math.asin(Math.cos(de) * Math.cos(h)) / G, tarde: h > 0, h, de }; }
/** ¿Tinta clara u oscura? Según qué tan oscuro está el cielo a esa hora. */
export const esNoche = (fecha        , hora        ) => altura(fecha, hora).alto < -3;
/** Una hora de sol bajito no deja leer ni con tinta clara ni con oscura: se corre al lado más cercano. */
export function horaLegible(fecha        , hora        ) {
  for (let d = 0; d < 1.2; d += 0.05) for (const s of [1, -1]) { const { alto } = altura(fecha, hora + d * s); if (alto < -5.5 || alto > 3) return hora + d * s; }
  return hora;
}

const COMUN = `precision highp float;
uniform vec2 R; uniform float yh, cx, S, luzdia, tw;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float nl(float x){float i=floor(x),f=x-i;return mix(h1(i),h1(i+1.),f);}
float lejos(float x){float u=x/R.y;return R.y*(.022+.074*(nl(u*4.3+11.)*.58+nl(u*11.3+2.)*.25+nl(u*31.+7.)*.12+nl(u*83.+5.)*.05));}
float cerca(float x){float u=x/R.y;return R.y*(.003+.036*(n1(u*3.3+41.3)*.62+nl(u*9.7+3.)*.24+nl(u*47.+9.)*.10+nl(u*131.)*.04));}
`;
const QUAD = "attribute vec2 a; void main(){gl_Position=vec4(a,0.,1.);}";
/* El cielo sin estrellas: color de la hora, sol, franja de la Vía Láctea y dos filas de montañas. */
const CIELO = COMUN + `uniform vec3 cA,cM,cH; uniform vec4 sl; uniform float lst,via,dpr;
vec3 cielo(vec2 p){
  float h=(yh-p.y)/R.y; vec3 c=mix(cH,cM,smoothstep(-.02,.30,h)); c=mix(c,cA,smoothstep(.18,1.05,h));
  float d=distance(p,sl.xy)/R.y; c=mix(c,vec3(1.,.85,.64),sl.w*min(.62*exp(-d*4.6)+.30*exp(-d*17.),.94)); c=mix(c,vec3(1.,.965,.86),sl.w*(1.-smoothstep(sl.z-.8,sl.z+.8,distance(p,sl.xy))));
  if(via>.01){ vec2 q=vec2((p.x-cx)/S,(yh-p.y)/S); float k=dot(q,q),z=(1.-k)/(1.+k); vec2 m=q*(1.+z); float H=atan(z,m.y),ra=lst-H,de=asin(clamp(m.x,-1.,1.)); vec3 e=vec3(cos(de)*cos(ra),cos(de)*sin(ra),sin(de));
    float b=dot(e,vec3(-.8677,-.1981,.4560)),l=dot(e,vec3(-.0549,-.8734,-.4838)); float nb=n2(e.xy*7.+e.z*5.)*.6+n2(e.yz*17.+e.x*9.)*.4; float g=exp(-b*b*26.)*(.55+.45*l)*(.35+1.05*nb); g*=1.-.55*exp(-pow((b+.02*nb)*19.,2.)); c+=via*g*vec3(.20,.205,.205); }
  return c; }
void main(){ vec2 p=vec2(gl_FragCoord.x,R.y*dpr-gl_FragCoord.y)/dpr; vec3 c=cielo(p); c+=(h2(gl_FragCoord.xy+.37)-.5)/170.; gl_FragColor=vec4(c,1.); }`;
/* Dos filas de montañas, que tapan las estrellas, y la bruma de la orilla. */
const MONTES = COMUN + `uniform vec3 cH,mL,mC; uniform float dpr;
void main(){ vec2 p=vec2(gl_FragCoord.x,R.y*dpr-gl_FragCoord.y)/dpr; float h=yh-p.y,a=lejos(p.x-cx*.25+900.),b=cerca(p.x-cx*.45+300.);
  float k1=1.-smoothstep(a-.7,a+.7,h),k2=1.-smoothstep(b-.6,b+.6,h); vec3 c=mix(mix(mL,cH,.42),mL,clamp(h/(R.y*.09),0.,1.)); c=mix(c,mix(mC,cH,.10),k2); c=mix(c,cH,.30*exp(-h*.11)); float k=max(k1,k2); k=max(k,.45*exp(-h*.045)*(1.-k)); gl_FragColor=vec4(c*k,k); }`;
/* La pantalla: arriba el cielo tal cual, abajo el mismo cielo en el agua. */
const AGUA = COMUN + `uniform sampler2D t; uniform float dpr; uniform vec3 tinte;
void main(){ vec2 p=vec2(gl_FragCoord.x,R.y*dpr-gl_FragCoord.y)/dpr; vec3 c;
  if(p.y<yh) c=texture2D(t,vec2(p.x/R.x,1.-p.y/R.y)).rgb;
  else { float d=p.y-yh,f=1./(1.+d*.016),k=R.y/844.; float o=n2(vec2(p.x*.011*(.5+f),d*.42*f-tw*.55))-.5,o2=n2(vec2(p.x*.045*(.4+f)+9.,d*1.1*f-tw*1.1))-.5;
    vec2 q=vec2(p.x+(o*7.+o2*5.)*(.25+d*.011)*k,yh-d*.97-(o*9.+o2*5.)*(.25+d*.012)*k); q.y=clamp(q.y,0.,yh-.5); q.x=clamp(q.x,.5,R.x-.5);
    c=texture2D(t,vec2(q.x/R.x,1.-q.y/R.y)).rgb; float fr=.90-.26*smoothstep(0.,R.y*.34,d); c=c*fr*mix(vec3(.93,1.,1.02),vec3(1.),f)+tinte*(1.-fr)*.55; c+=(o2*.030+o*.022)*(.35+luzdia)*smoothstep(2.,26.,d); c+=tinte*.10*exp(-d*.9); }
  c+=(h2(gl_FragCoord.xy+fract(tw))-.5)/190.; gl_FragColor=vec4(c,1.); }`;
/* Rastros: cada estrella es una cinta que sigue su círculo. */
const RASTRO_V = COMUN + `attribute vec4 e; attribute vec2 k; uniform float lst,largo,peso; uniform vec4 cal[8]; uniform float calf[8]; varying float al,lado,brillo,bv,anc;
vec3 pos(float H){float c=cos(e.y);vec3 v=vec3(sin(e.y),c*cos(H),c*sin(H));return vec3(v.xy/max(1.+v.z,.02),v.z);}
void main(){ float H=lst-e.x-k.x*largo; vec3 a=pos(H),b=pos(H-.01); vec2 d=vec2(b.x-a.x,-(b.y-a.y)); d/=max(length(d),1e-5); vec2 n=vec2(-d.y,d.x); vec2 P=vec2(cx+a.x*S,yh-a.y*S);
  brillo=clamp(1.12-e.z*.215,.13,1.1); anc=(.75+brillo*.85)*peso; lado=k.y*(anc+1.2); P+=n*lado; al=pow(1.-k.x,.55)*smoothstep(-.985,-.9,a.z); bv=e.w;
  al*=mix(.3,1.,smoothstep(0.,R.y*.2,yh-P.y)); for(int i=0;i<8;i++){ vec2 q=abs(P-cal[i].xy)-cal[i].zw; float s=length(max(q,0.))+min(max(q.x,q.y),0.); al*=1.-calf[i]*(1.-smoothstep(-6.,54.,s)); }
  gl_Position=vec4(P.x/R.x*2.-1.,1.-P.y/R.y*2.,0.,1.); }`;
const RASTRO_F = COMUN + `varying float al,lado,brillo,bv,anc; uniform float fuerza; uniform vec3 tinta;
void main(){ float a=(1.-smoothstep(anc*.5-.35,anc*.5+.65,abs(lado)))*al*brillo*fuerza;
  vec3 c=mix(mix(vec3(.74,.87,.95),vec3(.97,.89,.72),smoothstep(-.1,.75,bv)),vec3(.95,.70,.47),smoothstep(.8,1.7,bv)); c=mix(c,tinta,luzdia); gl_FragColor=vec4(c*a,a*luzdia); }`;
/* Estrellas, luces de la orilla: puntos con resplandor. */
const PUNTO_V = COMUN + `attribute vec4 e; uniform float lst,dpr,modo; varying float br,bv; varying vec2 P;
void main(){ float s; if(modo<.5){ float H=lst-e.x,c=cos(e.y),z=c*sin(H); P=vec2(cx+sin(e.y)/max(1.+z,.02)*S,yh-c*cos(H)/max(1.+z,.02)*S); br=clamp(1.2-e.z*.22,.1,1.5)*(.82+.18*sin(tw*(1.3+h1(e.x)*2.)+e.y*40.)); bv=e.w; s=5.+br*br*13.; }
  else { P=vec2(e.x*R.x,yh-R.y*e.y); br=e.z; bv=h1(e.x*57.); s=10.+26.*e.w; } gl_Position=vec4(P.x/R.x*2.-1.,1.-P.y/R.y*2.,0.,1.); gl_PointSize=s*dpr; }`;
const PUNTO_F = COMUN + `uniform float fuerza,modo,prende; uniform vec4 cal[8]; uniform float calf[8]; varying float br,bv; varying vec2 P;
void main(){ vec2 q=gl_PointCoord*2.-1.; float d=length(q); float a=exp(-d*d*(modo<.5?34.:60.))*1.1+exp(-d*5.5)*(modo<.5?.34:.55)*(1.-d); a*=fuerza*br*step(d,1.);
  if(modo<.5){ for(int i=0;i<8;i++){ vec2 b=abs(P-cal[i].xy)-cal[i].zw; float s=length(max(b,0.))+min(max(b.x,b.y),0.); a*=1.-calf[i]*.9*(1.-smoothstep(-6.,40.,s)); } } else a*=smoothstep(bv,bv+.25,prende*1.26);
  vec3 c=modo<.5?mix(mix(vec3(.82,.92,1.),vec3(1.,.96,.86),smoothstep(-.1,.7,bv)),vec3(1.,.80,.58),smoothstep(.8,1.7,bv)):vec3(1.,.76,.44); gl_FragColor=vec4(c*a,0.); }`;
/* Las argollas: medio aro sobre el horizonte; el agua pone la otra mitad. */
const ARO_V = COMUN + `attribute vec2 k; uniform vec4 aro; uniform float grueso; varying float u,v; varying vec2 P;
void main(){ float a=3.14159265*(k.x*1.04-.02)*aro.w; u=k.x; v=k.y*(grueso+1.); float r=aro.z+v; P=vec2(aro.x-cos(a)*r,aro.y-sin(a)*r); gl_Position=vec4(P.x/R.x*2.-1.,1.-P.y/R.y*2.,0.,1.); }`;
const ARO_F = COMUN + `varying float u,v; varying vec2 P; uniform float fuerza,grueso;
void main(){ if(P.y>yh) discard; float g=grueso*.5,a=(1.-smoothstep(g-.5,g+.5,abs(v))),x=v/g; float luz=.62+.38*sqrt(max(0.,1.-x*x)); float b=pow(max(0.,1.-abs(u-.36)*3.2),3.)+.6*pow(max(0.,1.-abs(u-.83)*6.),3.);
  vec3 c=mix(vec3(.62,.40,.20),vec3(.98,.80,.50),luz)+b*vec3(.38,.34,.24)*(1.-.5*abs(x)); gl_FragColor=vec4(c*a*fuerza,a*fuerza); }`;

const SEG = 70;

function programa(g    , v        , f        ) {
  const p = g.createProgram() ; for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]         ) { const o = g.createShader(t) ; g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) console.warn(g.getShaderInfoLog(o)); g.attachShader(p, o); }
  g.linkProgram(p); const u = new Map                                     ();
  return { p, a: (n        ) => g.getAttribLocation(p, n), u: (n        ) => { if (!u.has(n)) u.set(n, g.getUniformLocation(p, n)); return u.get(n) ; } };
}


export class Cielo {
  partes          = []; lienzo = document.createElement("canvas"); pinta                      = null;
  W = 0; H = 0;         y = -1;         marco = 0;         antes = 0;         vivo = true;         g            = null;         dpr = 1;         lento = 0;         abre = 0;         inicio = 0;         final = { a: 0, meta: 0 };
          P                           = {};         b                              = {};         tex                      = null;         fb                          = null;         ahora        = VISTA;
           raiz             ;          fecha        ;          quieto         ;          N = 440;
  constructor(raiz             , fecha        , quieto         ) {
    this.raiz = raiz; this.fecha = fecha; this.quieto = quieto;
    Object.assign(this.lienzo.style, { position: "fixed", left: "0", top: "0", width: "100%", height: "100lvh", zIndex: "0", pointerEvents: "none", background: "#102a39" });
    this.lienzo.setAttribute("aria-hidden", "true"); this.lienzo.dataset.cielo = ""; raiz.prepend(this.lienzo);
    const arranca = () => { try { this.g = this.lienzo.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (this.g) this.prepara(this.g); } catch { this.g = null; } };
    arranca(); this.lienzo.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.g = null; }); this.lienzo.addEventListener("webglcontextrestored", () => { arranca(); this.mide(true); this.pide(); });
    const pide = () => this.pide(); addEventListener("scroll", pide, { passive: true }); addEventListener("resize", pide); document.addEventListener("visibilitychange", pide);
    this.suelta = () => { removeEventListener("scroll", pide); removeEventListener("resize", pide); document.removeEventListener("visibilitychange", pide); };
    this.mide(true); this.pide();
  }
          suelta = () => {};
  fin() { this.vivo = false; cancelAnimationFrame(this.marco); this.suelta(); this.g?.getExtension("WEBGL_lose_context")?.loseContext(); this.lienzo.remove(); }
  /** La portada se abre sola: el rastro crece de punto a línea. */
  apertura(p        ) { this.abre = p; this.pide(); }
  /** El invitado respondió: se juntan las argollas. */
  junta(si         , ya         ) { this.final.meta = si ? 1 : 0; if (ya || this.quieto) this.final.a = this.final.meta; this.pide(); }
  registra(seccion             , vista                      ) { const q = { seccion, vista, calmas: []            }, i = this.partes.findIndex((o) => o.seccion === seccion); if (i < 0) this.partes.push(q); else this.partes[i] = q; this.pide(); return q; }

          prepara(g    ) {
    this.P = { cielo: programa(g, QUAD, CIELO), agua: programa(g, QUAD, AGUA), montes: programa(g, QUAD, MONTES), rastro: programa(g, RASTRO_V, RASTRO_F), punto: programa(g, PUNTO_V, PUNTO_F), aro: programa(g, ARO_V, ARO_F) };
    const llena = (n        , d                            , t         = g.ARRAY_BUFFER) => { this.b[n] = g.createBuffer() ; g.bindBuffer(t, this.b[n]); g.bufferData(t, d, g.STATIC_DRAW); };
    llena("quad", new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const s = atob(ESTRELLAS), d = new DataView(Uint8Array.from(s, (c) => c.charCodeAt(0)).buffer), total = d.byteLength / 8, e = new Float32Array(total * 4);
    for (let i = 0; i < total; i++) e.set([(d.getInt16(i * 8, true) / 32000) * Math.PI, (d.getInt16(i * 8 + 2, true) / 32000) * Math.PI / 2, d.getInt16(i * 8 + 4, true) / 1000, d.getInt16(i * 8 + 6, true) / 1000], i * 4);
    llena("estrellas", e);
    const N = this.N, por = (SEG + 1) * 2, r = new Float32Array(N * por * 6), ix = new Uint16Array(N * SEG * 6);
    for (let i = 0, o = 0, q = 0; i < N; i++) { for (let j = 0; j <= SEG; j++) for (const l of [-1, 1]) { r.set(e.subarray(i * 4, i * 4 + 4), o); r[o + 4] = j / SEG; r[o + 5] = l; o += 6; } for (let j = 0; j < SEG; j++) { const a = i * por + j * 2; ix.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], q); q += 6; } }
    llena("rastros", r); llena("indices", ix, g.ELEMENT_ARRAY_BUFFER);
    const aro = new Float32Array(97 * 4); for (let j = 0; j < 97; j++) aro.set([j / 96, -1, j / 96, 1], j * 4); llena("aro", aro);
    // Luces de la orilla: juntas hacia un lado, como una casa, y unas sueltas.
    const az = (n        ) => { const v = Math.sin(n * 91.7) * 9731.3; return v - Math.floor(v); }, L = new Float32Array(34 * 4);
    for (let i = 0; i < 34; i++) { const casa = i < 20, tramo = (i % 5) / 4, k = Math.floor(i / 5); L.set(casa ? [0.56 + k * 0.066 + tramo * 0.06, 0.0125 - Math.sin(tramo * Math.PI) * 0.0045, 0.75 + az(i) * 0.25, 0.42 + az(i + 3) * 0.3] : [0.03 + az(i) * 0.94, 0.003 + az(i + 50) * 0.02, 0.3 + az(i + 9) * 0.3, 0.16], i * 4); }
    llena("luces", L); this.tex = null; this.fb = null;
  }
          mide(fuerza = false) {
    const W = this.raiz.clientWidth, H = this.lienzo.clientHeight || innerHeight, tope = this.lento > 2 ? 1 : this.lento > 1 ? 1.4 : 2, dpr = Math.min(tope, devicePixelRatio || 1);
    if (!fuerza && W === this.W && Math.abs(H - this.H) < 2 && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr; this.lienzo.width = Math.round(W * dpr); this.lienzo.height = Math.round(H * dpr); this.tex = null;
  }
  pide() { if (!this.marco && this.vivo) this.marco = requestAnimationFrame((t) => this.cuadro(t)); }

  /** Qué se ve ahora: la sección en pantalla, o el paso de una a la otra. */
          vista()        {
    const H = this.H, P = this.partes.filter(({ seccion }) => seccion.isConnected).map((q) => ({ q, r: q.seccion.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top); this.visibles = P.filter(({ r }) => r.top < H && r.bottom > 0);
    const corre = scrollY - this.y; let i = 0; P.forEach(({ r }, j) => { if (r.top + corre <= 0.5) i = j; }); if (!P.length) return this.ahora;
    const { q, r } = P[i], top = r.top + corre, viaje = r.height - H, p = this.quieto ? 1 : viaje > 4 ? clamp(-top / viaje) : 1, a = q.vista(p), otra = P[i + 1]; if (!otra) return a;
    const t = part(clamp((H - (top + r.height)) / H), 0.02, 0.98); if (t <= 0) return a; const b = otra.q.vista(this.quieto ? 1 : 0), o = { ...a }; for (const k of Object.keys(a)                      ) o[k] = k === "escala" ? Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t)) : lerp(a[k], b[k], t); return o;
  }
          visibles                                  = [];
          cuadro(t        ) {
    this.marco = 0; if (!this.vivo) return; if (!this.raiz.isConnected || this.raiz.dataset.live === undefined && this.inicio) { if (!this.raiz.isConnected) this.fin(); else this.lienzo.style.visibility = "hidden"; return; }
    this.lienzo.style.visibility = ""; this.inicio ||= t; this.mide(); const dt = Math.min(64, t - this.antes || 16); if (this.antes && t - this.antes < 250) this.ritmo(t - this.antes); this.antes = t;
    const falta = scrollY - this.y; this.y = this.y < 0 || this.quieto || Math.abs(falta) > this.H * 2 ? scrollY : this.y + falta * (1 - Math.exp(-dt / 110)); if (Math.abs(scrollY - this.y) < 0.3) this.y = scrollY;
    this.final.a += (this.final.meta - this.final.a) * (1 - Math.exp(-dt / 900)); if (Math.abs(this.final.meta - this.final.a) < 0.001) this.final.a = this.final.meta;
    const v = this.ahora = this.vista(); this.dibuja(v, (t - this.inicio) / 1000);
    const agua = v.horizonte < 1.02 && !this.quieto, sigue = this.y !== scrollY || this.final.a !== this.final.meta; if (document.hidden) return;
    if (sigue) this.pide(); else if (!this.quieto) { this.antes = 0; setTimeout(() => this.pide(), agua ? 26 : 60); }
  }
  /** Si el celular no alcanza, baja la resolución; no el movimiento. */
          malos = 0;         ritmo(ms        ) { this.malos = ms > 38 ? this.malos + 1 : Math.max(0, this.malos - 0.5); if (this.malos > 24 && this.lento < 3) { this.lento = Math.max(2, this.lento + 1); this.malos = 0; } }

          dibuja(v       , seg        ) {
    const g = this.g, { W, H, dpr } = this, n = dias(this.fecha, v.hora), { alto, tarde, h, de } = altura(this.fecha, v.hora), [cA, cM, cH] = colores(alto, tarde), dia = part(alto, -5, 1.5), noche = 1 - part(alto, -14, -5);
    if (!g || g.isContextLost()) { const k = (c          ) => `rgb(${c.map((q) => Math.round(q * 255)).join()})`; this.lienzo.style.background = `linear-gradient(${k(cA)},${k(cM)} ${v.horizonte * 62}%,${k(cH)} ${v.horizonte * 100}%)`; return; }
    const yh = v.horizonte * H, S = v.escala, cx = W / 2 - v.centro * S, lst = sideral(n), G2 = (p          ) => { g.useProgram(p.p); g.uniform2f(p.u("R"), W, H); g.uniform1f(p.u("yh"), yh); g.uniform1f(p.u("cx"), cx); g.uniform1f(p.u("S"), S); g.uniform1f(p.u("luzdia"), dia); g.uniform1f(p.u("tw"), this.quieto ? 3 : seg); g.uniform1f(p.u("dpr"), dpr); return p; };
    const conAgua = yh < H - 1; if (conAgua && !this.tex) { this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, this.lienzo.width, this.lienzo.height, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tex, 0); }
    g.bindFramebuffer(g.FRAMEBUFFER, conAgua ? this.fb : null); g.viewport(0, 0, this.lienzo.width, this.lienzo.height); g.disable(g.BLEND);
    const quad = (p          ) => { g.bindBuffer(g.ARRAY_BUFFER, this.b.quad); const a = p.a("a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disableVertexAttribArray(a); };
    const p = G2(this.P.cielo), z = Math.cos(de) * Math.sin(h), q = 1 / Math.max(1 + z, 0.03), sx = cx + Math.sin(de) * q * S, sy = yh - Math.cos(de) * Math.cos(h) * q * S * 2.5, mar = (a        , b        , c        ) => mezcla(V3(a), V3(b), c);
    g.uniform3fv(p.u("cA"), cA); g.uniform3fv(p.u("cM"), cM); g.uniform3fv(p.u("cH"), cH); g.uniform4f(p.u("sl"), sx, sy, Math.min(W, H) * 0.052, part(alto, -8, 2) * (z > -0.2 ? 1 : 0.0)); g.uniform1f(p.u("lst"), lst); g.uniform1f(p.u("via"), noche * v.puntos); quad(p);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    // Alrededor de los textos las líneas se apagan.
    const cal = new Float32Array(32), cf = new Float32Array(8); let c = 0; for (const { q: parte } of this.visibles) { const arriba = parte.seccion.firstElementChild .getBoundingClientRect().top; for (const k of parte.calmas) if (c < 8) { const y = arriba + k.y + k.h / 2; cal.set([k.x + k.w / 2, y > yh && conAgua ? 2 * yh - y : y, k.w / 2, k.h / 2], c * 4); cf[c++] = (k.fuerza ?? 0.82) * part(1 - Math.abs(arriba) / H, 0.1, 0.7); }}
    const largo = Math.max(0.004, lerp(v.rastro, 23.5, part(this.final.a, 0, 1)) * 15 * G * (this.quieto ? 1 : Math.max(this.abre, part(this.y / this.H, 0.02, 0.5)))), E = this.P.rastro;
    if (v.lineas > 0.01) { G2(E); g.uniform1f(E.u("lst"), lst); g.uniform1f(E.u("largo"), largo); g.uniform1f(E.u("peso"), W > 700 ? 1.25 : 1); g.uniform1f(E.u("fuerza"), v.lineas * lerp(0.92, 0.72, dia)); g.uniform3fv(E.u("tinta"), V3("#8a5a44")); g.uniform4fv(E.u("cal[0]"), cal); g.uniform1fv(E.u("calf[0]"), cf);
      g.bindBuffer(g.ARRAY_BUFFER, this.b.rastros); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.b.indices); const a = E.a("e"), k = E.a("k"); g.enableVertexAttribArray(a); g.enableVertexAttribArray(k); g.vertexAttribPointer(a, 4, g.FLOAT, false, 24, 0); g.vertexAttribPointer(k, 2, g.FLOAT, false, 24, 16); g.drawElements(g.TRIANGLES, this.N * SEG * 6, g.UNSIGNED_SHORT, 0); g.disableVertexAttribArray(a); g.disableVertexAttribArray(k); }
    const puntos = (buf        , cuantos        , modo        , fuerza        , prende = 1) => { if (fuerza < 0.01) return; const o = G2(this.P.punto); g.uniform1f(o.u("lst"), lst); g.uniform1f(o.u("modo"), modo); g.uniform1f(o.u("fuerza"), fuerza); g.uniform1f(o.u("prende"), prende); g.uniform4fv(o.u("cal[0]"), cal); g.uniform1fv(o.u("calf[0]"), cf); g.bindBuffer(g.ARRAY_BUFFER, this.b[buf]); const a = o.a("e"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 4, g.FLOAT, false, 0, 0); g.drawArrays(g.POINTS, 0, cuantos); g.disableVertexAttribArray(a); };
    puntos("estrellas", 900, 0, (1 - dia) * v.puntos);
    if (v.horizonte < 1.14) { const o = G2(this.P.montes), arriba = Math.max(0, yh - H * 0.16); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, this.lienzo.width, Math.max(1, Math.round((H - arriba) * dpr))); g.uniform3fv(o.u("cH"), cH); g.uniform3fv(o.u("mL"), mar("#0f222e", "#8fa2a6", dia)); g.uniform3fv(o.u("mC"), mar("#08131c", "#566d70", dia)); quad(o); g.disable(g.SCISSOR_TEST); }
    const u = this.final.a, ve = Math.max(v.argollas, 0) * 1; if (ve > 0.01 && conAgua) { const o = G2(this.P.aro), r = lerp(Math.min(S * 0.42, yh * 0.6), Math.min(W * 0.25, yh * 0.36, 210), part(u, 0, 0.9)), lejos = lerp(S, r * 0.62, part(u, 0, 0.95)); g.bindBuffer(g.ARRAY_BUFFER, this.b.aro); const k = o.a("k"); g.enableVertexAttribArray(k); g.vertexAttribPointer(k, 2, g.FLOAT, false, 0, 0); g.uniform1f(o.u("grueso"), (W > 700 ? 9 : 6.5) * lerp(0.3, 1, part(u, 0.1, 0.9))); for (const s of [-1, 1]) { g.uniform4f(o.u("aro"), cx + s * lejos, yh, r, 1); g.uniform1f(o.u("fuerza"), ve * lerp(0.55, 1, u)); g.drawArrays(g.TRIANGLE_STRIP, 0, 97 * 2); } g.disableVertexAttribArray(k); }
    puntos("luces", 34, 1, v.luces * (1 - dia * 0.8), v.luces);
    if (conAgua) { g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.lienzo.width, this.lienzo.height); const o = G2(this.P.agua); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(o.u("t"), 0); g.uniform3fv(o.u("tinte"), mar("#123844", "#9fb9b8", dia)); quad(o); }
  }
}
