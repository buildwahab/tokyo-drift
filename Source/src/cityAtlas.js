import * as T from 'three/webgpu'

// Hand-lettered businesses and print layouts. Each panel is drawn once and
// shared between the signs, kiosks and floor directories around the city.
const tenants = [
  ['焼肉一番','YAKINIKU  ICHIBAN',0xb91812,0xfff5d0],
  ['ラーメン','中華そば  •  大盛無料',0xffd446,0x291c1a],
  ['新宿ゲーム','GAME  STATION',0x1459ce,0xfaffff],
  ['カラオケ','KARAOKE  CLUB',0xfffaf3,0xc71a64],
  ['海鮮居酒屋','北海道直送　旬の魚',0x951810,0xfff4de],
  ['串焼き','備長炭　鳥久',0xfff7d9,0x392722],
  ['本・雑誌','BOOKS  +  MUSIC',0x2c4547,0xffffff],
  ['薬 マツダ','DRUG & COSMETIC',0xffe04d,0x0c3459],
  ['中華食堂','餃子と炒飯',0xd9231b,0xfffff8],
  ['寿司 鮨辰','す し 処',0x122032,0xf4f0dc],
  ['純喫茶','COFFEE   /   TEA',0xf1e1c3,0x452a22],
  ['音楽館','RECORDS  &  SOUND',0x258cc0,0xf8ffff],
  ['東京酒場','生ビール  ¥380',0x252222,0xffe0a9],
  ['まんが喫茶','INTERNET  CAFE',0xf7f5ff,0x176593],
  ['丼 たつや','名物　天丼・そば',0xff7623,0xffffff],
  ['クラブ夜光','CLUB   YAKŌ',0x22192f,0xfe779e],
  ['珈琲 茶屋','SINCE   1965',0x1d6556,0xfff9d7],
  ['新宿劇場','SHINJUKU   CINEMA',0xe0f2fe,0x183258],
  ['電気館','CAMERA   AUDIO   PC',0xd80e1e,0xffffff],
  ['唐揚げ','九州名物  からあげ',0xfbe9c5,0x8e2511],
  ['大衆酒場','焼 鳥 ・ 地 酒',0xbb2920,0xffefcb],
  ['銀河ビル','GINGA   BLDG.',0xffffff,0x2f343a],
  ['たこ焼き','大阪名物  八福',0xeb5b20,0xfffdd6],
  ['青葉酒店','SAKE   &   WINE',0x15453b,0xf9fff4],
  ['渋谷プラザ','SHIBUYA  PLAZA',0xf1f4fd,0x2c326a],
  ['シネマ','CINEMA  EAST',0xf00e47,0xffefe0],
  ['メトロ書店','METRO  BOOKS',0x004270,0xf3fffe],
  ['百貨店','TOKYO  DEPT. STORE',0xffffff,0x161a26],
  ['レコード','VINYL  +  CD',0xe7ac0c,0x182331],
  ['渋谷楽器','SHIBUYA  MUSIC',0x8b132c,0xfffce6]
]
const css = n => typeof n === 'number' ? '#'+n.toString(16).padStart(6,'0') : n
const jp='"Yu Gothic", "MS Gothic", "Hiragino Kaku Gothic ProN", sans-serif'
const brush='"Yu Mincho", "MS Mincho", "Noto Serif CJK JP", serif'
export const litColor = i => tenants[i][2]
export function atlas(rng){
  const size=4096,c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d',{alpha:false}), uv={}
  function rect(x,y,w,h,col){ctx.fillStyle=css(col);ctx.fillRect(x,y,w,h)}
  function dot(x,y,r,col){ctx.fillStyle=css(col);ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()}
  function label(s,x,y,w,h,col,font=jp,weight=900){
    ctx.font=weight+' '+h+'px '+font
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=css(col)
    ctx.fillText(s,x,y,w)
  }
  function grad(x,y,w,h,a,b,c,vertical=false){
    const g=ctx.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0))
    g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,c)
    ctx.fillStyle=g;ctx.fillRect(x,y,w,h)
  }
  function item(id,x,y,w,h,draw){
    const p=2
    uv[id]=[(x+p)/size,1-(y+h-p)/size,(x+w-p)/size,1-(y+p)/size]
    ctx.save();ctx.translate(x,y)
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
    draw(w,h)
    ctx.restore()
  }
  const shade=(w,h)=>{grad(0,0,w,h,'#16112155','#9998ba00','#1a112355');grad(0,0,w,h,'#22112245','#ffffff08','#24102f40',true)}
  function polygon(points,col){
    ctx.beginPath();ctx.moveTo(...points[0])
    for(const p of points.slice(1))ctx.lineTo(...p)
    ctx.closePath();ctx.fillStyle=css(col);ctx.fill()
  }
  // Restaurant seals use concentric, imperfect ink strokes. The lettering is
  // lightly rotated inside its square in the manner of a carved hanko.
  function seal(s,x,y,r,ink,paper){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.114)
    rect(-r,-r,2*r,2*r,ink);rect(-r+3,-r+3,2*r-6,2*r-6,paper)
    rect(-r+6,-r+6,2*r-12,2*r-12,ink)
    label(s,0,r*.068,r*1.55,r*1.519,paper,brush)
    for(let k=0;k<260;k++)rect(rng()*r*2-r,rng()*r*2-r,rng()*2+.21,rng()*1.47,paper)
    ctx.restore()
  }
  // Horizontal fascias and double-sided projecting signs
  tenants.forEach(([name,sub,bg,fg],i)=>{
    item('h'+i,(i%6)*672,Math.floor(i/6)*160,672,160,(w,h)=>{
      rect(0,0,w,h,bg)
      if(i===2||i===11||i===29){
        grad(0,0,w,h,'#11092b',i===29?'#bf1823':'#143389','#100c31')
        ctx.save();ctx.transform(1,0,-.19,1,31,0)
        for(let j=0;j<7;j++)rect(12,16+18*j,43+18*(j%4),11,j<3?'#efe431':'#f4354b')
        label(name,360,71,467,109,'#ca1637');label(name,355,64,467,109,'#fff')
        rect(112,122,488,31,'#ef324a');label(sub,353,138,451,25,'#fff','Arial, '+jp)
        for(let j=0;j<3;j++)rect(608+13*j,14,7,138,j===1?'#ffce21':'#ff2631')
        ctx.restore()
      }else if([1,5,9,19,20,22].includes(i)){
        rect(0,0,w,h,i===19?'#241d1b':bg)
        const ink=i===19?'#ffe6a7':fg
        for(let j=13;j<665;j+=10)rect(j,1,rng()+.88,h,'#5b2a160e')
        rect(2,2,w-4,8,'#8d2222');rect(2,150,w-4,8,'#8d2222')
        seal(['炭','焼','鮨','揚','酒','福'][[1,5,9,19,20,22].indexOf(i)],75,78,51,'#c32a1e','#ffedc6')
        ctx.save();ctx.translate(135,85);ctx.rotate(-.043)
        label(name,181,1,344,121,ink,brush,900);ctx.restore()
        rect(516,28,2,106,ink)
        label(sub,587,53,120,24,ink,brush)
        rect(532,76,112,56,'#ab1b10');label('営業中',588,107,106,35,'#fff0d5',brush)
      }else if([7,13,18,24,26].includes(i)){
        rect(14,11,141,138,fg)
        label(name[0],85,87,116,115,bg)
        rect(173,18,w-188,4,fg)
        label(name.replaceAll(' ',''),413,72,436,87,fg)
        rect(173,115,w-188,34,fg);label(sub,409,134,419,28,bg)
      }else if(i%3===1){
        rect(10,10,w-20,h-20,fg);rect(14,14,w-28,h-28,bg)
        label(name,240,86,408,100,fg,brush)
        rect(464,19,182,122,fg)
        label(sub,555,55,161,30,bg)
        label('営業中',555,107,155,41,bg)
      }else if(i%3===2){
        label(name,335,61,605,98,fg)
        rect(0,114,672,46,fg)
        label(sub,336,137,630,33,bg,'Arial, '+jp)
      }else{
        dot(88,80,62,fg);dot(88,80,57,bg);dot(88,80,53,fg)
        label(name[0],88,86,96,87,bg,brush)
        label(name,398,62,446,101,fg)
        label(sub,398,133,449,32,fg,'Arial, '+jp)
      }
      // Dust under the metal lip, running enamel stains and end fasteners.
      for(let j=0;j<113;j++)rect(672*rng(),0,1+rng()*4,rng()**3*80,'#3f210d13')
      for(let x=10;x<w;x+=162){dot(x,9,2.7,'#1d17157a');dot(x,8,1.52,'#eeeeed9f')}
      shade(w,h)
    })
    item('v'+i,Math.floor(i%30)*136,800,136,704,(w,h)=>{
      rect(0,0,w,h,bg)
      if([2,11,15,17,25].includes(i)){
        const accent=i===2?'#2bdcff':i===25?'#dc194b':'#f8b93a'
        rect(0,0,w,h,'#181624')
        for(let k=9;k<h;k+=15){
          for(const x of [10,w-10])dot(x,k,3.9,k%3?'#F9E6B3':accent)
        }
        const top=i===2?'GAME':i===17||i===25?'CINE':'LIVE'
        label(top,w/2,64,104,31,accent,'Arial')
        const letters=Array.from(name)
        letters.forEach((l,j)=>label(l,68,98+503/letters.length*(j+.5),100,91,'#fffaf2'))
        rect(22,618,92,64,accent);label((1+i%5)+'F',68,655,75,59,'#201f34','Arial')
        return
      }
      if(i%3!==0){rect(7,8,w-14,h-16,fg);rect(10,11,w-20,h-22,bg)}
      const letters=Array.from(name.replaceAll(' ',''))
      if(i%2===1){
        dot(68,69,47,fg)
        label(letters[0],68,73,80,75,bg,brush)
      }else{
        rect(0,0,w,100,fg)
        label(i%4?'24H':'新宿',68,54,113,54,bg)
      }
      const step=469/letters.length
      letters.forEach((l,k)=>label(l,68,131+(k+.5)*step,114,Math.min(123,step),fg,i%4===0?brush:jp))
      rect(0,623,w,h-623,fg)
      label(((i*7)%6+1)+'F',68,670,104,73,bg,'Arial')
      shade(w,h)
    })
  })
  // Shop-window interiors: receding ceilings, visible fluorescent tubes,
  // layered shelves, menu tickets, wall reflections and mullions.
  for(let k=0;k<12;k++)item('s'+k,k%6*672,1504+Math.floor(k/6)*360,672,360,(w,h)=>{
    const warm=[0,1,3,4,9,10].includes(k),bulb=warm?'#ffda8c':'#e3ffff'
    const pick=a=>a[Math.floor(rng()*a.length)]
    const bottles=['#8a663f','#f9da92','#e2d2a1','#412322','#23432d','#54403d']
    const cartons=['#da3850','#0b89b6','#f6c887','#97272e','#eacbc4','#efd8d1','#2f7d9d','#a4d2d9','#e25e25']
    const dark=warm?'#26120d':'#1d2933'
    function glow(x,y,r,col){
      const g=ctx.createRadialGradient(x,y,1,x,y,r)
      g.addColorStop(0,col);g.addColorStop(.19,col+'b0');g.addColorStop(1,col+'00')
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
    }
    rect(0,0,w,h,dark)
    grad(0,29,w,310,warm?'#502d1d':'#223542',warm?'#ce8d4e':'#bacbce',warm?'#412113':'#314b59')
    if(k===0||k===1||k===4||k===9){
      const wall=['#6c3721','#66251b','','','#c6a474','','','','','#403328'][k]
      rect(0,12,w,188,wall)
      for(let x=0;x<w;x+=8)rect(x,5,1.4,187,'#140e0b42')
      for(let x=0;x<w;x+=116){
        rect(x,0,7,344,'#291511')
        rect(x+9,76,104,113,'#1b1716a9')
        if(k!==9){
          for(let i=0;i<4;i++){
            const u=x+10+i*26
            rect(u,76,22,77,'#f3d5a2')
            label(pick(['豚','酒','串','丼','麦','寿','牛','鳥']),u+11,96,16,17,dark,brush)
            label(pick(['肉','飯','物','酒','茶','司','丼','焼']),u+11,115,16,17,dark,brush)
            label('¥'+pick([350,500,600,780]),u+11,142,19,10,'#7b1e10')
          }
        }else{
          for(let i=0;i<7;i++)rect(x+14,85+i*14,rng()*76+13,2,'#c3ae89')
          label('CAFÉ',x+60,54,94,25,'#fff3d0','Georgia')
        }
        if(k===1||k===0||k===4){
          rect(x+6,164,108,7,'#45230c');rect(x+6,163,108,2,'#ce732c')
          for(let u=x+8;u<x+107;u+=11)rect(u,174,7,21,pick(bottles))
        }
      }
      rect(0,0,w,45,dark)
      for(let x=0;x<w;x+=55)rect(x,0,9,44,'#140907')
      for(let x=44;x<w;x+=k===4?138:95){
        const y=k===4?66:48
        rect(x-1,0,2,y,'#120b09');dot(x,y,18,k===1?'#c72412':'#b4622b')
        glow(x,y+12,90,k===1?'#fc4923':'#ffb23d')
        rect(x-15,y+9,30,5,'#fff1ac')
      }
      rect(0,198,500,124,'#1e110e');rect(0,193,513,8,'#b2622b')
      for(let x=8;x<490;x+=14)rect(x,212,5,108,'#493029')
      for(let x=45;x<507;x+=92){
        rect(x-15,267,7,67,dark);rect(x+16,267,7,67,dark)
        rect(x-24,256,55,14,k===1?'#762312':'#261510')
        rect(x-24,254,55,3,'#926246')
      }
      if(k===4||k===9){
        rect(0,226,512,70,'#c29a6e')
        for(let x=25;x<512;x+=33){
          dot(x,265,13,pick(['#f7e4af','#e9bf73','#a94a2e']))
          rect(x-9,254,9,7,'#be3723')
        }
      }
    }else if(k===3){
      rect(0,0,w,h,'#39201b')
      for(let x=0;x<w;x+=112){
        grad(x+7,51,99,178,'#824127','#ffbc70','#713624')
        for(let j=1;j<6;j++)rect(x+j*19,51,2,177,'#3e2418')
        for(let j=1;j<9;j++)rect(x+7,51+j*20,99,3,'#513021')
        for(let j=1;j<16;j++)rect(x+j*7,236,2,87,'#1c100c')
      }
    }else if(k===2||k===6){
      // Crane games, lit bezels and music machines.
      const accent=k===2?'#10c7ff':'#ff3455'
      rect(0,0,w,h,'#15132b')
      for(let j=0;j<8;j++){
        const x=3+j*84
        rect(x,88,78,217,'#384a66')
        rect(x+5,95,68,196,'#1d203c')
        grad(x+8,119,62,103,accent,'#ecf8ff',accent)
        rect(x+4,109,69,5,accent);rect(x+4,225,69,4,accent)
        for(let m=0;m<54;m++)dot(x+12+rng()*53,179+rng()*37,3+rng()*4,pick(cartons))
        rect(x+38,119,2,14,dark);dot(x+39,134,5,'#8297b4')
        label(k===2?'CATCH!':'BEAT',x+38,103,62,14,'#fff')
        dot(x+23,240,4,'#ed3f3c');dot(x+49,240,4,'#a9ec59')
        rect(x+20,257,43,22,'#101329')
      }
      for(let y=10;y<75;y+=17)rect(0,y,w,3,accent)
      for(let x=0;x<w;x+=130)glow(x,88,77,accent)
    }else if(k===8){
      rect(0,0,w,h,'#142328')
      for(let x=18;x<570;x+=218){
        grad(x,80,187,226,'#263d50','#8c959d','#3e525d')
        rect(x+93,80,3,226,dark)
        rect(x+72,55,42,20,'#111419')
        label('↑  1',x+92,68,37,15,'#e8592c')
        rect(x+45,28,98,5,'#c4fff9')
        dot(x+200,198,4,'#73e578')
      }
    }else{
      for(let j=0;j<3;j++)for(let i=0;i<6;i++)rect(20+i*116+j*11,20+j*25,85-j*14,8-j,bulb)
      rect(0,88,w,212,warm?'#472722':'#3c4243')
      for(let row=0;row<5;row++){
        const y=125+row*42
        rect(0,y,w,3,bulb)
        for(let x=0;x<w;x+=k===7?32:12){
          const color=pick(warm?bottles:cartons)
          let bh=19+rng()*12
          if(k===7){
            rect(x+1,y-33,30,31,color)
            dot(x+16,y-17,8,pick(cartons));rect(x+3,y-5,22,2,'#fff')
          }else{
            rect(x,y-bh,10,bh,color);rect(x+2,y-bh-5,6,5,color)
            rect(x+1,y-bh/2,8,6,'#eae6e394');rect(x+1,y-bh,1,bh,'#ffffff40')
          }
        }
      }
      rect(0,175,w,26,k===5?'#103d7e':k===10?'#573728':k===7?'#8d2020':'#107377')
      rect(0,201,w,6,'#e67e31')
      label(k===5?'医薬品     医療用品      DRUG  STORE':k===10?'日本酒   •    焼酎     SAKE  &  WINE':k===7?'MUSIC    +    VINYL    •    TOKYO':'東京マート   TOKYO MART       •       24  HOURS',332,190,620,18,'#fff')
    }
    for(let x=0;x<672;x+=112){
      grad(x,0,112,h,'#31445937','#0b15254a','#719dab36')
      rect(x,0,6,h,'#181e24');rect(x+5,0,1,h,'#a6a9ad')
      rect(x+8,0,3+rng()*13,h,'#84929e20')
    }
    rect(0,75,w,5,'#263038');rect(0,306,w,54,'#16191d')
    grad(0,235,w,94,'#110e1300','#130c0b33','#0d090ceb',true)
    shade(w,h)
  })
  const ads=[
    ['渋谷','SHIBUYA   /   SOUND  WAVE','LIVE  AT  22:00',0x20182c,0xfdbd4e],
    ['新発売','雪   YUKI','天然水  100%',0x025aa2,0xfcfdff],
    ['音速','TOKYO  SPEED','MOTOR  FESTIVAL   ʼ26',0x18181d,0xff2342],
    ['東京','METRO  FM','89.6   MHz',0x125ec1,0xffffff],
    ['特選','極 上 生 ビ ー ル','麦 芽  1 0 0  %',0x55151d,0xffda7e],
    ['夜景','TOKYO   NIGHT','星空展    12.01  —  01.31',0x132340,0x83e8fe]
  ]
  ads.forEach(([head,body,sub,bg,fg],i)=>item('ad'+i,i*672,2224,672,432,(w,h)=>{
    rect(0,0,w,h,bg)
    if(i===0){
      rect(0,0,w,h,'#eeac16')
      dot(535,209,257,'#15172b')
      for(let r=104;r<255;r+=4){
        ctx.beginPath();ctx.arc(535,209,r,0,Math.PI*2)
        ctx.strokeStyle=r%12?'#f9efd91a':'#f9efd940';ctx.stroke()
      }
      dot(535,209,93,'#ba2534');dot(535,209,7,'#15172b')
      label('SOUND',535,173,109,26,'#fcf5d2','Arial')
      rect(499,245,72,3,'#efc29d')
      for(let y=29;y<81;y+=8)rect(23,y,242,3,'#1d1b24')
      label('渋谷',172,174,290,169,'#1d1b24')
      rect(26,260,363,71,'#fcf4db');label('SOUND WAVE',206,300,342,45,'#221b26','Arial')
      label(sub,166,377,277,36,'#241925','Arial')
    }else if(i===1){
      grad(0,0,w,h,'#128bbc','#80cce4','#f3fffa',true)
      polygon([[0,345],[287,99],[412,221],[529,156],[672,273],[672,432],[0,432]],'#36829e')
      polygon([[137,228],[287,99],[427,237],[343,196],[311,226],[265,168],[234,211],[217,188]],'#ebffff')
      grad(0,311,w,121,'#9deffc','#249ec6','#03578a',true)
      for(let j=0;j<168;j++)rect(rng()*w,318+rng()*111,rng()*94,.7+rng()*2.6,'#ddffff45')
      ctx.save();ctx.translate(514,213);ctx.rotate(.215)
      grad(-75,-128,150,315,'#aad9f5','#ecffff','#4b96b8')
      polygon([[-74,-128],[-38,-168],[38,-168],[74,-128]],'#e0f8ff')
      rect(-34,-187,68,29,'#e8ffff')
      for(let j=0;j<10;j++)rect(j*6-28,-182,3,23,'#bfddea')
      grad(-75,-65,150,155,'#1474ac','#3caadb','#0a5381')
      label('雪',1,-1,113,96,'#fff',brush);label('Y U K I',1,60,132,21,'#fff')
      for(let j=0;j<71;j++){const x=136*rng()-68,y=rng()*278-110;dot(x,y,3,'#e8feffb0');dot(x,y-1,1.5,'#0752988a')}
      ctx.restore()
      label('雪どけの一滴。',211,67,381,58,'#fff',brush)
      label('天然水',173,291,291,92,'#fff',brush)
      label('NATURAL  MINERAL  WATER',181,389,296,22,'#fff','Arial')
    }else if(i===2){
      ctx.save();ctx.transform(1,0,-.31,1,96,0)
      for(let j=0;j<17;j++)rect(297+j*23,0,5+j,w,'#e12339')
      for(let j=0;j<80;j++)rect(rng()*259,rng()*421,rng()*377,2,'#ff432b46')
      label('音速',250,137,459,226,'#fff5de')
      rect(-7,244,533,91,'#c92428')
      label('TOKYO SPEED',255,293,471,76,'#fff','Arial')
      for(let r=0;r<5;r++)for(let c=0;c<5;c++)if((r+c)%2)rect(632-r*29,-1+c*29,29,29,'#fff')
      ctx.restore();label(sub,293,388,480,44,'#fffdec','Arial')
    }else if(i===3){
      grad(0,0,w,h,'#172579','#306bcc','#224571')
      for(let j=0;j<78;j++){
        const t=(.17+rng()*.83)*(1+Math.cos(j*.31))
        const h=44+t*94
        grad(9*j,225-h,7,2*h,'#16d8fe','#497aea','#54bded',true)
      }
      label('METRO FM',332,108,596,133,'#fff','Arial')
      rect(122,195,425,98,'#ffe016')
      label('89.6  MHz',338,251,387,84,'#1a2144','Arial')
      label('東京の、今を聴く。',335,367,512,51,'#fff',brush)
    }else if(i===4){
      grad(0,0,w,h,'#321812','#8e3516','#2e1b14')
      ctx.save();ctx.translate(201,208);ctx.rotate(-.12)
      grad(-112,-143,224,336,'#914103','#ffcb2c','#b96803')
      for(let j=0;j<643;j++)dot(rng()*216-108,-128+rng()*311,.7+rng()*2.6,'#ffec8096')
      grad(-120,-146,21,341,'#fbe998','#fdeccf','#edb837')
      grad(99,-146,21,341,'#884f21','#ffea9f','#ffdc96')
      rect(-113,-141,224,74,'#f4eaca')
      for(let j=0;j<92;j++)dot(rng()*187-94,-157+rng()*80,rng()*27,'#fff8eb')
      label('麦',0,62,160,133,'#452a12',brush)
      ctx.restore()
      label('極上',491,136,258,149,'#ffe29e',brush)
      label('生ビール',494,255,298,76,'#fff',brush)
      label('麦 芽 一 〇 〇 ％',488,354,238,31,'#ffe3a5',brush)
    }else{
      grad(0,0,w,h,'#19112b','#28558e','#f58c65',true)
      for(let j=0;j<278;j++)dot(rng()*w,rng()*284,.4+rng()*1.7,'#c0eeff')
      dot(538,111,57,'#FFF5D8')
      for(let x=0;x<w;){
        let y=259+rng()*100,w0=21+rng()*52
        rect(x,y,w0,432-y,'#10152a')
        for(let j=x+5;j<x+w0-5;j+=9)for(let k=y+6;k<421;k+=12)if(rng()<.5)rect(j,k,5,6,rng()<.38?'#f9cc8e':'#80afd9')
        x+=w0-3
      }
      polygon([[430,402],[484,114],[531,404],[491,316],[476,316]],'#ff844e')
      rect(452,246,64,20,'#ffdec4');rect(465,174,36,8,'#ffdeb2')
      rect(481,45,5,93,'#ffd9c2');dot(483,44,4,'#ff3125')
      label('星空展',204,129,344,121,'#fff',brush)
      label('12.01  —  01.31',208,226,316,35,'#ffe5bb','Arial')
    }
    for(let y=0;y<h;y+=5)rect(0,y,w,1,'#0c10222e')
    shade(w,h)
  }))
  for(let k=0;k<8;k++)item('office'+k,k*512,2656,512,320,(w,h)=>{
    rect(0,0,w,h,'#161f29')
    const warm=k%3===0
    for(let i=0;i<4;i++){
      const lit=rng()<.33
      let x=i*128
      if(lit){
        grad(x,0,127,h,warm?'#ffd6a3':'#cce2ea',warm?'#906954':'#61747f','#1c2230',true)
        rect(x+24,46,96,11,warm?'#ffefd0':'#eeffff')
        for(let j=0;j<3;j++)rect(x+rng()*84,193+rng()*73,40,110,'#1a2434aa')
      }else grad(x,0,127,h,'#132135','#2d3e51','#0c1928',true)
      rect(x,0,6,h,'#101a24');rect(x+6,0,2,h,'#5b6770')
      if(rng()<.6)for(let y=0;y<98+(i%3)*33;y+=6)rect(x+8,y,119,3,lit?'#141c274e':'#77829623')
    }
    rect(0,81,w,5,'#202c36');shade(w,h)
  })
  item('machine',0,2976,296,512,(w,h)=>{
    rect(0,0,w,h,'#f2eee8');rect(10,48,w-20,242,'#f6fbfb')
    label('DRINKS    つめた〜い',148,31,257,25,'#150e12')
    for(let y=60;y<280;y+=77)for(let x=16;x<274;x+=27){
      const col=tenants[Math.floor(rng()*30)][2]
      rect(x,y+9,21,40,col);rect(x+4,y,13,15,col);rect(x+2,y+19,17,14,'#ffffffbd')
      rect(x,y+55,21,10,'#194776');dot(x+10,y+60,3,'#9de5fe')
    }
    label('自販機',82,355,119,37,'#feeedf')
    rect(191,319,85,62,'#252e33');rect(213,330,47,12,'#6dcfac')
    rect(41,428,189,50,'#242c34');shade(w,h)
  })
  uv.drinks=[10/size,1-3266/size,286/size,1-3024/size]
  item('menu',296,2976,288,512,(w,h)=>{
    rect(0,0,w,h,'#ece1c4');rect(0,0,w,103,'#af2220')
    label('本日の特選',144,60,266,54,'#fff',brush)
    for(let i=0;i<4;i++){
      let y=159+i*92
      dot(58,y,41,'#553120');dot(58,y,34,'#dda256')
      for(let j=0;j<18;j++)dot(58+(rng()-.5)*40,y+(rng()-.5)*40,rng()*11,['#f9ce7c','#824921','#e69555','#517652'][j%4])
      label(['醤油ラーメン','味噌ラーメン','焼き餃子','中華そば'][i],192,y-15,164,24,'#241b17')
      label('¥'+[780,860,380,720][i],191,y+16,158,35,'#a8321d')
    }
    shade(w,h)
  })
  item('gate',584,2976,1496,256,(w,h)=>{
    rect(0,0,w,h,'#f43121');rect(14,14,w-28,h-28,'#4d1712')
    rect(27,27,w-54,h-54,'#fff4d8')
    label('歌 舞 伎 町 一 番 街',749,143,1367,174,'#c52619',brush)
    shade(w,h)
  })
  item('ac',584,3232,392,256,(w,h)=>{
    rect(0,0,w,h,'#d8d5cf');dot(130,128,110,'#313639')
    for(let r=10;r<108;r+=9){ctx.strokeStyle='#989894';ctx.lineWidth=3;ctx.beginPath();ctx.arc(130,128,r,0,Math.PI*2);ctx.stroke()}
    for(let x=254;x<386;x+=8)rect(x,62,3,170,'#777774')
    rect(302,18,75,21,'#356396');shade(w,h)
  })
  item('shutter',976,3232,512,512,(w,h)=>{
    rect(0,0,w,h,'#adb3b0');for(let y=0;y<h;y+=12){rect(0,y,w,2,'#363b40');rect(0,y+3,w,2,'#e0e3df')}
    shade(w,h)
  })
  item('paper',1488,3232,512,512,(w,h)=>{
    rect(0,0,w,h,'#f2c494')
    for(let x=0;x<=512;x+=64)rect(x,0,9,h,'#3e281c')
    for(let y=0;y<512;y+=85)rect(0,y,w,7,'#493624')
    shade(w,h)
  })
  item('paving',2080,2976,896,896,(w,h)=>{
    for(let x=0;x<w;x+=56)for(let y=0;y<h;y+=56){
      const v=Math.floor(rng()*38)+200
      rect(x,y,56,56,'#545356');rect(x+1,y+1,54,54,'rgb('+v+','+v+','+v+')')
      rect(x+1,y+1,54,1,'#fff')
    }
    for(let i=0;i<47000;i++)rect(rng()*w,rng()*h,2,2,'#15132619')
  })
  item('tiles',2976,2976,896,896,(w,h)=>{
    rect(0,0,w,h,'#88898a')
    for(let y=0;y<h;y+=56)for(let x=0;x<w;x+=112){
      let v=Math.floor(221+rng()*26)
      rect(x+2,y+2,110,54,'rgb('+v+','+v+','+v+')');rect(x+2,y+2,110,3,'#f4f1ef')
    }
    for(let i=0;i<38000;i++)rect(rng()*w,rng()*h,2,2,'#12121218')
  })
  const curtains=[
    ['らーめん','#912015','#f5eacf'],
    ['居酒屋','#222937','#f0dfbd'],
    ['寿 司','#e6d3af','#251d17'],
    ['唐揚げ','#ba280e','#fff6dd']
  ]
  for(let i=0;i<4;i++)item('noren'+i,240+450*i,3744,450,192,(w,h)=>{
    const [s,bg,fg]=curtains[i]
    rect(0,0,w,h,bg)
    label(s,w/2,h*.56,409,105,fg,brush)
    for(let j=0;j<5;j++){
      const x=j*90
      grad(x,0,90,h,'#110a0c55','#fee5ca12','#19060855')
      rect(x,28,3,171,'#18100c')
      rect(x+5,22,2,170,'#ffeee544')
    }
    rect(0,18,w,3,'#13131633');shade(w,h)
  })
  for(let i=0;i<6;i++)item('poster'+i,i*162,3488,162,256,(w,h)=>{
    const bg=['#801e14','#f0d09d','#09395f','#e09a28','#a9244e','#ead7a4'][i]
    const fg=i%2===0?'#fff4cd':'#271615'
    rect(0,0,w,h,bg)
    label(['季節限定','生ビール','新発売','大売出し','音楽祭','写真展'][i],81,37,140,29,fg)
    if(i===1){
      dot(81,116,53,'#48251c')
      dot(112,123,26,'#e7dcc2');dot(112,123,18,'#48251c')
      grad(48,86,63,78,'#bc6614','#ffd533','#cd6d0e')
      for(let x=51;x<108;x+=13)rect(x,102,3,55,'#ffe69b')
      for(let j=0;j<52;j++)dot(52+52*rng(),84+12*rng(),4+7*rng(),'#fffdf6')
      rect(51,160,59,4,'#ffedc5')
    }else if(i<4){
      dot(81,116,53,'#e3b057')
      for(let j=0;j<69;j++){
        let a=rng()*6.28,l=rng()*45
        dot(81+l*Math.cos(a),116+l*Math.sin(a),rng()*8,['#da9452','#f0c477','#67351b','#f9d298','#904119'][j%5])
      }
    }else{
      dot(81,116,53,i===4?'#e99183':'#ce3b27')
      label(i===4?'夜':'春',81,117,95,88,fg,brush)
    }
    label(['¥680','¥380','¥550','半額','22:00','3月'][i],81,195,138,39,fg)
    for(let y=221;y<245;y+=5)rect(17,y,rng()*31+94,2,fg)
    shade(w,h)
  })
  item('vendSide',2000,3232,80,256,(w,h)=>{
    rect(0,0,w,h,'#f5f2ec')
    for(let i=0;i<3;i++)label('飲料水'[i],40,47+i*67,49,55,'#211d1b')
    rect(9,219,63,22,'#d0c8a6')
    label('24 H',40,231,60,18,'#542727')
    shade(w,h)
  })
  item('lantern',2000,3488,80,256,(w,h)=>{
    rect(0,0,w,h,'#ff672e')
    for(let y=0;y<h;y+=11)rect(0,y,w,2,'#c43012')
    for(let i=0;i<2;i++)label('焼鳥'[i],40,83+i*83,73,68,'#231917',brush)
    shade(w,h)
  })
  // Enamel block-number plates and engraved stone family name tablets.
  const surnames=['小林','高橋','鈴木','森田','藤田','山下','伊藤','吉田','長谷川','佐藤']
  surnames.forEach((name,k)=>{
    item('name'+k,2080+88*k,3874,88,214,(w,h)=>{
      const dark=k%3===1
      rect(0,0,w,h,dark?'#171714':'#e9e5d2')
      for(let n=0;n<490;n++)dot(rng()*w,rng()*h,rng()*1.5,'#78716133')
      const step=178/name.length
      Array.from(name).forEach((l,i)=>label(l,44,21+(i+.5)*step,66,65,dark?'#ddd8ce':'#22201d',brush))
      shade(w,h)
    })
    item('address'+k,2960+88*k,3874,88,214,(w,h)=>{
      rect(0,0,w,h,'#166069');rect(4,4,80,206,'#d2e6dd');rect(6,6,76,202,'#166069')
      label('桜町',44,31,64,29,'#fff')
      label('二丁目',44,64,71,23,'#fff')
      rect(8,89,72,2,'#fff');label(k+1,44,125,62,51,'#fff')
      label('−'+(k+8),44,172,55,33,'#fff')
    })
  })
  // Linear ridges, fine branching cracks and lenticels of the prunus bark.
  item('bark',3872,2976,224,872,(w,h)=>{
    rect(0,0,w,h,'#cdc9bc')
    for(let i=0;i<615;i++){
      const base=rng()*w,start=h*rng()-200,len=80+rng()*450
      const n=Math.ceil(len/11)
      let u=base,rad=rng()*4.25
      ctx.beginPath();ctx.moveTo(base,start)
      for(let j=0;j<=n;j++){
        u+=rng()*2.4-1.2
        ctx.lineTo(u+Math.sin(j*.22+i*.79)*2.16,start+j*11)
      }
      ctx.lineWidth=rad+.3
      ctx.strokeStyle=rng()>.64?'#fdfbf172':'#423a3127'
      ctx.stroke()
    }
    for(let i=0;i<451;i++){
      const left=rng()*w,y=rng()*h,l=3+rng()**2*24
      rect(left,y,l,2+rng()*2,'#34262287')
      rect(left,y,l*.85,1.2,'#fffbe0ba')
    }
    for(let i=0;i<42;i++){
      const x=rng()*w,y=rng()*h
      for(let j=0;j<125;j++)dot(x+rng()*20,y+rng()*35,rng()*3,'#bec78633')
    }
  })
  item('market',240,3936,651,156,(w,h)=>{
    rect(0,0,w,h,'#08317c')
    rect(0,0,w,41,'#0d9a60');rect(0,37,w,85,'#fbfbeb')
    label('青空マート',276,81,439,74,'#104887')
    rect(532,43,105,73,'#ee5218')
    label('24 h',583,81,92,54,'#ffffff','Arial')
    rect(17,126,616,4,'#fff8e6')
    label('AOZORA   MART',326,142,393,17,'#ffffff','Arial')
  })
  item('deal',891,3936,720,156,(w,h)=>{
    rect(0,0,w,h,'#1a1518');rect(4,4,w-8,h-8,'#d0100b')
    rect(151,2,438,44,'#161228')
    label('毎日がお買い得！',370,25,412,39,'#fffbd5')
    for(const [dx,dy,col] of [[4,4,'#23180f'],[-2,-3,'#ff9211'],[0,0,'#ffdf34']])label('大黒商店',360+dx,99+dy,685,108,col)
    for(let i=0;i<4;i++){
      rect(25+45*i,22,36,7,'#fff')
      rect(w-43-45*i,22,26,7,'#fff')
    }
  })
  item('tea',1611,3936,429,156,(w,h)=>{
    rect(0,0,w,h,'#422714')
    for(let k=5;k<150;k+=4)rect(1,k,w,rng()*2.273,'#1b130b33')
    label('谷中茶屋',181,81,305,87,'#f1e7bf',brush)
    seal('茶',371,75,37,'#981f13','#efc675')
  })
  item('white',0,3744,240,240,(w,h)=>rect(0,0,w,h,'#fff'))
  // Surface grain shared by all panels. Several spatial scales, porous
  // inclusions and directional mineral stains catch light on broad walls.
  const grain=document.createElement('canvas')
  grain.width=grain.height=512
  const g=grain.getContext('2d')
  const pixels=g.createImageData(512,512)
  for(let i=0;i<pixels.data.length;i+=4){
    const value=rng()*255
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value
    pixels.data[i+3]=255
  }
  g.putImageData(pixels,0,0)
  function weather(x,y,w,h,amount){
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
    ctx.globalCompositeOperation='multiply'
    ctx.globalAlpha=amount*.79
    for(let j=0;j<h;j+=512)for(let i=0;i<w;i+=512)ctx.drawImage(grain,x+i,y+j)
    ctx.globalAlpha=amount*.41
    ctx.drawImage(grain,0,0,w*.13,h*.13,x,y,w,h)
    ctx.globalAlpha=amount*.53
    ctx.drawImage(grain,0,0,w*.032,h*.03,x,y,w,h)
    ctx.restore()
  }
  weather(0,0,4096,4096,.067)
  weather(2080,2976,1792,896,.168)
  weather(976,3232,512,512,.19)
  weather(0,3744,240,240,.231)
  for(let j=0;j<388;j++){
    const x=rng()*239,dy=rng()**2*148
    rect(x,3744,rng()*4,dy,'#542d1c0c')
    rect(x,3984-dy*.53,rng()*2,dy*.53,'#372b200f')
  }
  for(let i=0;i<441;i++)dot(rng()*238,3745+rng()*236,rng()*1.28,'#29251c33')
  // Black edges let the soft optical glows blend cleanly with additive light.
  item('flare',3864,3864,224,224,(w,h)=>{
    const g=ctx.createRadialGradient(112,112,.1,112,112,108)
    g.addColorStop(0,'#ffffff');g.addColorStop(.09,'#dddddd')
    g.addColorStop(.28,'#888888');g.addColorStop(.6,'#414141');g.addColorStop(1,'#000')
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  })
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return {tex,uv}
}
