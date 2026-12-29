// Рамки аватара: формы и рисунки. Собирает `node scripts/frames/build.cjs` → src/styles/skins-ranks.css.
const D=Math.PI/180
const n=(x)=>{const s=(Math.round(x*10)/10).toString();return s.replace(/^(-?)0\./,'$1.')}
const XY=(r,a)=>[50+r*Math.sin(a*D),50-r*Math.cos(a*D)]
const P=(r,a)=>XY(r,a).map(n).join(' ')
const poly=(...p)=>'M'+p.map(([r,a])=>P(r,a)).join('L')+'z'
const path=(d,f,x='')=>d?`<path d='${d}' fill='${f}'${x}/>`:''
const circ=(r,f,cx=50,cy=50)=>`<circle cx='${n(cx)}' cy='${n(cy)}' r='${n(r)}' fill='${f}'/>`
const dot=(r,a,rad,f)=>{const[x,y]=XY(r,a);return circ(rad,f,x,y)}
const arc=(r,a,b,w,c,cap='round')=>`<path d='M${P(r,a)}A${n(r)} ${n(r)} 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${P(r,b)}' fill='none' stroke='${c}' stroke-width='${w}'${cap==='round'?" stroke-linecap='round'":''}/>`
/** Серп у края круга радиуса R, середина в сторону a, толщина w. */
const cres=(R,a,w,f)=>{const s=R-w,q=(s*s+R*R)/(2*s);return path(`M${P(R,a-90)}A${n(R)} ${n(R)} 0 0 1 ${P(R,a+90)}A${n(q)} ${n(q)} 0 0 0 ${P(R,a-90)}z`,f)}
const LIGHT=315
const lit=(a)=>Math.cos((a-LIGHT)*D) // 1 — к свету
const tone=(ramp,v)=>ramp[Math.max(0,Math.min(ramp.length-1,Math.floor((1-v)/2*ramp.length)))]
/** Обод: кромка, тело, свет, тень, внутренняя стенка. */
const band=({rim,base,hi,lo,wall,wallHi},o={})=>circ(50,rim)+circ(48.7,base)+cres(48.7,315,o.h??2.6,hi)+cres(48.7,135,o.l??3.6,lo)+circ(41.2,wall)+cres(41.2,135,2,wallHi)
/** Многоугольники одного цвета — одним путём. */
const bag=()=>{const m=new Map();return{add(f,d){m.set(f,(m.get(f)||'')+d)},out(){return[...m].map(([f,d])=>path(d,f)).join('')}}}
const mix=(a,b,t)=>{const h=(s)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));const A=h(a),B=h(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')}
const f1=(v)=>String(Math.round(v))
const small=(svg)=>svg.replace(/ d='([^']+)'/g,(_,d)=>{let x=0,y=0,sx=0,sy=0,o='',last='';const T=d.match(/[MLQAz]|-?\d*\.?\d+/g);let i=0,cmd=''
 const num=()=>Math.round(+T[i++]*5);const put=(c,a)=>{let t=c===last&&c!=='m'?'':c;a.forEach((v,j)=>{const q=typeof v==='string'?v:f1(v);const prev=(o+t).slice(-1);t+=(/[\d.]/.test(prev)&&!q.startsWith('-')?' ':'')+q});o+=t;last=c}
 while(i<T.length){if(/[A-Za-z]/.test(T[i]))cmd=T[i++];if(cmd==='z'){o+='z';last='z';x=sx;y=sy;continue}
  if(cmd==='M'){const a=num(),b=num();if(o===''){put('M',[a,b])}else put('m',[a-x,b-y]);x=sx=a;y=sy=b;last='m';cmd='L'}
  else if(cmd==='L'){const a=num(),b=num();put('l',[a-x,b-y]);x=a;y=b}
  else if(cmd==='Q'){const p=num(),q=num(),a=num(),b=num();put('q',[p-x,q-y,a-x,b-y]);x=a;y=b}
  else if(cmd==='A'){const r=num();num();const z=T[i++],l=T[i++],w=T[i++],a=num(),b=num();put('a',[r,r,'0',l,w,a-x,b-y]);x=a;y=b}}
 return` d='${o}'`}).replace(/ (cx|cy|r|stroke-width)='([^']+)'/g,(_,k,v)=>` ${k}='${(Math.round(+v*50)/10)}'`)
const F={}

// Бронза: двенадцать кованых граней и шесть заклёпок
{const ramp=['#FAD9B0','#E9AE77','#C78046','#935427','#6B3817'],b=bag();const k=12
 for(let i=0;i<k;i++){const a=i*30-15,z=a+30,m=i*30
  b.add(tone(ramp,lit(m)),poly([50,a],[50,z],[46.8,z],[46.8,a]))
  b.add(tone(['#D8955A','#C78046','#B36F38','#A2622F'],lit(m)),poly([46.9,a],[46.9,z],[42.4,z],[42.4,a]))
  b.add(tone(ramp,-lit(m)*.9),poly([42.5,a],[42.5,z],[38,z],[38,a]))}
 let r='';for(let i=0;i<6;i++){r+=dot(44.6,i*60+15.8,2,'#6B3817')+dot(44.8,i*60+15,1.7,'#F6CD9C')}
 F.bronze=b.out()+r}
// Серебро: огранка треугольниками
{const b=bag(),k=16,s=360/k,top=['#FFFFFF','#E3EAF0','#BAC5CF','#8C99A5','#65727E'],low=['#F4F8FB','#CBD5DD','#9AA7B3','#73808C','#4E5A66']
 for(let i=0;i<k;i++){const a=i*s
  b.add(tone(top,lit(a+s/2)),poly([48.8,a],[48.8,a+s],[40.8,a+s/2]))
  b.add(tone(low,-lit(a+s)*.75),poly([40.8,a+s/2],[48.8,a+s],[40.8,a+s*1.5]))}
 F.silver=circ(50,'#4E5A66')+cres(50,315,1.2,'#E3EAF0')+b.out()+circ(41,'#4E5A66')+cres(41,135,1.6,'#E3EAF0')}
// Золото: лавровый венок
{let d='',l='',m='';const leaf=(a,r,side,len,w,tilt)=>{ // side: 1 — по часовой
   const[x,y]=XY(r,a);const t=(a+90*side)*D; // направление касательной к вершине
   const ux=Math.sin(t),uy=-Math.cos(t),ox=Math.sin(a*D),oy=-Math.cos(a*D),c=Math.cos(tilt*D),s=Math.sin(tilt*D)
   const dx=ux*c+ox*s,dy=uy*c+oy*s,px=-dy*side,py=dx*side // px — внутрь
   const q=(u,v)=>`${n(x+dx*u-px*v)} ${n(y+dy*u-py*v)}`
   return[`M${q(-len/2,0)}Q${q(-len*.1,w)} ${q(len/2,0)}z`,`M${q(-len/2,0)}Q${q(-len*.1,-w)} ${q(len/2,0)}z`]}
 const b=bag();const hi=['#FFF1C4','#FFE09A','#FFD27A','#F0B24A'],lo=['#F0B24A','#DD9A36','#C98528','#A3681B']
 for(const side of [1,-1]) for(let i=0;i<8;i++){const a=side*-(180-15-i*19.6)
   const sd=side
   for(const [r,t,L,w] of [[43.2,-14,16.4,6.8],[46,20,15.6,6.6]]){const[u,v]=leaf(a+(t>0?sd*7:0),r,sd,L,w,t)
     const g=lit(a); d+=path(u,tone(hi,g))+path(v,tone(lo,g))}}
 F.gold=circ(49.2,'#4A2F0A')+circ(47.6,'#7A4E12')+d+dot(44.6,180,4.6,'#8C5A17')+dot(44.4,180,4,'#FFD27A')+path(`M${n(50+2.9)} ${n(94.4-2.8)}A4 4 0 0 1 ${n(50-2.4)} ${n(94.4+3.2)}A5 5 0 0 0 ${n(50+2.9)} ${n(94.4-2.8)}z`,'#C98528')+dot(45,0,2.5,'#C98528')+dot(45.2,-.6,1.9,'#FFE09A')}
// Радуга: витой шнур
{const hue=['#F0525A','#F58A3C','#F7C948','#4FC27F','#3F8FE6','#8E5BD6'],sh=['#A3203A','#BC5312','#C98A1C','#1C8350','#2359AD','#59309A'],k=18,s=20,sk=17;let d=''
 const st=(a,w0,w1)=>`M${P(38,a+w0)}Q${P(43,a+w0+1)} ${P(48.4,a+sk+w0)}Q${P(51.6,a+sk+(w0+w1)/2)} ${P(48.4,a+sk+w1)}Q${P(43,a+w1+1)} ${P(38,a+w1)}z`
 for(let i=0;i<k;i++){const j=i/3,f=Math.floor(j),c=mix(hue[f],hue[(f+1)%6],j%1),q=mix(sh[f],sh[(f+1)%6],j%1),a=i*s-26,g=lit(a+s)
  const base=g>-.2?c:mix(c,q,.35)
  d+=path(st(a,0,s+.4),g>-.2?q:mix(q,'#1b1030',.2))+path(st(a,.6,s*.72),base)+path(st(a,2.2,s*.3),mix(c,'#ffffff',g>-.2?.55:.28))}
 F.rainbow=circ(48.6,'#1d1233')+d}
// Изумруд: камни в золотой оправе
{const k=10,s=36,b=bag(),G=['#CFFBE4','#86E8BC','#3FC48D','#1E9467','#0F6A49','#0A4A34'];let pr=''
 for(let i=0;i<k;i++){const c=i*s,h=13.6,t=4.2,R=48.2,r=40.6,Ri=46,ri=42.6,hi=9.6,ti=7.4
  const o=[[R-1.8,c-h],[R,c-h+t],[R,c+h-t],[R-1.8,c+h],[r+1.4,c+h],[r,c+h-t],[r,c-h+t],[r+1.4,c-h]]
  const q=[[Ri,c-ti],[Ri,c+ti],[ri,c+ti],[ri,c-ti]]
  b.add('#0A4A34',poly(...o))
  b.add(tone(G,lit(c)),poly(o[0],o[1],o[2],o[3],q[1],q[0]))
  b.add(tone(G,lit(c+90)),poly(o[3],o[4],q[2],q[1]))
  b.add(tone(G,-lit(c)),poly(o[4],o[5],o[6],o[7],q[3],q[2]))
  b.add(tone(G,lit(c-90)),poly(o[7],o[0],q[0],q[3]))
  b.add('#27A676',poly(...q)); b.add('#7FE3B7',poly([Ri,c-ti],[Ri,c-ti+6],[ri,c-ti+1.5],[ri,c-ti]))
  pr+=dot(44.6,c+18,1.9,'#7A4E12')+dot(44.8,c+17.6,1.5,'#FFE09A')}
 F.emerald=band({rim:'#6E4611',base:'#E0A03E',hi:'#FFE7AE',lo:'#A3681B',wall:'#6E4611',wallHi:'#FFD27A'},{h:2,l:2})+b.out()+pr}
// Неон: две стеклянные трубки на тёмном ободе
{const tube=(a,b,c)=>arc(44.8,a,b,6.2,c[0])+arc(45.2,a,b,4.8,c[1])+arc(46.2,a+3,b-3,1.4,c[2])
 const cap=(a)=>path(poly([48.4,a-3.6],[48.4,a+3.6],[41.4,a+3.6],[41.4,a-3.6]),'#8C93B8')+path(poly([48.4,a+1],[48.4,a+3.6],[41.4,a+3.6],[41.4,a+1]),'#565D85')
 const clip=(a)=>path(poly([48.9,a-1.5],[48.9,a+1.5],[41,a+1.5],[41,a-1.5]),'#C9CFEA')+path(poly([48.9,a+.4],[48.9,a+1.5],[41,a+1.5],[41,a+.4]),'#6A7199')
 F.neon=band({rim:'#0A0820',base:'#211C47',hi:'#5A52A0',lo:'#120F2B',wall:'#0A0820',wallHi:'#4A4388'},{h:1.6,l:2})+tube(198,342,['#0B7F98','#22CBE6','#D3FAFF'])+tube(18,162,['#8A2391','#E568F0','#FFE1FF'])+[193,347,13,167].map(cap).join('')+[245,295,65,115].map(clip).join('')}
// Лёд: друза кристаллов по кругу
{const H=[50,47.6,49.4,46.8,50,48.2,49.6,47,49.8,48,50,46.9,49.2,47.8,50,47.2,49.5,48.4],L=[2,-3,1,3,-2,2,-1,3,-3,1,2,-2,3,-1,1,-3,2,-1];const k=18,s=20,b=bag()
 const A=['#FFFFFF','#DDF4FF','#A9E0FB','#79C9F2','#56AEDD'],B=['#A9E0FB','#79C9F2','#4FA6D8','#3482B5','#23648F']
 let o='';for(let i=0;i<k;i++){const c=i*s,h=H[i],t=c+L[i],w=s*.56,g=lit(c)
  o+=poly([38,c-w-1],[h-3.4,c-w*.92-1],[h+.6,t],[h-3.4,c+w*.92+1],[38,c+w+1])
  b.add(tone(A,g),poly([38,c-w],[h-3.8,c-w*.86],[h-.6,t],[41.5,c+1]))
  b.add(tone(B,g),poly([38,c+w],[h-3.8,c+w*.86],[h-.6,t],[41.5,c+1]))}
 F.ice=path(o,'#1C587F')+circ(43,'#3482B5')+b.out()+circ(40.6,'#1C587F')+cres(40.6,135,1.4,'#DDF4FF')}
// Вихрь: закрученные лопасти
{const C=['#35CFE6','#4AA3F0','#6F7DF0','#9A6AE8','#C75FD8','#EA5FA6','#F47A6B','#F8A44C','#F9D25F'],k=9,s=40;let d=''
 for(let i=0;i<k;i++){const a=i*s,c=C[i]
  const bl=(w)=>`M${P(38,a-10)}Q${P(47.5,a-4)} ${P(49.6,a+34)}Q${P(49.4,a+44)} ${P(47,a+50)}Q${P(47-w*.5,a+30)} ${P(43-w*.4,a+18)}Q${P(40,a+10)} ${P(38,a+8+w)}z`
  d+=path(`M${P(38,a-10)}Q${P(47.5,a-4)} ${P(49.6,a+34)}Q${P(48.8,a+46)} ${P(45.6,a+54)}Q${P(43,a+38)} ${P(38,a+26)}z`,mix(c,'#17123a',.45))
    +path(`M${P(38,a-10)}Q${P(47.5,a-4)} ${P(49.6,a+34)}Q${P(49.2,a+42)} ${P(47.4,a+48)}Q${P(45.4,a+26)} ${P(38,a+9)}z`,c)
    +path(`M${P(39,a-8)}Q${P(47.5,a-4)} ${P(49.6,a+34)}Q${P(45.8,a+6)} ${P(39,a-3)}z`,mix(c,'#ffffff',.6))}
 F.vortex=circ(48.8,'#17123a')+d}
// Строчка: кожа и нить
{let u='',v='';const k=22,s=360/k;for(let i=0;i<k;i++){const a=i*s;u+=arc(44.5,a+.6,a+s*.62+.6,2.4,'#000').match(/d='([^']+)'/)[1];v+=arc(45.1,a,a+s*.62,2.4,'#000').match(/d='([^']+)'/)[1]}
 const st=(d,c)=>`<path d='${d}' fill='none' stroke='${c}' stroke-width='2.3' stroke-linecap='round'/>`
 F.stitch=band({rim:'#3E1F0D',base:'#8A5130',hi:'#B87848',lo:'#663819',wall:'#4A2712',wallHi:'#A8683C'},{h:2,l:3})+st(u,'#4A2712')+st(v,'#F6DFB4')}
// Гурт: насечка и гладкий ободок монеты
{const b=bag(),k=40,s=9;for(let i=0;i<k;i++){const a=i*s,g=lit(a);b.add(tone(['#FFFFFF','#EDF2F5','#C6D0D8','#A3AEB8'],g),poly([50,a],[50,a+4],[44.6,a+4],[44.6,a]));b.add(tone(['#9AA6B1','#7E8A95','#65717C','#4F5A65'],g),poly([50,a+4],[50,a+6.4],[44.6,a+6.4],[44.6,a+4]))}
 F.milled=circ(49.6,'#3D4751')+b.out()+circ(44.8,'#4F5A65')+circ(44.2,'#B9C4CD')+cres(44.2,315,2,'#FFFFFF')+cres(44.2,135,2.4,'#7E8A95')+circ(40.8,'#4F5A65')+cres(40.8,135,1.4,'#EDF2F5')}

// Лунный свет: гранёный серп с кратерами на тёмном ободе
{const cr=(r,a,q)=>dot(r,a,q,'#93A3B2')+dot(r-.35,a-q*.5,q*.78,'#C3CED8')
 const hoop=(R,a,z,r,c)=>path(`M${P(R,a)}A${R} ${R} 0 ${z-a>180?1:0} 1 ${P(R,z)}Q${P(R-1,z-14)} ${P(r,z-30)}A${r} ${r} 0 ${z-a-60>180?1:0} 0 ${P(r,a+30)}Q${P(R-1,a+14)} ${P(R,a)}z`,c)
 F.moon=band({rim:'#141C24',base:'#34424F',hi:'#5B6C7C',lo:'#212C36',wall:'#141C24',wallHi:'#6D7F8F'},{h:1.4,l:3})
  +hoop(48.6,180,410,38,'#A9B7C4')+hoop(48.6,184,406,41.2,'#DDE5EC')+hoop(48.6,206,388,44.6,'#FFFFFF')
  +cr(44.4,232,2)+cr(43.8,255,1.5)+cr(45,279,2.7)+cr(43.6,300,1.5)+cr(44.8,325,2.3)+cr(44,349,1.6)+cr(45.2,366,1.6)
  +dot(44.8,96,1.1,'#D5DEE6')+dot(45.6,130,.8,'#D5DEE6')+dot(43.8,70,.8,'#D5DEE6')+dot(44.6,158,1,'#D5DEE6')}
// Корона: лучи солнца
{const k=16,s=360/k,b=bag();for(let i=0;i<k;i++){const a=i*s,h=i%2?47.2:50,w=i%2?8:10.4,g=lit(a)
  b.add(tone(['#FFF0B8','#FFDD80','#FFC95A','#F5B03C'],g),poly([40.6,a-w],[h,a],[40.6,a]));b.add(tone(['#F6A834','#EC942A','#D97C1E','#BC6414'],g),poly([40.6,a+w],[h,a],[40.6,a]))}
 F.sun=circ(43.8,'#A34F0C')+b.out()+circ(42.8,'#A34F0C')+circ(42.2,'#FFC64F')+cres(42.2,315,1.4,'#FFF0B8')+cres(42.2,135,1.6,'#E48A22')}
// Млечный Путь: звёзды-оригами на синем ободе
{const b=bag();const star=(r,a,q,t)=>{const[x,y]=XY(r,a);const pt=(rr,d)=>`${n(x+rr*Math.sin(d*D))} ${n(y-rr*Math.cos(d*D))}`
   for(let i=0;i<5;i++){const d=t+i*72,c=`${n(x)} ${n(y)}`;b.add('#FFFFFF',`M${c}L${pt(q*.46,d-36)}L${pt(q,d)}z`);b.add('#8FB2F2',`M${c}L${pt(q,d)}L${pt(q*.46,d+36)}z`)}}
 ;[[44.6,18,5.8,8],[44.4,66,4.2,-14],[44.6,112,5.4,20],[44.4,156,4,-6],[44.6,200,5.8,14],[44.4,246,4.2,-20],[44.6,290,5.6,4],[44.4,336,4.2,26]].forEach(x=>star(...x))
 let d='';for(const[r,a,q]of[[46,42,1],[43,48,.8],[45.4,88,1.1],[43.2,94,.8],[45.6,133,.9],[43,176,1.1],[46.2,180,.8],[45.4,222,1],[43.4,227,.8],[45.8,266,1],[43,270,.9],[45.6,312,1.1],[43.2,317,.8],[45.6,355,1],[43,352,.8]])d+=dot(r,a,q,'#BFD4FF')
 F.stars=band({rim:'#0A1436',base:'#24428F',hi:'#4B73CE',lo:'#162A63',wall:'#0A1436',wallHi:'#4B73CE'},{h:2,l:3})+d+b.out()}
// Горизонт событий: поток света
{const com=(R,w,a,z,c)=>{const o=[],i=[],m=Math.ceil((z-a)/38);for(let k=0;k<=m;k++){const t=k/m,A=a+(z-a)*t,h=w*Math.pow(t,.8)/2;o.push([R+h,A]);i.unshift([R-h,A])}
   const go=(l,f)=>l.map(([r,q])=>`A${n(R)} ${n(R)} 0 0 ${f} ${P(r,q)}`).join('')
   return path(`M${P(...o[0])}${go(o.slice(1),1)}A${n(w/2)} ${n(w/2)} 0 0 1 ${P(...i[0])}${go(i.slice(1),0)}z`,c)}
 F.galaxy=circ(50,'#0D0720')+circ(48.7,'#2A1B52')+circ(41.2,'#0D0720')
  +com(44.9,8,-20,290,'#6E3F9A')+com(44.9,8,40,292,'#A9641F')+com(45.1,6.6,80,293,'#F0A93E')+com(45.6,4.4,130,293.5,'#FFD782')+com(46.1,2.2,190,293,'#FFF6DA')
  +dot(44.8,322,1.2,'#C9B3F0')+dot(46.4,336,.8,'#C9B3F0')+dot(43.4,345,.9,'#C9B3F0')}
// Мишура: косые пряди с бахромой
{const G=['#FFE9A8','#EDB24A','#A9701C'],S=['#FFFFFF','#CBD5DD','#82909D'],E=['#7BE0A4','#2F9A62','#17603A'],R=['#FF9A94','#D93F4C','#8E1F31'],C=[G,R,S,G,E,S,G,R,S,G,E,S],b1=bag(),b2=bag(),b3=bag()
 C.forEach((c,j)=>{const a=j*30,g=lit(a+20)
  for(let i=0;i<4;i++){const x=a+i*7.5,h=[49.4,48.2,50,48.6][i];b1.add(c[2],poly([42,x-1],[h,x+15],[42,x+7]));b2.add(g>-.3?c[1]:c[2],poly([42,x-.6],[h-.4,x+14.4],[42,x+3.6]))}
  const st=(p,q)=>`M${P(38,a+p-14)}Q${P(43,a+p-8)} ${P(46.4,a+p+6)}L${P(46.4,a+q+6)}Q${P(43,a+q-8)} ${P(38,a+q-14)}z`
  b3.add(c[2],st(0,30.4));b3.add(c[1],st(1,21));b3.add(g>-.2?c[0]:mix(c[0],c[1],.5),st(3,10))})
 F.tinsel=b1.out()+b2.out()+b3.out()}
// Гирлянда: еловый венок с огоньками; второй набор — те же места, другие цвета
{const b=bag(),k=36,s=10;for(let i=0;i<k;i++){const a=i*s,g=lit(a),h=i%2?47.6:49.8;b.add(tone(['#4FB07E','#2F8659','#1F6643'],g),poly([40,a-5],[h,a+5],[40,a+2]));b.add(tone(['#1F6643','#17492F','#103724'],g),poly([40,a+2],[h,a+5],[40,a+7]));}
 const wire=()=>{let d='';for(let i=0;i<12;i++){const a=i*30;d+=`${i?'':'M'+P(44.6,0)}Q${P(47.4,a+8)} ${P(44.4,a+15)}Q${P(41.4,a+22)} ${P(44.6,a+30)}`}return`<path d='${d}' fill='none' stroke='#0A2417' stroke-width='1.2'/>`}
 const B=[['#FF6B5E','#B82C33','#FFD0C6'],['#FFD166','#C98A1C','#FFF3C9'],['#58D3A0','#1E8A60','#D2FBE8'],['#56C6F0','#1E7FAE','#DDF6FF']]
 const bulbs=(sh)=>{let o='';for(let i=0;i<12;i++){const a=i*30+15,c=B[(i+sh)%4],r=i%2?43.8:45.8;o+=dot(r,a,3.7,c[1])+dot(r+.5,a-.8,3,c[0])+dot(r+1.2,a-2,1,c[2])}return o}
 F.garland=circ(45.6,'#103724')+b.out()+wire()+bulbs(0)
 module.exports.R2={garland:bulbs(2)}}
// Ледяная кромка: прозрачный обод под снежной шапкой
{ F.icerim=band({rim:'#2E7FAE',base:'#8FD0F2',hi:'#E6F7FF',lo:'#5AAAD6',wall:'#2E7FAE',wallHi:'#E6F7FF'},{h:3,l:3.4})
  +path(poly([48.7,60],[48.7,70],[41.2,82],[41.2,68])+poly([48.7,150],[48.7,163],[41.2,172],[41.2,162])+poly([48.7,232],[48.7,246],[41.2,240],[41.2,230]),'#BFE6FA')+path(`M${P(50,284)}A50 50 0 0 1 ${P(50,46)}Q${P(46.6,50)} ${P(45.6,42)}Q${P(44.6,35)} ${P(42.6,34)}Q${P(40.4,31)} ${P(42.4,24)}Q${P(44.4,19)} ${P(42,12)}Q${P(39.6,5)} ${P(41.6,-3)}Q${P(43.8,-9)} ${P(41.2,-16)}Q${P(39.4,-24)} ${P(42,-31)}Q${P(44.4,-37)} ${P(42.6,-44)}Q${P(41,-52)} ${P(43.8,-58)}Q${P(46.6,-61)} ${P(46.4,-68)}Q${P(46.8,-77)} ${P(50,-76)}z`,'#8DBAD4')
  +path(`M${P(49,287)}A49 49 0 0 1 ${P(49,43)}Q${P(47.8,46)} ${P(47,39)}Q${P(46.2,33)} ${P(44.2,31)}Q${P(42,28)} ${P(44,22)}Q${P(45.8,17)} ${P(43.6,10)}Q${P(41.4,4)} ${P(43.2,-3)}Q${P(45.2,-9)} ${P(42.8,-16)}Q${P(41,-24)} ${P(43.6,-31)}Q${P(45.8,-37)} ${P(44.2,-44)}Q${P(42.8,-51)} ${P(45.4,-56)}Q${P(47.8,-60)} ${P(47.6,-66)}Q${P(48,-74)} ${P(49,-73)}z`,'#FFFFFF')}
// Леденец: витые полоски
{const k=12,s=30;let r='',p='',w='';const st=(a,z)=>`M${P(38,a)}Q${P(44,a+3)} ${P(48.9,a+15)}A48.9 48.9 0 0 1 ${P(48.9,z+15)}Q${P(44,z+3)} ${P(38,z)}z`
 for(let i=0;i<k;i++){const a=i*s;r+=st(a,a+14);p+=st(a+11,a+14.4);w+=st(a+26,a+30)}
 F.candy=circ(50,'#B9545A')+circ(48.9,'#FFF4EC')+path(w,'#F2C9C2')+path(r,'#E5394A')+path(p,'#A81F36')}
// Северное сияние: складки света
{const C=['#3FE0A6','#33CDB4','#2FB4D4','#4C93EC','#7C78F2','#A565EC','#CB62E4','#9C6CF0','#6A86F0','#3FA9E0','#34C6C0','#3AD8AC'],k=24,s=15,hh=(i)=>46.8+2.2*Math.sin(i*1.31)+Math.sin(i*2.62)*.8;let d='',e='',l=''
 for(let i=0;i<k;i++){const a=i*s,c=C[Math.floor(i/2)]
  d+=path(poly([39,a],[hh(i),a+6],[hh(i+.6)-.6,a+15],[39,a+9]),c)+path(poly([39,a+9],[hh(i+.6)-.6,a+15],[hh(i+1),a+21],[39,a+s+.2]),mix(c,'#0a1538',.42))}
 F.aurora=circ(50,'#081C2C')+circ(48.8,'#0E3044')+d+circ(40.8,'#C9FBE6')+circ(39.8,'#0E3044')}

// Слои поверх цвета акцента (в картинку переменные темы не передать)
const OVER={}
{const rim=(o)=>`<circle cx='50' cy='50' r='49.3' fill='none' stroke='#120a1e' stroke-width='1.6' stroke-opacity='${o}'/>`
 const W=P
 let d='',l='';for(let i=0;i<7;i++){const a=i*360/7;d+=poly([49,a-3.4],[49,a+3.4],[41,a+3.9],[41,a-3.9]);l+=poly([49,a-3.4],[49,a-.6],[41,a-.4],[41,a-3.9])}
 // «Неделя»: стальной обруч с перемычками, в окошках — дни
 const hoop=(r,w,c)=>`<circle cx='50' cy='50' r='${r}' fill='none' stroke='${c}' stroke-width='${w}'/>`
 OVER.week=arc(47.6,225,405,2.4,'#fff',"butt").replace("/>"," stroke-opacity='.3'/>")+arc(42.4,45,225,2.2,'#120a1e',"butt").replace("/>"," stroke-opacity='.22'/>")
  +hoop(48.8,2.4,'#5C6873')+arc(48.8,225,405,2.4,'#DDE4EA','butt')+hoop(40.4,2.4,'#46515B')+arc(40.4,45,225,1.6,'#DDE4EA','butt')+path(d,'#7E8A95')+path(l,'#EDF2F5')
 // «Пульс»: линия сердцебиения рельефом
 const beat=[[-24,44.8],[-17,47.2],[-11,44.8],[-7,43.8],[0,49],[8,40.4],[14,46],[19,44.8]]
 const line=(dr,da)=>{let o='';for(let i=0;i<3;i++){beat.forEach(([a,r],j)=>{const p=W(r+dr,a+i*120+45+da);o+=!o?'M'+p:j?'L'+p:`A${n(44.8+dr)} ${n(44.8+dr)} 0 0 1 ${p}`})}return o+`A${n(44.8+dr)} ${n(44.8+dr)} 0 0 1 ${W(44.8+dr,21+da)}z`}
 const st=(q,c,w,x)=>`<path d='${q}' fill='none' stroke='${c}' stroke-width='${w}'${x||''} stroke-linejoin='round'/>`
 OVER.pulse=cres(50,315,2.6,"#fff' fill-opacity='.45")+cres(50,135,4,"#120a1e' fill-opacity='.38")+cres(41.4,135,1.8,"#fff' fill-opacity='.45")+cres(41.4,315,1.8,"#120a1e' fill-opacity='.4")+rim('.35')
  +st(line(-.7,1),'#120a1e',2.2," stroke-opacity='.4'")+st(line(0,0),'#fff',2.2)}

// ---- слой света поверх вращающихся
const LIT=cres(48.8,315,2.4,'#fff" fill-opacity=".34').replace(/"/g,"'")+cres(48.8,135,3.4,"#120a1e' fill-opacity='.4")+cres(41,135,1.8,"#fff' fill-opacity='.4")+cres(41,315,1.8,"#120a1e' fill-opacity='.45")
Object.assign(module.exports,{F,band,bag,poly,path,circ,dot,arc,cres,lit,tone,mix,P,XY,n,LIT,small,OVER})
