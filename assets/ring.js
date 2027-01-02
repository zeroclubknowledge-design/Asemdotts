/*! Built from motion-kit/src */
(()=>{var I=(t,o,r)=>()=>{if(r)throw r[0];try{return t&&(o=t(t=0)),o}catch(e){throw r=[e],e}};var y=(t,o)=>()=>{try{return o||t((o={exports:{}}).exports,o),o.exports}catch(r){throw o=0,r}};function R(t,o={gone:0,flash:0}){let r=matchMedia("(prefers-reduced-motion: reduce)").matches;if(navigator.deviceMemory<4)return o;let e=t.getContext("webgl2",{alpha:!0,antialias:!1,powerPreference:"low-power"});if(!e)return o;let s=e.createProgram();for(let[i,n]of[[e.VERTEX_SHADER,F],[e.FRAGMENT_SHADER,L]]){let g=e.createShader(i);e.shaderSource(g,n),e.compileShader(g),e.attachShader(s,g)}if(e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS))return o;e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let p=e.getAttribLocation(s,"p");e.enableVertexAttribArray(p),e.vertexAttribPointer(p,2,e.FLOAT,!1,0,0);let a=Object.fromEntries(["uRes","uTime","uGone","uIn","uFlash"].map(i=>[i,e.getUniformLocation(s,i)])),l=0,f=!0,c=!1,m=0,u=.75,h=0,x=0,E=performance.now(),v=i=>{let n=(i-E)/1e3;x=o.gone,e.viewport(0,0,t.width,t.height),e.uniform2f(a.uRes,t.width,t.height),e.uniform1f(a.uTime,r?8:8+n),e.uniform1f(a.uGone,o.gone),e.uniform1f(a.uFlash,o.flash),e.uniform1f(a.uIn,r?1:1-(1-Math.min(1,n/1.6))**3),e.drawArrays(e.TRIANGLES,0,3)},d=()=>{let i=Math.min(1,devicePixelRatio||1)*u;t.width=Math.max(1,Math.round(t.clientWidth*i)),t.height=Math.max(1,Math.round(t.clientHeight*i)),c||v(performance.now())},b=i=>{if(l=0,!(!f||c)){if(i-m>23){let n=i-m;m=i,n<400&&(h=n>55?h+1:Math.max(0,h-1)),h>24&&u>.35?(u=.35,h=0,d()):(o.gone<1||x<1)&&v(i)}r||(l=requestAnimationFrame(b))}},w=()=>{!l&&f&&!c&&(l=requestAnimationFrame(b))};return new ResizeObserver(d).observe(t),new IntersectionObserver(([i])=>{f=i.isIntersecting,w()}).observe(t),t.addEventListener("webglcontextlost",i=>{i.preventDefault(),c=!0,t.parentElement.classList.remove("lit")}),d(),t.parentElement.classList.add("lit"),w(),o}function A(t){let o=()=>{let r=new Date;t.innerHTML=r.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})+"<br>"+r.toLocaleTimeString("en-GB")};o(),setInterval(o,1e3)}var F,L,T=I(()=>{F=`#version 300 es
in vec2 p; void main(){gl_Position=vec4(p,0.,1.);}`,L=`#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime,uGone,uIn,uFlash;
out vec4 color;
const vec3 VIOLET=vec3(.52,.31,1.),PINK=vec3(1.,.42,.76);
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float wide=smoothstep(.7,1.3,uRes.x/uRes.y),r=length(p),t=uTime;
  vec2 d=p/max(r,1e-4);
  // It breathes and bends, so it never reads as a perfect circle.
  float bend=(noise(vec3(d*1.3,t*.16))-.5)*.15+(noise(vec3(d*2.6+7.,t*.11))-.5)*.05,s=r+bend;
  float hole=mix(.36,.41,wide)+uGone*uGone*.7+uGone*.5+(1.-uIn)*.35;
  // Strands: fine across the ring, long around it.
  float a=noise(vec3(d*1.4,s*21.-t*.10)),b=noise(vec3(d*1.9+3.,s*52.+t*.13)),c=noise(vec3(d*2.6-5.,s*118.-t*.08));
  float silk=pow(a,2.6)*1.35+pow(b,2.6)*1.05*(.3+a)+pow(c,3.)*.55*(.2+a);
  float ring=smoothstep(hole-.015,hole+.17,s)*(1.-smoothstep(hole+.24,hole+.62,s));
  // Brightest along the long side of the screen, almost dark across the short one.
  float along=mix(abs(d.y),abs(d.x),wide),side=mix(.05,1.,smoothstep(.5,.99,along));
  side=mix(side,1.,uFlash*.7);
  float light=silk*ring*side*uIn*(1.+uFlash*.9)*(1.-smoothstep(.75,1.,uGone));
  float turn=mix(-d.y,d.x,wide)*.55+(noise(vec3(d*1.1+2.,t*.07+s*1.5))-.5)*.9;
  vec3 tint=mix(VIOLET,PINK,smoothstep(.12,.85,turn)*.85);
  vec3 rgb=tint*tint*.5*smoothstep(0.,.28,light)*.8;
  rgb=mix(rgb,tint,smoothstep(.2,.68,light));
  rgb=mix(rgb,mix(tint,vec3(1.),.74),smoothstep(.68,1.25,light));
  float alpha=clamp(max(rgb.r,max(rgb.g,rgb.b)),0.,1.);
  color=vec4(rgb*mix(smoothstep(0.,.1,alpha),1.,.3),alpha);
}`});var G=y(()=>{T();window.LIGHT={lightRing:R,clock:A}});G();})();
