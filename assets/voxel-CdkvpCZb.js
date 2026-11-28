const Be=(n,c,o,r)=>{const e=1/Math.tan(n/2),i=1/(o-r);return new Float32Array([e/c,0,0,0,0,e,0,0,0,0,(r+o)*i,-1,0,0,2*r*o*i,0])},ie=(n,c)=>[n[0]-c[0],n[1]-c[1],n[2]-c[2]],Q=n=>{const c=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/c,n[1]/c,n[2]/c]},I0=(n,c)=>[n[1]*c[2]-n[2]*c[1],n[2]*c[0]-n[0]*c[2],n[0]*c[1]-n[1]*c[0]],M0=(n,c)=>n[0]*c[0]+n[1]*c[1]+n[2]*c[2],Oe=(n,c)=>{const o=Q(ie(n,c)),r=Q(I0([0,1,0],o)),e=I0(o,r);return new Float32Array([r[0],e[0],o[0],0,r[1],e[1],o[1],0,r[2],e[2],o[2],0,-M0(r,n),-M0(e,n),-M0(o,n),1])},Ce=(n,c)=>{const o=new Float32Array(16);for(let r=0;r<4;r++)for(let e=0;e<4;e++){let i=0;for(let l=0;l<4;l++)i+=n[l*4+e]*c[r*4+l];o[r*4+e]=i}return o},X=(n,c,o)=>n+(c-n)*o,s0=(n,c,o)=>[X(n[0],c[0],o),X(n[1],c[1],o),X(n[2],c[2],o)],U0=n=>n*n*(3-2*n);let J=7;const M=()=>(J=J*1664525+1013904223>>>0)/4294967296,K=(n,c)=>{const o=Math.sin(n*127.1+c*311.7)*43758.5453;return o-Math.floor(o)},D0=(n,c)=>{const o=Math.floor(n),r=Math.floor(c),e=n-o,i=c-r,l=U0(e),v=U0(i);return X(X(K(o,r),K(o+1,r),l),X(K(o,r+1),K(o+1,r+1),l),v)},I=34,L=17,$=-16,v0=22,se=v0-$,l0=new Uint8Array(I*I*se),le=(n,c,o)=>((n+L)*I+(o+L))*se+(c-$),fe=(n,c,o)=>n>=-L&&n<I-L&&o>=-L&&o<I-L&&c>=$&&c<v0,b=(n,c,o)=>fe(n,c,o)?l0[le(n,c,o)]:0,x=(n,c,o,r)=>{fe(n,c,o)&&(l0[le(n,c,o)]=r)},w={},_={};let te=!1;function ke(){if(te)return;te=!0;const n=14.5;for(let t=-L;t<I-L;t++)for(let a=-L;a<I-L;a++){const s=Math.hypot(t,a*1.08),m=n*(.82+.22*D0(t*.18+9,a*.18+3));if(s>m)continue;const d=1-s/m,h=Math.round(2+4*D0(t*.14,a*.14)+2.2*d);w[t+","+a]=h;const g=-Math.round(1+d*11+3*D0(t*.3+5,a*.3+1));for(let u=g;u<=h;u++){let U=3;u===h?U=1:u>h-3?U=2:K(t*3+u,a*7-u)>.94&&(U=15),x(t,u,a,U)}}for(let t=-8;t<=-3;t++)for(let a=1;a<=6;a++){const s=Math.hypot((t+5.5)/3.1,(a-3.5)/2.8);if(s>1)continue;const m=w[t+","+a];if(m===void 0)continue;const d=3;for(let h=d;h<=m+1;h++)x(t,h,a,0);x(t,d,a,5),x(t,d-1,a,s>.7?4:2),w[t+","+a]=d}for(let t=-10;t<=-1;t++)for(let a=-1;a<=8;a++){const s=w[t+","+a];if(!(s===void 0||b(t,s,a)!==1)){for(const[m,d]of[[1,0],[-1,0],[0,1],[0,-1]])if(b(t+m,3,a+d)===5){x(t,s,a,4);break}}}const c=(t,a,s,m,d)=>{for(let h=t;h<t+s;h++)for(let g=a;g<a+m;g++){for(let u=d+1;u<v0;u++)x(h,u,g,0);for(let u=d;u>d-4;u--)b(h,u,g)||x(h,u,g,u===d?1:2);x(h,d,g,1),w[h+","+g]=d}},o=1,r=-6,e=6;c(o-1,r-1,8,7,e);for(let t=o;t<o+6;t++)for(let a=r;a<r+5;a++)for(let s=e+1;s<=e+4;s++){if(!(t===o||t===o+5||a===r||a===r+4))continue;const d=(t===o||t===o+5)&&(a===r||a===r+4);let h=d?6:8;!d&&s>=e+2&&s<=e+3&&(a===r+4&&(t===o+2||t===o+3)||t===o+5&&a===r+2)&&(h=13),a===r+4&&t===o+1&&s<=e+2&&(h=0),x(t,s,a,h)}for(let t=0;t<4;t++)for(let a=o-1+t;a<=o+6-t;a++)for(let s=r-1;s<=r+5;s++)(a===o-1+t||a===o+6-t||t===3)&&x(a,e+5+t,s,12);for(let t=o-1;t<=o+6;t++)x(t,e+5,r-1,12),x(t,e+5,r+5,12);for(const t of[r,r+4])for(let a=0;a<3;a++)for(let s=o+a;s<=o+5-a;s++){const m=t===r+4&&a===1&&(s===o+2||s===o+3);x(s,e+5+a,t,m?13:8)}for(let t=r+5;t<=r+8;t++){const a=w[o+1+","+t];a!==void 0&&b(o+1,a,t)===1&&x(o+1,a,t,21)}x(o+1,e+1,r+5,14),x(o+4,e+1,r+6,14),x(o-1,e+1,r+3,17),f0.push([o-.5,e+1.5,r+3.5]),_.house=[o+3,e+10.5,r+2.5];const i=6,l=3,v=w["8,5"]??5;c(i-1,l-1,7,7,v);for(let t=i;t<i+5;t++)for(let a=l;a<l+5;a++){const s=t===i||t===i+4||a===l||a===l+4;x(t,v+1,a,s?9:10),s&&(t===i||t===i+4)&&(a===l||a===l+4)&&(x(t,v+2,a,9),x(t,v+3,a,9))}for(let t=v+2;t<=v+8;t++)x(i+2,t,l+2,t<v+4?10:9);x(i+2,v+8,l+2,0),_.forge=[i+2.5,v+10.5,l+2.5],O0.push([i+2.5,v+8,l+2.5]);const E=(t,a,s)=>{const m=w[t+","+a];if(m!==void 0){for(let d=1;d<=s;d++)x(t,m+d,a,6);for(let d=-2;d<=2;d++)for(let h=-2;h<=2;h++)for(let g=s-2;g<=s+1;g++)Math.abs(d)+Math.abs(h)+(g>s-1?1.5:0)>3.2||d===0&&h===0&&g<=s||K(t+d*3+g,a+h*5)>.9||b(t+d,m+g,a+h)||x(t+d,m+g,a+h,7);return m+s}},S=E(-6,-5,5)??10;E(-10,-1,4),E(-2,9,4),E(3,9,5),E(-9,8,3),_.tree=[-6,S+4,-5];const y=9,R=-6,T=w["9,-6"]??5;for(let t=T+1;t<=T+9;t++)for(let a=y;a<y+2;a++)for(let s=R;s<R+2;s++)x(a,t,s,t===T+9?12:t%3===0?13:3);x(y,T+10,R,17),f0.push([y+.5,T+10.5,R+.5]),_.tower=[y+1,T+13,R+1],J=5;for(let t=0;t<70;t++){const a=Math.floor(M()*30-15),s=Math.floor(M()*30-15),m=w[a+","+s];m===void 0||b(a,m,s)!==1||b(a,m+1,s)||ve.push([a,m+1,s,M()>.5?1:0])}J=11;for(let t=0;t<9;t++){const a=Math.floor(M()*100-50),s=Math.floor(M()*60-30),m=31+Math.floor(M()*3),d=4+Math.floor(M()*6),h=3+Math.floor(M()*4);for(let g=0;g<d;g++)for(let u=0;u<h;u++)M()>.18&&B0.push([a+g,m,s+u,a])}}let _0=null;const N0={wide:{x0:-8,y0:14,z:-12,w:8,h:4.5,legs:!0},narrow:{x0:0,y0:1,z:13,w:8,h:4.5,legs:!1}};let B=N0.wide;function oe(n){_0?l0.set(_0):_0=l0.slice(),B=n?N0.narrow:N0.wide;const{x0:c,z:o,w:r,y0:e}=B,i=Math.ceil(B.h);for(let l=c-1;l<=c+r;l++)for(let v=e-1;v<=e+i;v++)x(l,v,o,v===e+i?12:18);if(B.legs)for(const l of[c+2,c+r-3]){if(w[l+","+o]===void 0)continue;let v=e-2;for(;v>$&&!b(l,v,o);)x(l,v--,o,6)}_.screen=[c+r/2,e+i+1.5,o+1]}const O0=[],f0=[],B0=[],ve=[],Ze=()=>{const{x0:n,z:c,w:o,h:r}=B,e=B.y0+(Math.ceil(r)-r)/2,i=c+1.03;return[[n,e,i],[n+o,e,i],[n+o,e+r,i],[n,e+r,i]]},Z=[{n:[1,0,0],c:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},{n:[-1,0,0],c:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]]},{n:[0,1,0],c:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]},{n:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},{n:[0,0,1],c:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]]},{n:[0,0,-1],c:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]}],ne=n=>n!==0&&n!==5&&n!==11,re=[[0,0],[0,1],[1,1],[1,0]],j=12;function ae(){const n=[],c=[],o=(r,e,i,l,v,E,S,y=0,R=1,T=[0,0,0],t=R)=>{const s=Z[v].c.map(m=>[e+T[0]+m[0]*R,i+T[1]+m[1]*t,l+T[2]+m[2]*R]);for(const m of[0,1,2,0,2,3])r.push(s[m][0],s[m][1],s[m][2],v,E,y,S[0],S[1],S[2],S[3],re[m][0],re[m][1])};for(let r=-L;r<I-L;r++)for(let e=-L;e<I-L;e++)for(let i=$;i<v0;i++){const l=b(r,i,e);l&&Z.forEach((v,E)=>{const S=b(r+v.n[0],i+v.n[1],e+v.n[2]);if(l===5?E!==2||S:ne(S))return;const y=v.n[0]!==0?0:v.n[1]!==0?1:2,[R,T]=[0,1,2].filter(a=>a!==y),t=v.c.map(a=>{const s=a[R]?1:-1,m=a[T]?1:-1,d=[r+v.n[0],i+v.n[1],e+v.n[2]],h=(u0,m0)=>{const O=[...d];return O[R]+=u0,O[T]+=m0,ne(b(O[0],O[1],O[2]))?1:0},g=h(s,0),u=h(0,m),U=h(s,m);return g&&u?0:3-(g+u+U)});o(l===5?c:n,r,i,e,E,l,t)})}for(const r of B0)Z.forEach((e,i)=>{i!==2&&i!==3&&B0.some(l=>l[0]===r[0]+e.n[0]&&l[2]===r[2]+e.n[2]&&l[1]===r[1])||o(n,r[0],r[1],r[2],i,11,[3,3,3,3],r[3])});for(const[r,e,i,l]of ve)Z.forEach((v,E)=>{E===3||b(r,e,i)||(o(n,r,e,i,E,20,[3,3,3,3],0,.12,[.44,0,.44],.34),o(n,r,e,i,E,20,[3,3,3,3],1+l,.3,[.35,.3,.35],.24))});{const{x0:r,z:e,w:i,h:l}=B,v=e+1.03,E=B.y0+(Math.ceil(l)-l)/2,S=[[r+i,E,1,0],[r+i,E+l,1,1],[r,E+l,0,1],[r,E,0,0]];for(const y of[0,1,2,0,2,3])n.push(S[y][0],S[y][1],v,4,19,0,3,3,3,3,S[y][2],S[y][3])}return O0.forEach(r=>{for(let e=0;e<14;e++)Z.forEach((i,l)=>o(c,r[0]-.12,r[1],r[2]-.12,l,16,[3,3,3,3],e,.24))}),{solid:new Float32Array(n),clear:new Float32Array(c)}}const Ve=`
attribute vec3 aPos; attribute vec3 aInfo; attribute vec4 aAo; attribute vec2 aUv;
uniform mat4 uVP; uniform float uTime; uniform vec3 uCam;
varying vec3 vPos; varying float vFace; varying float vType; varying vec4 vAo; varying vec2 vUv; varying float vDist; varying float vSeed; varying float vEdge;
void main(){
  vec3 p = aPos; float t = aInfo.y;
  vSeed = 0.0; vEdge = 1.0;
  if (t == 11.0) {
    // move a whole cloud as one piece (wrapping per vertex used to smear blocks across the sky)
    float ax = aInfo.z;
    float sx = mod(ax + uTime * 0.5 + 60.0, 120.0) - 60.0;
    p.x += sx - ax;
    vEdge = 1.0 - smoothstep(40.0, 58.0, abs(sx));
  }
  if (t == 5.0) { p.y -= 0.14 + 0.05 * sin(uTime * 1.4 + p.x * 0.8 + p.z * 0.6); }
  if (t == 16.0) {
    float s = aInfo.z;
    float k = fract(uTime * 0.22 + s * 0.137);
    p.y += k * 7.0; p.x += sin(s * 3.1 + k * 6.0) * 1.2 * k; p.z += cos(s * 1.7 + k * 5.0) * 1.2 * k;
    vSeed = k;
  }
  if (t == 20.0) vSeed = aInfo.z;
  vPos = aPos; vFace = aInfo.x; vType = t; vAo = aAo; vUv = aUv; vDist = length(p - uCam);
  gl_Position = uVP * vec4(p, 1.0);
}`,ze=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vPos; varying float vFace; varying float vType; varying vec4 vAo; varying vec2 vUv; varying float vDist; varying float vSeed; varying float vEdge;
uniform vec3 uSky; uniform float uDay; uniform float uTimeF; uniform vec3 uSun; uniform float uFog;
uniform sampler2D uVid; uniform float uVidOn; uniform vec3 uL[4]; uniform vec3 uLc[4];
float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main(){
  float t = floor(vType + 0.5);
  vec2 uv = vFace < 1.5 ? vPos.zy : (vFace < 3.5 ? vPos.xz : vPos.xy);
  vec2 cell = floor(uv + 0.0001);
  vec2 tx = floor(fract(uv + 0.0001) * 8.0);
  float n = h21(tx + cell * 17.0 + vType * 3.1);
  float n2 = h21(floor(tx * 0.5) + cell * 13.0 + vType);
  float ly = fract(vPos.y + 0.0001);
  bool top = vFace > 1.5 && vFace < 2.5;
  bool side = vFace < 1.5 || vFace > 3.5;
  bool rim = tx.x == 0.0 || tx.y == 0.0 || tx.x == 7.0 || tx.y == 7.0;
  vec3 c = vec3(1.0); float emit = 0.0; float alpha = 1.0;
  if (t == 1.0) {
    float tint = 0.93 + 0.12 * h21(floor(cell / 3.0) + 7.0);
    vec3 g = mix(vec3(0.33, 0.64, 0.21), vec3(0.45, 0.76, 0.27), n) * tint;
    if (top && n2 > 0.82) g *= 1.08;
    vec3 d = mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n);
    if (n < 0.12) d *= 0.82;
    c = top ? g : (side && ly > 0.74 - step(0.6, n) * 0.13 - step(0.85, n2) * 0.12 ? g * 0.9 : d);
  } else if (t == 2.0) { c = mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n); if (n < 0.12) c *= 0.82; }
  else if (t == 3.0 || t == 15.0) {
    c = mix(vec3(0.44, 0.45, 0.47), vec3(0.54, 0.55, 0.57), n) * (0.92 + 0.12 * n2);
    if (rim) c *= 0.94;
    if (t == 15.0 && n > 0.78) { c = vec3(0.95, 0.20, 0.25); emit = 0.35; }
  }
  else if (t == 4.0) c = mix(vec3(0.86, 0.80, 0.58), vec3(0.93, 0.88, 0.66), n);
  else if (t == 5.0) {
    float w = 0.5 + 0.5 * sin(uTimeF * 1.6 + (tx.x + cell.x * 8.0) * 0.6 + (tx.y + cell.y * 8.0) * 0.4);
    c = mix(vec3(0.14, 0.40, 0.76), vec3(0.30, 0.60, 0.94), w * 0.7 + n * 0.3);
    if (w > 0.93 && n > 0.6) c = mix(c, vec3(0.9, 0.96, 1.0), 0.55 * uDay);
    alpha = 0.84;
  }
  else if (t == 6.0) c = top ? mix(vec3(0.62, 0.48, 0.30), vec3(0.50, 0.37, 0.22), step(0.5, fract(length(fract(uv) - 0.5) * 4.0))) : mix(vec3(0.33, 0.24, 0.15), vec3(0.42, 0.31, 0.19), step(0.5, fract(tx.x * 0.5)) * 0.6 + n * 0.4);
  else if (t == 7.0) { c = mix(vec3(0.19, 0.48, 0.16), vec3(0.29, 0.63, 0.22), n); if (n > 0.86) c *= 0.55; if (n2 > 0.9) c *= 1.12; }
  else if (t == 8.0) {
    c = mix(vec3(0.70, 0.53, 0.33), vec3(0.78, 0.61, 0.39), n);
    if (mod(tx.y, 4.0) == 0.0) c *= 0.8;
    if (tx.x == (mod(floor(tx.y / 4.0) + cell.x + cell.y, 2.0) == 0.0 ? 2.0 : 6.0)) c *= 0.86;
  }
  else if (t == 9.0) { c = mix(vec3(0.07, 0.05, 0.10), vec3(0.13, 0.09, 0.18), n); if (n > 0.9) c = vec3(0.32, 0.22, 0.45); }
  else if (t == 10.0) { float f = 0.5 + 0.5 * sin(uTimeF * 2.3 + n * 6.28); c = mix(vec3(0.94, 0.44, 0.17), vec3(1.0, 0.78, 0.38), n * 0.6 + f * 0.4); emit = 1.0; }
  else if (t == 11.0) { c = vec3(1.0); emit = 0.55; }
  else if (t == 12.0) { c = mix(vec3(0.83, 0.16, 0.20), vec3(0.95, 0.20, 0.25), n); if (rim) c *= 0.9; }
  else if (t == 13.0) { c = mix(vec3(0.20, 0.30, 0.42), vec3(1.0, 0.78, 0.42), 1.0 - uDay); emit = 1.0 - uDay; if (tx.x == 3.0 || tx.y == 3.0) c *= 0.6; }
  else if (t == 14.0) { c = mix(vec3(0.89, 0.47, 0.10), vec3(0.95, 0.56, 0.16), n); if (mod(tx.x, 3.0) == 0.0) c *= 0.85; if (top) c = vec3(0.40, 0.55, 0.18); }
  else if (t == 16.0) { c = vec3(1.0, 0.62, 0.25); emit = 1.0; alpha = 1.0 - vSeed; }
  else if (t == 17.0) { c = vec3(1.0, 0.82, 0.45); emit = 1.0; }
  else if (t == 18.0) {
    if (vFace > 4.5) { c = mix(vec3(0.40, 0.29, 0.18), vec3(0.47, 0.35, 0.22), n); if (mod(tx.y, 4.0) == 0.0) c *= 0.78; } // the back: dark oak boards
    else { c = mix(vec3(0.10, 0.11, 0.13), vec3(0.15, 0.16, 0.19), n); if (rim) c *= 0.8; }
  }
  else if (t == 19.0) {
    // the trailer: video (or its poster) on the screen, slightly lifted so it reads at night too
    vec3 v = texture2D(uVid, vUv).rgb;
    vec2 q = vUv - 0.5;
    c = mix(vec3(0.05, 0.05, 0.07), v, uVidOn) * (1.0 - dot(q, q) * 0.5);
    emit = 0.88;
  }
  else if (t == 20.0) { c = vSeed < 0.5 ? vec3(0.27, 0.55, 0.18) : (vSeed < 1.5 ? vec3(0.93, 0.20, 0.24) : vec3(1.0, 0.84, 0.25)); }
  else if (t == 21.0) { c = top ? mix(vec3(0.56, 0.45, 0.30), vec3(0.64, 0.52, 0.35), n) : mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n); if (top && n2 > 0.8) c *= 0.85; }

  // light: hemisphere ambient + sun, Minecraft-style per-face shade, smooth (bilinear, texel-snapped) AO
  float face = top ? 1.0 : (vFace < 3.5 && vFace > 2.5 ? 0.5 : (vFace < 1.5 ? 0.82 : 0.7));
  vec3 nrm = vFace < 0.5 ? vec3(1,0,0) : vFace < 1.5 ? vec3(-1,0,0) : vFace < 2.5 ? vec3(0,1,0) : vFace < 3.5 ? vec3(0,-1,0) : vFace < 4.5 ? vec3(0,0,1) : vec3(0,0,-1);
  float sun = max(dot(nrm, uSun), 0.0);
  float hemi = nrm.y * 0.5 + 0.5;
  vec3 dayL = mix(vec3(0.50, 0.45, 0.40), vec3(0.66, 0.68, 0.72), hemi) + vec3(0.47, 0.43, 0.36) * sun;
  vec3 nightL = mix(vec3(0.13, 0.13, 0.22), vec3(0.21, 0.25, 0.43), hemi) + vec3(0.10, 0.12, 0.22) * sun;
  vec2 au = (floor(vUv * 8.0) + 0.5) / 8.0;
  float a = mix(mix(vAo.x, vAo.y, au.y), mix(vAo.w, vAo.z, au.y), au.x) / 3.0;
  float ao = t == 16.0 || t == 11.0 || t == 19.0 ? 1.0 : 0.5 + 0.5 * a * (2.0 - a);
  vec3 L = mix(nightL, dayL, uDay);
  // warm point lights: forge lava, lanterns; a cool spill from the screen (stronger at night)
  vec3 pl = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 d = uL[i] - vPos; float dd = dot(d, d);
    pl += uLc[i] * max(dot(nrm, normalize(d)) * 0.6 + 0.4, 0.0) / (1.0 + dd * 0.09);
  }
  L += pl * (0.25 + 0.95 * (1.0 - uDay));
  vec3 col = c * L * face * ao;
  col = mix(col, c, emit);
  float fog = smoothstep(34.0, 95.0, vDist) * uFog;
  // the underside of the island dissolves into the sky
  fog = max(fog, smoothstep(-4.0, -17.0, vPos.y) * 0.5 * uFog);
  if (t == 11.0 && uFog < 0.5) discard;
  if (t == 11.0) fog = max(fog * 0.5, 1.0 - vEdge);
  if (t == 19.0) fog *= 0.35;
  col = mix(col, uSky, fog);
  if (t == 16.0 && alpha < 0.15) discard;
  gl_FragColor = vec4(col, alpha);
}`,Ge=`attribute vec4 aP; uniform mat4 uVP; uniform float uScale; varying float vK;
void main(){ vK = aP.w; vec4 p = uVP * vec4(aP.xyz, 1.0); gl_Position = p.xyww; gl_PointSize = (aP.w > 1.5 ? 46.0 : (aP.w > 0.5 ? 46.0 : 2.0 + step(0.6, fract(aP.x * 7.3)) * 2.0)) * uScale; }`,qe=`precision mediump float; varying float vK; uniform float uDay; uniform vec3 uSky;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  if (vK < 0.5) { gl_FragColor = vec4(vec3(1.0, 0.98, 0.9), (1.0 - uDay) * 0.9); return; }
  if (vK < 1.5) { float r = max(abs(q.x), abs(q.y)); vec3 c = r > 0.36 ? vec3(1.0, 0.86, 0.45) : vec3(1.0, 0.97, 0.78); gl_FragColor = vec4(c, uDay); return; }
  float r = max(abs(q.x), abs(q.y)); vec3 c = vec3(0.86, 0.88, 0.94); if (q.x > 0.05 && q.y < -0.05 && q.x < 0.25) c *= 0.8; gl_FragColor = vec4(c, (1.0 - uDay) * step(r, 0.5));
}`;let ue=[],me=[];function ce(n,c,o,r,e){const i=Q(c),l=Q(I0([0,1,0],i)),v=[n[0]-l[0]*r,n[1]-e,n[2]-l[2]*r];return{pos:[v[0]+i[0]*o,v[1]+i[1]*o,v[2]+i[2]*o],at:v}}function We(){const n=[["house",[.9,.62,1.5]],["tree",[-1.3,.62,.7]],["forge",[1.4,.7,.9]],["tower",[1.25,.55,-1.05]]];ue=[{pos:[30,26,44],at:[-7,5,6]},...n.map(([c,o])=>ce(_[c],o,27,-7,1.5))],me=[{pos:[30,32,40],at:[0,1,0]},...n.map(([c,o])=>ce(_[c],o,30,0,3))]}function Ye(n,c=!1){const o=c?me:ue,r=o.length-1,e=Math.min(r-1e-6,Math.max(0,n*r)),i=Math.floor(e),l=U0(e-i);return{pos:s0(o[i].pos,o[i+1].pos,l),at:s0(o[i].at,o[i+1].at,l)}}function je(n){const{canvas:c}=n,o=new URLSearchParams(location.search).get("poster")==="cut",r=c.getContext("webgl",{antialias:!1,alpha:o,premultipliedAlpha:!1,powerPreference:"high-performance",preserveDrawingBuffer:new URLSearchParams(location.search).has("poster")});if(!r)throw new Error("no webgl");const e=r;ke(),We();let l=(()=>{const f=c.getBoundingClientRect();return f.width/Math.max(1,f.height)<.9})();oe(l);const v=ae(),E=(f,A)=>{const p=e.createShader(f);if(e.shaderSource(p,A),e.compileShader(p),!e.getShaderParameter(p,e.COMPILE_STATUS))throw new Error(e.getShaderInfoLog(p)||"shader");return p},S=(f,A)=>{const p=e.createProgram();if(e.attachShader(p,E(e.VERTEX_SHADER,f)),e.attachShader(p,E(e.FRAGMENT_SHADER,A)),e.linkProgram(p),!e.getProgramParameter(p,e.LINK_STATUS))throw new Error("link: "+e.getProgramInfoLog(p));return p},y=S(Ve,ze),R=S(Ge,qe),T=new Float32Array(v.solid.length+v.clear.length);T.set(v.solid),T.set(v.clear,v.solid.length);const t=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,t),e.bufferData(e.ARRAY_BUFFER,T,e.STATIC_DRAW);let a=v.solid.length/j,s=v.clear.length/j;const m=f=>{if(f===l)return;l=f,oe(f);const A=ae(),p=new Float32Array(A.solid.length+A.clear.length);p.set(A.solid),p.set(A.clear,A.solid.length),e.bindBuffer(e.ARRAY_BUFFER,t),e.bufferData(e.ARRAY_BUFFER,p,e.STATIC_DRAW),a=A.solid.length/j,s=A.clear.length/j;const N=_.screen;C0.set([N[0],N[1]-4.5,N[2]+2.5],9)};J=3;const d=[];for(let f=0;f<260;f++){const A=M()*Math.PI*2,p=Math.acos(M()*.9);d.push(Math.cos(A)*Math.sin(p)*200,Math.cos(p)*200,Math.sin(A)*Math.sin(p)*200,0)}d.push(0,0,0,1,0,0,0,2);const h=new Float32Array(d),g=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,g),e.bufferData(e.ARRAY_BUFFER,h,e.DYNAMIC_DRAW);const u=(f,A)=>e.getUniformLocation(f,A),U=u(y,"uVP"),u0=u(y,"uTime"),m0=u(y,"uCam"),O=u(y,"uSky"),de=u(y,"uTimeF"),he=u(y,"uDay"),Ae=u(y,"uSun"),ye=u(y,"uFog"),xe=u(R,"uVP"),ge=u(R,"uScale"),pe=u(R,"uDay"),d0=e.getAttribLocation(y,"aPos"),h0=e.getAttribLocation(y,"aInfo"),A0=e.getAttribLocation(y,"aAo"),y0=e.getAttribLocation(y,"aUv"),x0=e.getAttribLocation(R,"aP"),Ee=u(y,"uVid"),Re=u(y,"uVidOn"),Se=u(y,"uL"),Te=u(y,"uLc"),g0=_.screen,C0=new Float32Array([...O0[0].map((f,A)=>A===1?f-5:f),...f0[0],...f0[1],g0[0],g0[1]-4.5,g0[2]+2.5]),Pe=new Float32Array([2.4,1.1,.35,1.3,.95,.5,1.3,.95,.5,.35,.42,.6]),p0=e.createTexture();e.bindTexture(e.TEXTURE_2D,p0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([12,13,16,255]));for(const[f,A]of[[e.TEXTURE_MIN_FILTER,e.LINEAR],[e.TEXTURE_MAG_FILTER,e.LINEAR],[e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE],[e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE]])e.texParameteri(e.TEXTURE_2D,f,A);let k0=0,E0=!1;const V0=f=>{try{e.bindTexture(e.TEXTURE_2D,p0),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,f),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),k0=1}catch{}};if(n.poster){const f=new Image;f.decoding="async",f.onload=()=>{e0||(V0(f),V||G(performance.now()))},f.src=n.poster}const P=n.video;let e0=!1;if(P){const f=()=>{E0=!0},A=P.requestVideoFrameCallback?.bind(P);if(A){const p=()=>{f(),A(p)};A(p)}P.addEventListener("playing",()=>{e0=!0,f()}),P.addEventListener("pause",()=>{e0=!1}),P.addEventListener("timeupdate",()=>{A||f()})}const Fe=()=>{P&&!n.still&&P.play().catch(()=>{})},Le=()=>{P&&!P.paused&&P.pause()};e.enable(e.DEPTH_TEST),e.enable(e.BLEND),e.blendFunc(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA);let C=0,k=0,t0=1,R0=0,V=!1,S0=!0,z0=0,T0=0,be=performance.now(),G0=0,q0=0,W0=0,P0=0,F0=0,o0=0,L0=null,z=1,Y0=0;const H0=()=>{const f=c.getBoundingClientRect();t0=Math.min(window.devicePixelRatio||1,2)*(f.width<700,.5),C=Math.max(2,Math.round(f.width*t0)),k=Math.max(2,Math.round(f.height*t0)),(c.width!==C||c.height!==k)&&(c.width=C,c.height=k)};H0(),new ResizeObserver(()=>{H0(),m(C/k<.9),V||G(performance.now())}).observe(c);const we=[.53,.75,.93],Me=[.98,.66,.46],De=[.05,.06,.13];function G(f){const A=n.still?8:(f-be)/1e3-G0,p=o0?Math.min(.1,Math.max(0,(f-o0)/1e3)):1/60;o0=f;const N=i0=>1-Math.pow(1-i0,p*60);T0+=(z0-T0)*(n.still?1:N(.075)),P0+=(q0-P0)*N(.05),F0+=(W0-F0)*N(.05),L0!==null?z+=(L0-z)*(n.still?1:N(.04)):n.still||(Y0=A/70%1,z=Math.min(1,Math.max(0,.5+.9*Math.cos(Y0*Math.PI*2))));const q=z,Z0=(1-q)*Math.PI*.85+.35,r0=Q([Math.cos(Z0)*.8,Math.sin(Z0)*.9+.1,.45]),_e=Math.max(0,1-Math.abs(q-.55)*4.5);let W=s0(De,we,q);W=s0(W,Me,_e*.75);const j0=C/k<.9,Y=o?{pos:[40,34,50],at:[0,-1,0]}:Ye(T0,j0),Q0=(n.still?0:Math.sin(A*.11)*.06)+P0*.06,J0=Math.cos(Q0),$0=Math.sin(Q0),a0=ie(Y.pos,Y.at),ee=[Y.at[0]+a0[0]*J0-a0[2]*$0,Y.pos[1]+F0*1.5+(n.still?0:Math.sin(A*.37)*.4),Y.at[2]+a0[0]*$0+a0[2]*J0],Ie=Be((j0?52:38)*Math.PI/180,C/k,.5,400),F=Ce(Ie,Oe(ee,Y.at));e.viewport(0,0,C,k),e.clearColor(W[0],W[1],W[2],o?0:1),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);const H=[r0[0]*190,r0[1]*190,r0[2]*190];h.set([H[0],H[1],H[2],1,-H[0],Math.abs(H[1])*.8+60,-H[2],2],260*4),e.useProgram(R),e.bindBuffer(e.ARRAY_BUFFER,g),e.bufferSubData(e.ARRAY_BUFFER,260*16,h.subarray(260*4)),e.enableVertexAttribArray(x0),e.vertexAttribPointer(x0,4,e.FLOAT,!1,16,0),e.uniformMatrix4fv(xe,!1,F),e.uniform1f(ge,t0*2),e.uniform1f(pe,q),o||(e.disable(e.DEPTH_TEST),e.drawArrays(e.POINTS,0,262),e.enable(e.DEPTH_TEST)),e.disableVertexAttribArray(x0),P&&E0&&e0&&P.readyState>=2&&(E0=!1,V0(P)),e.useProgram(y),e.bindBuffer(e.ARRAY_BUFFER,t);const c0=j*4;if(e.enableVertexAttribArray(d0),e.vertexAttribPointer(d0,3,e.FLOAT,!1,c0,0),e.enableVertexAttribArray(h0),e.vertexAttribPointer(h0,3,e.FLOAT,!1,c0,12),e.enableVertexAttribArray(A0),e.vertexAttribPointer(A0,4,e.FLOAT,!1,c0,24),e.enableVertexAttribArray(y0),e.vertexAttribPointer(y0,2,e.FLOAT,!1,c0,40),e.uniformMatrix4fv(U,!1,F),e.uniform1f(u0,A),e.uniform1f(de,A%600),e.uniform3fv(m0,ee),e.uniform3fv(O,W),e.uniform1f(ye,o?0:1),e.uniform1f(he,q),e.uniform3fv(Ae,r0),e.uniform3fv(Se,C0),e.uniform3fv(Te,Pe),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,p0),e.uniform1i(Ee,0),e.uniform1f(Re,k0),e.drawArrays(e.TRIANGLES,0,a),e.depthMask(!1),e.drawArrays(e.TRIANGLES,a,s),e.depthMask(!0),e.disableVertexAttribArray(d0),e.disableVertexAttribArray(h0),e.disableVertexAttribArray(A0),e.disableVertexAttribArray(y0),n.onFrame){const i0=c.getBoundingClientRect();n.onFrame(D=>{const Ue=F[0]*D[0]+F[4]*D[1]+F[8]*D[2]+F[12],Ne=F[1]*D[0]+F[5]*D[1]+F[9]*D[2]+F[13],w0=F[3]*D[0]+F[7]*D[1]+F[11]*D[2]+F[15];return[(Ue/w0*.5+.5)*i0.width,(1-(Ne/w0*.5+.5))*i0.height,w0]},{t:A,day:q})}}const K0=f=>{V&&(G(f),R0=requestAnimationFrame(K0))};let n0=0;const b0=()=>{V||n.still||!S0||document.hidden||(V=!0,o0=0,n0&&(G0+=(performance.now()-n0)/1e3,n0=0),Fe(),R0=requestAnimationFrame(K0))},X0=()=>{V&&(V=!1,cancelAnimationFrame(R0),n0=performance.now(),Le())};return document.addEventListener("visibilitychange",()=>document.hidden?X0():b0()),new IntersectionObserver(([f])=>{S0=f.isIntersecting,S0?b0():X0()}).observe(c),G(performance.now()),b0(),{setProgress(f){z0=f,n.still&&G(performance.now())},setPointer(f,A){q0=f,W0=A},setDay(f){L0=f,n.still&&f!==null&&(z=f,G(performance.now()))},get day(){return z}}}export{_ as ANCHORS,je as createWorld,Ze as screenCorners};
