/* =========================================================
   gfx.js … 絵をかく機械（WebGL2）
   ---------------------------------------------------------
   かく順番：
     ① 光から見た影の地図 → ② 地面・建物・機体 → ③ 光やけむりの絵
     → ④ 明るい所をにじませる → ⑤ 色を整えて画面へ → ⑥ 敵の弾（いちばん上・くっきり）
   目の位置を少し下・横へずらして見ることで、当たり判定はまっすぐのまま、
   建物や機体の側面が見える「のぞきこむ立体感」を出している。
   ========================================================= */
"use strict";
(function (YD) {
  const VER = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n";
  /* ---------- 目の位置から画面の位置への計算（全部の絵で共通） ---------- */
  // uCam=1 の時だけ、ムービー用の自由なカメラ（遠くほど小さく見える、ふつうの見え方）を使う
  const PROJ = `uniform vec3 uEye;uniform vec2 uHalf;uniform vec2 uShake;uniform mat4 uVP;uniform float uCam;
  vec4 proj(vec3 w){if(uCam>.5)return uVP*vec4(w,1.);float k=1.-w.z/uEye.z;const float n=260.,f=-520.;float kn=1.-n/uEye.z,kf=1.-f/uEye.z;float A=(-kn-kf)/(n-f),B=-kn-A*n;
    return vec4((w.x+uShake.x*k-uEye.x*w.z/uEye.z)/uHalf.x,(w.y+uShake.y*k-uEye.y*w.z/uEye.z)/uHalf.y,A*w.z+B,k);}`;
  /* ---------- 明かり（夜と夜明けを混ぜる）と影 ---------- */
  const LIGHT = `uniform vec3 uKey,uSky,uGnd,uFog,uKeyD,uSkyD,uGndD,uFogD,uL,uRim;uniform vec4 uWave;uniform float uDawn,uTime,uFlash,uLitY,uScroll;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform sampler2D uNoise;
  float dawnAt(vec2 p){float d=length(p-uWave.xy);return max(uDawn,1.-smoothstep(uWave.z-130.,uWave.z,d));}
  float shadowAt(vec3 w,float bias){vec4 s=uSM*vec4(w,1.);vec3 q=s.xyz*.5+.5;if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return 1.;q.z-=bias;vec2 t=vec2(1./1024.);float r=0.;r+=texture(uShadow,q+vec3(-.7,-.3,0.)*t.x);r+=texture(uShadow,q+vec3(.3,-.7,0.)*t.x);r+=texture(uShadow,q+vec3(.7,.3,0.)*t.x);r+=texture(uShadow,q+vec3(-.3,.7,0.)*t.x);return r*.25;}
  float litAt(vec2 p){return smoothstep(uLitY+40.,uLitY-70.,p.y+sin(p.x*.05)*26.);}`;
  /* ---------- ムービーの空：星、雲、朝やけ。遠くの景色は、この空の色にとけていく ---------- */
  const SKY = `uniform vec3 uSkT,uSkH,uSunD,uSunC;uniform vec4 uFg;
  vec3 skyC(vec3 d){float z=max(d.z,0.);vec3 c=mix(uSkH,uSkT,pow(smoothstep(0.,.62,z),.55));float s=max(dot(d,uSunD),0.);c+=uSunC*(pow(s,7.)*.12+pow(s,60.)*.28+smoothstep(.9991,.9996,s)*3.5*uFg.w);return c;}
  vec3 haze(vec3 col,vec3 w,vec3 eye){vec3 v=w-eye;float d=length(v);float k=smoothstep(uFg.x,uFg.y,d)*uFg.z;return mix(col,skyC(normalize(vec3(v.xy,max(v.z,0.)+d*.02))),k);}`;
  const MESH_VS = VER + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aM;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;layout(location=7)in vec4 i3;
  ${PROJ} out vec3 vW,vN,vO,vON;out vec4 vC,vM,vI;
  void main(){vec4 p=vec4(aP,1.);vW=vec3(dot(i0,p),dot(i1,p),dot(i2,p));vN=vec3(dot(i0.xyz,aN),dot(i1.xyz,aN),dot(i2.xyz,aN));vO=aP;vON=aN;vC=aC;vM=aM;vI=i3;gl_Position=proj(vW);}`;
  const MESH_FS = VER + `in vec3 vW,vN,vO,vON;in vec4 vC,vM,vI;out vec4 o;uniform vec3 uEye;uniform float uProp,uGlass,uCam;${LIGHT}${SKY}
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  vec3 env(vec3 r,vec3 sky,vec3 gnd,vec3 key){float t=r.y*.55+r.z*.45;vec3 c=mix(gnd*.6,sky*1.5,smoothstep(-.35,.5,t));c+=key*.55*exp(-pow((t-.32)*6.,2.));c+=key*1.1*pow(max(dot(r,uL),0.),24.);return c;}
  void main(){
    vec3 N=normalize(vN),V=normalize(uEye-vW);if(!gl_FrontFacing&&uGlass>.5)N=-N;
    float lit=dawnAt(vW.xy);vec3 key=mix(uKey,uKeyD,lit),sky=mix(uSky,uSkyD,lit),gnd=mix(uGnd,uGndD,lit),fog=mix(uFog,uFogD,lit);
    float metal=vM.x,gl=vM.y,em=vM.z,ir=vM.w,ao=vC.a;vec3 base=vC.rgb*vC.rgb;
    // 外板の継ぎ目と、板ごとのわずかな色のちがい
    float pl=(1.-ir)*step(.12,metal)*(1.-step(.5,em));
    if(pl>0.){vec3 an=abs(vON);vec2 u=an.z>.55?vO.xy:(an.x>an.y?vO.yz:vO.xz);float S=uProp>.5?14.:5.2;u/=S;u.x+=floor(u.y)*.37;vec2 c=floor(u),f=fract(u),w=fwidth(u)*1.1;vec2 e=smoothstep(w,vec2(0.),min(f,1.-f));float ln=max(e.x,e.y)*(1.-smoothstep(.12,.45,max(w.x,w.y)));float r=h1(c);base*=1.+(r-.5)*.2*pl;base*=1.-ln*.42*pl;gl*=.86+.28*h1(c+7.);}
    float NV=max(dot(N,V),0.);
    if(ir>.05){vec3 q=.5+.5*cos(6.283*(vec3(.0,.33,.62)+NV*1.05+dot(base,vec3(.8,.3,.1))*2.));base=mix(base,base*.55+q*q*.34*(length(base)+.35),ir);}
    float gs=1.-uGlass*.82;float sh=uGlass>.5?.6:shadowAt(vW+N*1.2,.0016);float nl=max(dot(N,uL),0.);
    vec3 F0=mix(vec3(.045),base,metal);vec3 F=F0+(1.-F0)*pow(1.-NV,5.)*gl;
    vec3 hemi=mix(gnd,sky,N.z*.32+N.y*.24+.5);
    vec3 col=base*(1.-metal*.72)*(key*nl*sh+hemi*ao);
    vec3 H=normalize(uL+V);float ex=exp2(2.+gl*8.);col+=gs*F*key*sh*nl*pow(max(dot(N,H),0.),ex)*(ex*.05+.3);
    col+=gs*F*env(reflect(-V,N),sky,gnd,key)*(.35+gl*.85)*mix(.4,1.,ao);
    col+=uRim*pow(1.-NV,3.)*(uProp>.5?.12:.85)*(.4+.6*ao)*(N.y*.5+.6);
    float on=uProp>.5?max(litAt(vW.xy)*(.85+.15*sin(uTime*2.+vI.z*40.)),lit*.35):1.;
    col=mix(col,vC.rgb*vC.rgb*(uProp>.5?mix(.05,3.6,on):2.7*vI.y),em);
    col+=uFlash*sky*.8*(uProp>.5?1.:.35);
    col=mix(col,vec3(1.7,1.55,1.35),vI.x);
    if(uCam>.5)col=haze(col,vW,uEye);else if(uProp>.5){float fz=smoothstep(-70.,-230.,vW.z)*.42;col=mix(col,fog,fz);}
    float a=uGlass>.5?clamp(.34+pow(1.-NV,2.)*.5+em*.5,0.,1.)*vI.w:1.;o=vec4(col*a,a);}`;
  const SHADOW_VS = VER + `layout(location=0)in vec3 aP;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;uniform mat4 uSM;void main(){vec4 p=vec4(aP,1.);gl_Position=uSM*vec4(dot(i0,p),dot(i1,p),dot(i2,p),1.);}`;
  const SHADOW_FS = VER + `void main(){}`;
  /* ---------- 地面（面ごとに、かき方がちがう） ---------- */
  const GROUND_VS = VER + `layout(location=0)in vec2 aP;${PROJ}uniform float uGZ;uniform vec4 uGA;out vec3 vW;void main(){vW=uCam>.5?vec3(uGA.xy+aP*uGA.zw,uGZ):vec3(aP.x*330.,aP.y*uHalf.y*1.55,uGZ);gl_Position=proj(vW);}`;
  const GROUND_FS = (k) => VER + `in vec3 vW;out vec4 o;uniform vec3 uEye;uniform float uCam;uniform vec3 uG1,uG2,uG3;uniform vec2 uShip;${LIGHT}${SKY}
  vec4 nz(vec2 p){return texture(uNoise,p);}
  ${k === "hive" ? `vec4 hex(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);}` : ""}
  void main(){vec2 p=vW.xy+vec2(0.,uScroll);vec3 V=normalize(uEye-vW);float lit=dawnAt(vW.xy);vec3 key=mix(uKey,uKeyD,lit),sky=mix(uSky,uSkyD,lit),gnd=mix(uGnd,uGndD,lit),fog=mix(uFog,uFogD,lit);
    float sh=shadowAt(vW,.001),near=litAt(vW.xy);vec3 col;vec3 warm=vec3(1.,.62,.24);
  ${{
    city: `vec2 a=p*.0042+vec2(uTime*.006,uTime*.01),b=p*.0097-vec2(uTime*.011,uTime*.006);vec4 n1=nz(a),n2=nz(b);vec2 g=(n1.rg+n2.gr-1.)*vec2(1.);vec3 N=normalize(vec3(g*.42+(nz(p*.031+uTime*.02).rg-.5)*.3,1.));
      vec2 st=abs(fract(p/vec2(118.,150.))-.5);float road=smoothstep(.40,.43,max(st.x,st.y+.02));float deep=nz(p*.0011).r;
      vec2 q=p/vec2(118.,150.);vec2 cell=fract(q)-.5;float blk=step(max(abs(cell.x),abs(cell.y)),.34);float bl2=fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5);
      vec3 bed=mix(uG1,uG2,deep*.9+blk*.28*bl2);bed*=1.-road*.16;bed+=uG3*.10*smoothstep(.62,.9,n2.b)*(1.-deep);
      float fr=pow(1.-max(dot(N,V),0.),2.);vec3 R=reflect(-V,N);vec3 rs=mix(gnd,sky*1.3,smoothstep(-.1,.8,R.y*.5+.5));
      col=bed*(key*.55*sh+sky*.7)+rs*(.14+fr*1.1)*.5;float sp=pow(max(dot(normalize(uL+V),N),0.),260.);col+=key*min(sp,.5)*.26*sh;
      float foam=smoothstep(.55,1.,n1.b*.6+n2.g*.55);col+=sky*foam*.07;col+=warm*near*(.07*(.5+n1.r)+min(sp,.5)*.5);`,
    sand: `float w=nz(p*.0009).r,w2=nz(p*.0024+.37).g;float d=p.y*.0068+w*1.25+sin(p.x*.0105+w*2.4)*.30+w2*.22;float ph=fract(d);float lee=smoothstep(.70,.80,ph)*(1.-smoothstep(.90,1.,ph));float crest=smoothstep(.66,.735,ph)*(1.-smoothstep(.735,.77,ph));
      float rp=sin((p.y*.62+p.x*.20)+w2*26.+sin(p.x*.05)*1.6)*(1.-lee);vec3 N=normalize(vec3((w2-.5)*.6+lee*.25,mix(.16+.16*ph,-.50,lee)+rp*.15,1.));float nl=max(dot(N,uL),0.);vec3 b=mix(uG1,uG2,.25+.6*ph*(1.-lee)+w*.3);
      float rocky=smoothstep(.62,.76,nz(p*.0019+.3).g);b=mix(b,uG3*(.8+.5*nz(p*.02).b),rocky*.55);col=b*(key*nl*sh*1.3+mix(gnd,sky,.55)*.85);col+=b*key*crest*.32*sh;
      float gli=step(.985,nz(p*.021).b)*step(.55,fract(nz(p*.013).a*7.+uTime*.25));col+=key*gli*.3;col+=warm*near*.06;`,
    cloud: `float s=uTime*.0035;vec2 q=p*.0016;float a=nz(q+vec2(s,0.)).r,b=nz(q*2.1-vec2(s*1.7,.1)+a*.12).r,c=nz(q*4.3+vec2(.3,s)+b*.08).g;float h=a*.55+b*.32+c*.16;
      vec2 e=vec2(.012,0.);float hx=nz(q+e.xy+vec2(s,0.)).r*.55+nz((q+e.xy)*2.1-vec2(s*1.7,.1)+a*.12).r*.32,hy=nz(q+e.yx+vec2(s,0.)).r*.55+nz((q+e.yx)*2.1-vec2(s*1.7,.1)+a*.12).r*.32;float h0=a*.55+b*.32;
      vec3 N=normalize(vec3((h0-hx)*5.5,(h0-hy)*5.5,1.));float nl=max(dot(N,uL),0.);float t=smoothstep(.34,.66,h);vec3 cb=mix(uG1,uG2,t);col=cb*(key*nl*sh*1.15+mix(gnd,sky,t)*.95);col+=uG3*pow(t,3.)*.18;
      float th=smoothstep(.56,.3,h);col+=vec3(.55,.6,1.)*uFlash*(th*1.6+.25);col+=warm*near*.05*t;`,
    snow: `float a=nz(p*.0017).r,b=nz(p*.006).g;float rv=abs(p.x-90.*sin(p.y*.0046)-40.*sin(p.y*.0111+1.));float ice=smoothstep(66.,54.,rv+b*18.);
      vec2 e=vec2(.004,0.);float hx=nz(p*.0017+e.xy).r-a,hy=nz(p*.0017+e.yx).r-a;vec3 N=normalize(vec3(-hx*7.-(b-.5)*.18,-hy*7.,1.));float nl=max(dot(N,uL),0.);
      vec3 sn=mix(uG1,uG2,a*.7+b*.35);col=sn*(key*nl*sh+mix(gnd,sky,.75)*.85);float gli=step(.984,nz(p*.018).b);col+=sky*gli*.6;
      float cr=nz(p*.0075).a;float ck=smoothstep(.045,.0,abs(cr-.5))+smoothstep(.02,.0,abs(nz(p*.016).a-.5))*.6;vec3 R=reflect(-V,normalize(vec3((nz(p*.004).rg-.5)*.2,1.)));vec3 ic=uG3*(.55+.5*nz(p*.003).r)*(key*.4*sh+sky*.8)+ck*sky*.32+sky*.35*smoothstep(.2,.9,R.y+.4);
      ic+=vec3(.15,.75,.6)*.18*smoothstep(.45,.75,nz(p*vec2(.0008,.0022)+uTime*.004).r);float edge=smoothstep(.0,.5,ice)*smoothstep(1.,.5,ice);col=mix(col,ic,ice)-edge*.03;col+=warm*near*.045;`,
    hive: `vec4 h=hex(p/62.);vec2 a=abs(h.xy);float d=max(a.x,dot(a,vec2(.5,.8660254)));float wall=smoothstep(.40,.45,d);float id=fract(sin(dot(h.zw,vec2(41.3,289.1)))*953.1);float n=nz(p*.004).r,n2=nz(p*.013).g;
      vec3 N=normalize(vec3(h.xy*(wall*(1.-smoothstep(.45,.49,d))*3.-.5*(1.-wall))+(nz(p*.01).rg-.5)*.5,1.));float nl=max(dot(N,uL),0.);vec3 b=mix(uG1*(.55+.45*id),uG2,wall)*(.75+.5*n2);
      vec3 R=reflect(-V,N);col=b*(key*nl*sh+mix(gnd,sky,.6)*(.35+.65*wall))+key*pow(max(dot(normalize(uL+V),N),0.),46.)*.12*sh+sky*.12*wall*smoothstep(0.,1.,R.y+.3);
      float cap=step(.66,id)*(1.-wall);float glow=step(id,.34)*(1.-smoothstep(.0,.42,d));col=mix(col,b*1.5*(key*nl*sh+sky*.5),cap*.7);col+=mix(uG3*.24*(.7+.3*sin(uTime*1.3+id*40.)),warm*.55,near)*glow;`,
  }[k]}
    float sd=length((vW.xy-uShip)*vec2(1.,.8));col+=warm*.06*exp(-sd*sd/9000.);
    float top=smoothstep(uEye.y+uHalfY*.4,uHalfY*1.5,vW.y);if(uCam>.5)col=haze(col,vW,uEye);else col=mix(col,fog,.10+top*.55);col+=uFlash*sky*.25;o=vec4(col,1.);}`.replace(/uHalfY/g, "uHalfYY").replace("uniform vec3 uG1", "uniform float uHalfYY;uniform vec3 uG1");
  /* ---------- 絵（スプライト）：光・けむり・弾 ---------- */
  const SPR_VS = VER + `layout(location=0)in vec2 aP;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;layout(location=7)in vec3 i3;${PROJ}uniform vec3 uCR,uCU;out vec2 vU;out vec4 vC;out float vE;
  void main(){float c=cos(i1.y),s=sin(i1.y);vec2 q=aP*vec2(i0.w,i1.x);vU=mix(i2.xy,i2.zw,vec2(aP.x*.5+.5,.5-aP.y*.5));vC=vec4(i1.zw,i3.xy);vE=i3.z;vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c);/* 自由なカメラでは、絵をいつもカメラの方へ向ける。vE=-1 は地面にねかせた絵 */vec3 w=uCam>.5&&vE>-.5?i0.xyz+uCR*r.x+uCU*r.y:vec3(i0.xy+r,i0.z);gl_Position=proj(w);}`;
  const SPR_FS = VER + `in vec2 vU;in vec4 vC;in float vE;out vec4 o;uniform sampler2D uT;uniform float uHDR;void main(){vec4 t=texture(uT,vU);if(vE>0.){float k=smoothstep(vE,vE+.22,t.a);t=vec4(t.rgb/max(t.a,.02)*k,k);}o=vec4(t.rgb*vC.rgb,t.a*vC.a);if(uHDR<.5)o.rgb=min(o.rgb,vec3(1.));}`;
  /* ---------- 空をかく ---------- */
  const SKY_VS = VER + `layout(location=0)in vec2 aP;uniform vec3 uCF,uCR,uCU;uniform vec2 uTan;out vec3 vD;void main(){vD=uCF+uCR*aP.x*uTan.x+uCU*aP.y*uTan.y;gl_Position=vec4(aP,1.,1.);}`;
  const SKY_FS = VER + `in vec3 vD;out vec4 o;uniform sampler2D uNoise;uniform float uTime,uStar,uCloud;${SKY}
  float h2(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  float stars(vec3 d,float n,float th){vec3 a=abs(d);vec3 q=a.z>=a.x&&a.z>=a.y?vec3(d.xy/a.z,sign(d.z)):a.x>=a.y?vec3(d.yz/a.x,2.*sign(d.x)):vec3(d.xz/a.y,3.*sign(d.y));vec2 g=q.xy*n,c=floor(g),f=fract(g)-.5;float r=h2(vec3(c,q.z));if(r<th)return 0.;vec2 j=vec2(h2(vec3(c,q.z+9.)),h2(vec3(c,q.z+17.)))-.5;float l=length(f-j*.6);float b=(r-th)/(1.-th);return smoothstep(.13+.10*b,.0,l)*(.35+b*b*1.5)*(.75+.25*sin(uTime*(1.5+b*3.)+r*90.));}
  void main(){vec3 d=normalize(vD);vec3 c=skyC(d);float up=smoothstep(.0,.25,d.z);vec2 m=d.xy/(abs(d.z)+.22);float band=exp(-pow(dot(d,normalize(vec3(.8,-.35,.5)))*3.2,2.));float mw=band*texture(uNoise,m*.22+.1).r;
    c+=uStar*up*(vec3(.85,.93,1.1)*(stars(d,46.,.90)+stars(d,92.,.93)*.55)+vec3(1.,.8,.55)*stars(d,24.,.965)*1.3+vec3(.30,.36,.62)*mw*mw*.5);
    float n=texture(uNoise,m*vec2(.10,.24)+uTime*.0011).r*.62+texture(uNoise,m*vec2(.27,.55)-uTime*.002).g*.38;float k=smoothstep(.47,.78,n)*uCloud*smoothstep(.0,.12,d.z);float s=max(dot(d,uSunD),0.);vec3 cc=mix(uSkH*1.1,uSkT*1.5,.4)+uSunC*(.05+.55*pow(s,3.));c=mix(c,cc,k*.75);o=vec4(c,1.);}`;
  /* ---------- 仕上げ ---------- */
  const FULL_VS = VER + `layout(location=0)in vec2 aP;out vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`;
  const BRIGHT_FS = VER + `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;void main(){vec3 c=(texture(uT,vU+uPx*vec2(-1.,-1.)).rgb+texture(uT,vU+uPx*vec2(1.,-1.)).rgb+texture(uT,vU+uPx*vec2(-1.,1.)).rgb+texture(uT,vU+uPx).rgb)*.25;float l=max(c.r,max(c.g,c.b));o=vec4(min(c*smoothstep(.78,1.5,l),vec3(6.)),1.);}`;
  const DOWN_FS = VER + `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;void main(){o=texture(uT,vU)*.5+(texture(uT,vU+uPx*vec2(-1.,-1.))+texture(uT,vU+uPx*vec2(1.,-1.))+texture(uT,vU+uPx*vec2(-1.,1.))+texture(uT,vU+uPx))*.125;}`;
  const UP_FS = VER + `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uK;void main(){vec4 s=(texture(uT,vU+uPx*vec2(-1.,-1.))+texture(uT,vU+uPx*vec2(1.,-1.))+texture(uT,vU+uPx*vec2(-1.,1.))+texture(uT,vU+uPx))*.17+(texture(uT,vU+uPx*vec2(0.,1.4))+texture(uT,vU+uPx*vec2(0.,-1.4))+texture(uT,vU+uPx*vec2(1.4,0.))+texture(uT,vU+uPx*vec2(-1.4,0.)))*.08;o=s*uK;}`;
  const COMP_FS = VER + `in vec2 vU;out vec4 o;uniform sampler2D uT,uB;uniform vec2 uHalf;uniform vec4 uR0,uR1;uniform float uTime,uHurt,uFade,uDark,uDesat;uniform vec3 uLift;
  vec2 ring(vec2 p,vec4 r){if(r.w<=0.)return vec2(0.);vec2 d=p-r.xy;float l=length(d)+.01;float k=exp(-pow((l-r.z)/26.,2.));return d/l*k*r.w;}
  void main(){vec2 p=(vU*2.-1.)*uHalf;vec2 off=ring(p,uR0)+ring(p,uR1);vec2 u=vU-off/uHalf*.5;vec3 c;float ca=.0012*length(vU-.5)+uHurt*.006+length(off)*.00012;c.r=texture(uT,u+vec2(ca,0.)).r;c.g=texture(uT,u).g;c.b=texture(uT,u-vec2(ca,0.)).b;
    c+=texture(uB,u).rgb*.9;c+=uLift;c*=1.-uDark;c=max(c,0.);c=(c*(2.35*c+.06))/(c*(2.2*c+.55)+.16);
    float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.02-uDesat);vec2 q=vU-.5;float v=1.-dot(q*vec2(1.,.8),q)*.85;c*=mix(v,1.,min(uLift.r,1.));c+=vec3(.5,.03,.12)*uHurt*smoothstep(.25,.72,length(q));
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+uTime)*43758.5)-.5)*.012;o=vec4(pow(c,vec3(.92))*uFade,1.);}`;

  YD.createGfx = function (canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) return null;
    const hdr = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")); gl.getExtension("OES_texture_float_linear");
    const X = { gl, hdr, scale: 1, W: 0, H: 0, stats: { draws: 0, tris: 0 } }, IF = hdr ? gl.RGBA16F : gl.RGBA8, TY = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const maxS = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));

    function prog(vs, fs, name) {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ": " + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ": " + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
    }
    const PG = { mesh: prog(MESH_VS, MESH_FS, "mesh"), shadow: prog(SHADOW_VS, SHADOW_FS, "shadow"), spr: prog(SPR_VS, SPR_FS, "spr"), bright: prog(FULL_VS, BRIGHT_FS, "bright"), down: prog(FULL_VS, DOWN_FS, "down"), up: prog(FULL_VS, UP_FS, "up"), comp: prog(FULL_VS, COMP_FS, "comp") }, GR = {}; let skyP = null; // 空は、ムービーで使う時にはじめて用意する
    X.warmGround = (k) => GR[k] || (GR[k] = prog(GROUND_VS, GROUND_FS(k), "ground-" + k));

    /* ---------- 形を登録 ---------- */
    const meshes = {}; const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const fullV = gl.createVertexArray(); gl.bindVertexArray(fullV); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    X.addMesh = (name, d) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 24); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 28);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(4 + i, 1); }
      meshes[name] = { v, ib, n: d.count, cap: 0, q: [{ a: new Float32Array(16 * 8), n: 0 }, { a: new Float32Array(16 * 8), n: 0 }, { a: new Float32Array(16 * 8), n: 0 }] };
    };
    // 形を1つかく予約。kind: 0=機体・敵 1=地上のもの 2=すきとおる羽
    X.draw = (name, m, kind, flash, glow, seed, alpha) => {
      const s = meshes[name]; if (!s) return; const q = s.q[kind || 0]; if ((q.n + 1) * 16 > q.a.length) { const b = new Float32Array(q.a.length * 2); b.set(q.a); q.a = b; }
      const a = q.a, o = q.n++ * 16; for (let i = 0; i < 12; i++) a[o + i] = m[i]; a[o + 12] = flash || 0; a[o + 13] = glow == null ? 1 : glow; a[o + 14] = seed || 0; a[o + 15] = alpha == null ? 1 : alpha;
    };
    /* ---------- 絵の予約。layer: 0=地面の上の光 1=機体の下 2=機体の上（にじむ） 3=いちばん上（弾） ---------- */
    const SN = 15, LA = [0, 1, 2, 3].map(() => ({ a: new Float32Array(SN * 256), n: 0 })), sv = gl.createVertexArray(), sb = gl.createBuffer();
    gl.bindVertexArray(sv); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    [[4, 4, 0], [5, 4, 16], [6, 4, 32], [7, 3, 48]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, SN * 4, o); gl.vertexAttribDivisor(l, 1); });
    // add=1 なら「足す」光、0なら「上にかさねる」絵
    X.spr = (layer, uv, x, y, z, w, h, rot, r, g, b, a, add, er) => {
      const L = LA[layer]; if ((L.n + 1) * SN > L.a.length) { const q = new Float32Array(L.a.length * 2); q.set(L.a); L.a = q; } const d = L.a, o = L.n++ * SN;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w * .5; d[o + 4] = h * .5; d[o + 5] = rot || 0; d[o + 6] = r * a; d[o + 7] = g * a; d[o + 8] = uv[0]; d[o + 9] = uv[1]; d[o + 10] = uv[2]; d[o + 11] = uv[3]; d[o + 12] = b * a; d[o + 13] = add ? 0 : a; d[o + 14] = er || 0;
    };
    const texImg = (src, mip, pre) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
    let atlasT = null, noiseT = null; X.setAtlas = (cv) => { atlasT = texImg(cv, true, true); }; X.setNoise = (img) => { noiseT = texImg(img, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); };

    /* ---------- 影の地図 ---------- */
    const SZ = 1024, shT = gl.createTexture(), shF = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);

    /* ---------- 画面の大きさに合わせた作業用の板 ---------- */
    let T = null; const mkTex = (w, h, f, ty) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, gl.RGBA, ty, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
    const fbo = (t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
    X.resize = (W, H, scale) => {
      if (T && X.W === W && X.H === H && X.scale === scale) return; if (T) { for (const t of T.tex) gl.deleteTexture(t); for (const f of T.fb) gl.deleteFramebuffer(f); for (const r of T.rb) gl.deleteRenderbuffer(r); }
      canvas.width = W; canvas.height = H; X.W = W; X.H = H; X.scale = scale; const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale)); T = { w, h, tex: [], fb: [], rb: [], bl: [] };
      const c = mkTex(w, h, IF, TY); T.c = c; T.tex.push(c); T.cf = fbo(c); T.fb.push(T.cf); T.mf = gl.createFramebuffer(); T.fb.push(T.mf); gl.bindFramebuffer(gl.FRAMEBUFFER, T.mf);
      const rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(); T.rb.push(rc, rd); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, maxS, IF, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, maxS, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
      let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 5; i++) { const t = mkTex(Math.max(2, bw), Math.max(2, bh), IF, TY); T.tex.push(t); const f = fbo(t); T.fb.push(f); T.bl.push({ t, f, w: Math.max(2, bw), h: Math.max(2, bh) }); bw >>= 1; bh >>= 1; }
    };
    const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
    const c3 = (u, v) => gl.uniform3f(u, v[0], v[1], v[2]);
    // cam = { vp:16個の数, eye, f, r, u:カメラの前・右・上, tan:[横,たて]の広さ, sky:{top,hor,sunD,sunC,star,cloud}, fog:[始まり,終わり,濃さ], ground:[x,y,幅,奥ゆき], focus:影のまんなか, span:影の広さ }
    function common(p, e) { const u = p.u, c = e.cam; gl.uniform1f(u.uCam, c ? 1 : 0); if (c) { gl.uniformMatrix4fv(u.uVP, false, c.vp); c3(u.uEye, c.eye); if (u.uCR) { c3(u.uCR, c.r); c3(u.uCU, c.u); } if (u.uSkT) skyU(u, c); } else gl.uniform3f(u.uEye, e.ex, e.ey, 700); gl.uniform2f(u.uHalf, 180, e.H / 2); gl.uniform2f(u.uShake, e.sx, e.sy); }
    function skyU(u, c) { const s = c.sky; c3(u.uSkT, s.top); c3(u.uSkH, s.hor); c3(u.uSunD, s.sunD); c3(u.uSunC, s.sunC); gl.uniform4f(u.uFg, c.fog[0], c.fog[1], c.fog[2], s.disc || 0); }
    function lights(p, e) { const u = p.u, a = e.env; c3(u.uKey, a.key); c3(u.uSky, a.sky); c3(u.uGnd, a.gnd); c3(u.uFog, a.fog); c3(u.uKeyD, a.keyD); c3(u.uSkyD, a.skyD); c3(u.uGndD, a.gndD); c3(u.uFogD, a.fogD); c3(u.uL, LN); c3(u.uRim, a.rim); gl.uniform4f(u.uWave, ...e.wave); gl.uniform1f(u.uDawn, e.dawn); gl.uniform1f(u.uTime, e.time); gl.uniform1f(u.uFlash, e.flash); gl.uniform1f(u.uLitY, e.litY); gl.uniform1f(u.uScroll, e.scroll); gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uNoise, 2); }
    const nl = Math.hypot(-.5, .5, .72), L = [-.5 / nl, .5 / nl, .72 / nl], SM = new Float32Array(16); let LN = L; // LN=いま使う光の向き（ムービーでは場面ごとに変えられる）
    function lightMatrix(H, cam) { // 光の向きから見た、まっすぐな箱
      LN = cam && cam.light ? cam.light : L; const z = LN, x0 = [z[1], -z[0], 0], xl = Math.hypot(...x0), x = x0.map((v) => v / xl), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], q = cam ? cam.span : 1, sx = 1 / 470 / q, sy = 1 / 500 / q, sz = 1 / 620 / Math.max(1, q); const c = cam ? cam.focus : [0, -20, -80], t = (v, s) => -(v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) * s;
      SM.set([x[0] * sx, y[0] * sy, -z[0] * sz, 0, x[1] * sx, y[1] * sy, -z[1] * sz, 0, x[2] * sx, y[2] * sy, -z[2] * sz, 0, t(x, sx), t(y, sy), -t(z, sz), 1]);
    }
    function bindInst(s, kind) { const q = s.q[kind]; gl.bindBuffer(gl.ARRAY_BUFFER, s.ib); gl.bufferData(gl.ARRAY_BUFFER, q.a.subarray(0, q.n * 16), gl.DYNAMIC_DRAW); }
    function pass(kind) { for (const k in meshes) { const s = meshes[k], q = s.q[kind]; if (!q.n) continue; if (s.up !== kind) { bindInst(s, kind); s.up = kind; } gl.bindVertexArray(s.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, q.n); X.stats.draws++; X.stats.tris += s.n / 3 * q.n; } }
    function sprites(i, e, hdrOut) { const q = LA[i]; if (!q.n) return; const p = PG.spr; gl.useProgram(p.p); common(p, e); gl.uniform1i(p.u.uT, 0); gl.uniform1f(p.u.uHDR, hdrOut ? 1 : 0); bind(0, atlasT); gl.bindVertexArray(sv); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, q.a.subarray(0, q.n * SN), gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); X.stats.draws++; }
    const full = () => { gl.bindVertexArray(fullV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

    /* ---------- 1こま分をかく ---------- */
    X.render = (e) => {
      X.stats.draws = X.stats.tris = 0; if (gl.isContextLost() || !T) { X.clear(); return; } lightMatrix(e.H, e.cam); for (const k in meshes) meshes[k].up = -1;
      // ① 影
      gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SZ, SZ); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PG.shadow.p); gl.uniformMatrix4fv(PG.shadow.u.uSM, false, SM); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); pass(0); pass(1); gl.disable(gl.POLYGON_OFFSET_FILL);
      // ② 地面と立体
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.mf); gl.viewport(0, 0, T.w, T.h); gl.clearColor(...e.env.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); bind(1, shT); bind(2, noiseT);
      if (e.cam) { // 空
        if (!skyP) skyP = prog(SKY_VS, SKY_FS, "sky"); const u = skyP.u, c = e.cam; gl.useProgram(skyP.p); skyU(u, c); c3(u.uCF, c.f); c3(u.uCR, c.r); c3(u.uCU, c.u); gl.uniform2f(u.uTan, c.tan[0], c.tan[1]); gl.uniform1f(u.uTime, e.time); gl.uniform1f(u.uStar, c.sky.star); gl.uniform1f(u.uCloud, c.sky.cloud); gl.uniform1i(u.uNoise, 2); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); full(); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      }
      const g = X.warmGround(e.env.kind); gl.useProgram(g.p); if (e.cam) gl.uniform4f(g.u.uGA, ...e.cam.ground); common(g, e); lights(g, e); gl.uniform1f(g.u.uGZ, e.env.gz); gl.uniform1f(g.u.uHalfYY, e.H / 2); c3(g.u.uG1, e.env.g1); c3(g.u.uG2, e.env.g2); c3(g.u.uG3, e.env.g3); gl.uniform2f(g.u.uShip, e.shipX, e.shipY); full();
      const m = PG.mesh; gl.useProgram(m.p); common(m, e); lights(m, e); gl.uniform1f(m.u.uGlass, 0); gl.uniform1f(m.u.uProp, 1); pass(1);
      gl.depthMask(false); sprites(0, e, true); if (!e.cam) gl.disable(gl.DEPTH_TEST); sprites(1, e, true); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.useProgram(m.p); bind(1, shT); gl.uniform1f(m.u.uProp, 0); pass(0);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(m.u.uGlass, 1); pass(2); if (!e.cam) gl.disable(gl.DEPTH_TEST);
      // ③ 光とけむり
      sprites(2, e, true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.mf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.cf); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      // ④ にじみ
      const step = (p, src, dst, w, h, k) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind(0, src); gl.uniform1i(p.u.uT, 0); gl.uniform2f(p.u.uPx, 1 / w, 1 / h); if (k != null) gl.uniform1f(p.u.uK, k); full(); };
      const B = T.bl; step(PG.bright, T.c, B[0], T.w, T.h); for (let i = 1; i < 5; i++) step(PG.down, B[i - 1].t, B[i], B[i - 1].w, B[i - 1].h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 4; i > 0; i--) step(PG.up, B[i].t, B[i - 1], B[i].w, B[i].h, .82); gl.disable(gl.BLEND);
      // ⑤ 画面へ
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, X.W, X.H); const c = PG.comp; gl.useProgram(c.p); bind(0, T.c); bind(1, B[0].t); gl.uniform1i(c.u.uT, 0); gl.uniform1i(c.u.uB, 1); gl.uniform2f(c.u.uHalf, 180, e.H / 2); gl.uniform4f(c.u.uR0, ...e.rings[0]); gl.uniform4f(c.u.uR1, ...e.rings[1]); gl.uniform1f(c.u.uTime, e.time % 10); gl.uniform1f(c.u.uHurt, e.hurt); gl.uniform1f(c.u.uFade, e.fade); gl.uniform1f(c.u.uDark, e.dark || 0); gl.uniform1f(c.u.uDesat, e.desat || 0); c3(c.u.uLift, e.env.lift || [0, 0, 0]); full();
      // ⑥ 弾
      sprites(3, e, false); gl.disable(gl.BLEND); X.clear();
    };
    X.clear = () => { for (const k in meshes) for (const q of meshes[k].q) q.n = 0; for (const l of LA) l.n = 0; };
    return X;
  };

  /* ---------- 行列（位置・回転・大きさ）の計算 ----------
     12個の数 = 3行×4列。使い回しの箱に入れて返す */
  const pool = Array.from({ length: 4096 }, () => new Float32Array(12)); let pi = 0; const next = () => pool[pi = (pi + 1) & 4095];
  YD.mtx = (x, y, z, rz, ry, rx, sx, sy, sz) => {
    if (sx == null) sx = 1; if (sy == null) sy = sx; if (sz == null) sz = sx; const a = Math.cos(rx || 0), b = Math.sin(rx || 0), c = Math.cos(ry || 0), d = Math.sin(ry || 0), e = Math.cos(rz || 0), f = Math.sin(rz || 0), m = next();
    m[0] = c * e * sx; m[1] = (b * d * e - a * f) * sy; m[2] = (a * d * e + b * f) * sz; m[3] = x; m[4] = c * f * sx; m[5] = (b * d * f + a * e) * sy; m[6] = (a * d * f - b * e) * sz; m[7] = y; m[8] = -d * sx; m[9] = b * c * sy; m[10] = a * c * sz; m[11] = z; return m;
  };
  YD.mul = (p, q) => { const m = next(); for (let r = 0; r < 3; r++) { const o = r * 4, a = p[o], b = p[o + 1], c = p[o + 2]; m[o] = a * q[0] + b * q[4] + c * q[8]; m[o + 1] = a * q[1] + b * q[5] + c * q[9]; m[o + 2] = a * q[2] + b * q[6] + c * q[10]; m[o + 3] = a * q[3] + b * q[7] + c * q[11] + p[o + 3]; } return m; };
})(globalThis.YD = globalThis.YD || {});
