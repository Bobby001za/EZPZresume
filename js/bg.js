// The liquid blob from bobby001za.github.io, which turns into a 3D CV page as the CV fills up.
// Drawn small and scaled up. On the guide screens it only draws while it's changing, to save battery.
const FS = `precision highp float;
uniform vec2 r;uniform float t,k,sc,dim,L;uniform vec2 off,ms;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float rbox(vec3 p,vec3 b,float q){vec3 d=abs(p)-b+q;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-q;}
vec3 pal(float x){x=fract(x)*3.;vec3 a=vec3(0.,.94,1.),b=vec3(.55,.36,1.),c=vec3(1.,.17,.84);return x<1.?mix(a,b,x):(x<2.?mix(b,c,x-1.):mix(c,a,x-2.));}
vec3 xf(vec3 p){p/=sc;p.xz*=rot(.42*sin(t*.35)+ms.x*.4);p.yz*=rot(.12*sin(t*.27)-ms.y*.25);return p;}
vec3 bend(vec3 p){p.z+=.10*sin(p.y*1.9+t*.5)+.05*p.x*p.x;return p;}
float page(vec3 p){vec3 q=bend(p);float d=rbox(q,vec3(.76,1.02,.055),.05);
  d=min(d,rbox(q-vec3(-.09,.07,-.17),vec3(.76,1.02,.03),.03));return d;}
float map(vec3 p){p=xf(p);float d=mix(length(p)-.95,page(p),k);
  float w=sin(p.x*2.6+t*1.4)*sin(p.y*3.7-t*1.3)*sin(p.z*2.9+t*1.1)+.5*sin(p.x*7.+p.y*5.-t*2.4)*sin(p.z*6.+t*1.7);
  return (d+w*(mix(.06,.004,k)+.075*sin(3.14159*k)))*sc*.7;}
vec3 nrm(vec3 p){vec2 e=vec2(.003,-.003);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
// L is 0 in dark mode and 1 in light mode. Light mode tints the page where dark mode glows.
vec3 base(){return mix(vec3(.027,.024,.051),vec3(.953,.941,.984),L);}
vec3 bg(vec2 u){float g=exp(-length(u-off)*1.5);vec3 c=base()+mix(vec3(.09,.035,.16)*g,-vec3(.13,.17,.02)*g,L);
  for(int i=0;i<3;i++){float f=float(i),y=.3*sin(u.x*1.2+t*.22+f*2.1)+.1*sin(u.x*2.9-t*.35+f)-.25+f*.24;vec3 q=pal(f*.33+t*.03);c+=mix(q*.05,(q-1.)*.10,L)*exp(-abs(u.y-y)*30.);}return c;}
float bar(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return 1.-smoothstep(0.,.018,max(d.x,d.y));}
float ink(vec2 p){float m=bar(p,vec2(-.22,.76),vec2(.34,.06));m=max(m,bar(p,vec2(-.32,.60),vec2(.24,.025))*.6);
  for(int i=0;i<3;i++){float y=.36-float(i)*.42;m=max(m,bar(p,vec2(-.38,y),vec2(.18,.035)));
    m=max(m,bar(p,vec2(-.02,y-.12),vec2(.54,.02))*.55);m=max(m,bar(p,vec2(-.10,y-.20),vec2(.46,.02))*.55);}return m;}
void main(){vec2 u=(gl_FragCoord.xy-.5*r)/r.y,q=u-off;q.y+=.015*sin(t*.7);
  vec3 ro=vec3(0.,0.,4.5),rd=normalize(vec3(q,-1.75)),hq=pal(t*.05),col=bg(u)+mix(hq,hq-1.,L)*exp(-length(q)*3.2)*.1;
  float R=1.75*sc,bb=dot(ro,rd),h=bb*bb-dot(ro,ro)+R*R;
  if(h>0.){float a=max(-bb-sqrt(h),0.),z=-bb+sqrt(h);float px=1.6/(r.y*1.75),e=1e3,am=a;
    for(int i=0;i<80;i++){float d=map(ro+rd*a),c=d/a;if(c<e){e=c;am=a;}if(d<.0008)break;a+=d;if(a>z)break;}
    // e is how close the ray came, so edges fade over a dot instead of stepping
    float cov=1.-smoothstep(px*.15,px,e);if(cov>0.){vec3 p=ro+rd*am,n=nrm(p),v=-rd;float fr=pow(1.-max(dot(n,v),0.),2.6);
      vec3 iri=pal(t*.06+dot(n,vec3(.22,.35,.14))+fr*.45);
      float s1=pow(max(dot(reflect(-normalize(vec3(-.5,.7,.6)),n),v),0.),48.),s2=pow(max(dot(reflect(-normalize(vec3(.7,-.2,.5)),n),v),0.),20.);
      vec3 inner=bg(u+refract(rd,n,.72).xy*.35)*2.2;
      vec3 g=inner*mix(vec3(1.),iri,.6)+iri*.10+iri*fr*1.25+vec3(1.)*s1*.9+iri*s2*.3;
      vec3 l=xf(p),b=bend(l);float on=ink(l.xy)*step(0.,b.z)*smoothstep(.55,1.,k);
      vec3 w=mix(bg(u+refract(rd,n,.72).xy*.35),iri,.26);w=mix(w,iri*.86,clamp(fr*1.2,0.,.9))+vec3(1.)*s1*.8+s2*.12;
      vec3 bar=pal(t*.08+l.y*.35);g=mix(g+(bar*.75+.25)*on,mix(w,bar*vec3(.55,.5,.8),on*.92),L);col=mix(col,g,cov);}}
  col=mix(col,base(),dim);
  gl_FragColor=vec4(col,1.);}`;
const still = matchMedia('(prefers-reduced-motion: reduce)');
export function liquid(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const none = { set() {}, theme() {} };
  if (!gl) return none;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  let U, prog;
  const build = () => {
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Background off:', gl.getProgramInfoLog(prog)); return false; }
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  U = Object.fromEntries(['r', 't', 'k', 'sc', 'dim', 'off', 'ms', 'L'].map(n => [n, gl.getUniformLocation(prog, n)])); return true;
  };
  if (!build()) return none;
  let home = true, goal = 0, k = 0, last = 0, clock = 0, until = 0, scale = 0.75, slow = 0, mx = 0, my = 0, tx = 0, ty = 0, seen = true, raf = 0, light = 0;
  const size = () => { const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); } };
  function paint() {
    size(); const wide = innerWidth > 860, a = canvas.clientWidth / canvas.clientHeight;
    gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, clock); gl.uniform1f(U.k, k); gl.uniform1f(U.L, light); gl.uniform2f(U.ms, mx, my);
    gl.uniform1f(U.sc, home ? (wide ? 0.98 : 0.46) : (wide ? 0.62 : 0.4)); gl.uniform1f(U.dim, home ? 0 : 0.76);
    gl.uniform2f(U.off, home ? (wide ? a * 0.25 : 0) : a * (wide ? 0.4 : 0.3), home ? (wide ? -0.01 : -0.29) : (wide ? 0.3 : 0.36));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0; const dt = now - last;
    if (dt >= 30) {
      last = now; clock += Math.min(dt, 60) / 1000; mx += (tx - mx) * 0.08; my += (ty - my) * 0.08;
      const want = home ? 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, 1.1 - 1.5 * Math.cos(clock * 0.5)))) : goal; k += (want - k) * 0.09;
      const t0 = performance.now(); paint(); gl.finish?.();
      // Slow graphics chip: draw fewer dots
      if (performance.now() - t0 > 24) { if (++slow > 5 && scale > 0.25) { scale *= 0.75; slow = 0; } } else slow = Math.max(0, slow - 1);
    }
    if (seen && !document.hidden && (home || now < until)) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (still.matches) { k = home ? 1 : goal; clock = 2; paint(); } else if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('resize', () => { until = performance.now() + 300; wake(); }); document.addEventListener('visibilitychange', wake);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  addEventListener('scroll', () => { const s = !home || scrollY < canvas.clientHeight; if (s !== seen) { seen = s; if (s) wake(); } }, { passive: true });
  // Phones drop graphics memory when the browser is in the background
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { canvas.width = 1; if (build()) { until = performance.now() + 500; wake(); } });
  wake();
  // Repaints at once, so the picture of the new look is right from its first frame
  return { theme(on) { light = on ? 1 : 0; paint(); }, set(isHome, progress) { if (isHome === home && progress === goal && !isHome) return; home = isHome; goal = progress; seen = true; until = performance.now() + 2600; wake(); } };
}
