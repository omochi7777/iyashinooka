// 「絵本の旅」と「星のアトリエ」の原画入り小物。動きのない飾りとして収録。
// 頂点は飾る時と一覧の撮影時だけ展開し、村の家具と同じ仕組みで階ごとにまとめる。
import * as T from '../../vendor/three/three.module.min.js';
import { CATALOG } from '../furniture.js';
import { village } from '../materials.js';
import { pieces, meshData, atlas } from './collection-data.js';
import { cabinet } from './cabinet.js';

const mountable = new Set(['ShellMoon','HoneyStar','HarvestMoon','Noon','Confetti',
  'P12','P13','P14','P15','P16','P17','P18','P19','P20']);
const wallOnly = new Set(['Starfield','Nightlights','VesperStars']);
const candles = new Set(['RedTaper','StarTaper','DottedTaper','AzureTaper','FloatingCandle']);
const roundBase = new Set(['P03','P04','P08','P10','P11','FloatingCandle','Eclipse']);
const shelfNames = {VolumesLeft:'古書の山・左',VolumesRight:'古書の山・右',Soot:'耳つきの白い精',P05:'藍の小さな灯り'};
const sign = n=>n<0?-1:1;

async function unpack(){
  const bytes=Uint8Array.from(atob(meshData),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint16Array(await new Response(stream).arrayBuffer());
}

function geometry(data,piece,part){
  const [start,n,count]=part, words=data.slice(start/2,start/2+6*n+count);
  for(let i=1;i<words.length;i++)words[i]+=words[i-1];
  const oct=new Uint8Array(words.buffer,10*n,2*n);
  const [w,d,h]=piece.size,[u,v,width]=piece.uv;
  const p=new Float32Array(3*n),norm=new Float32Array(3*n),uv=new Float32Array(2*n);
  for(let i=0;i<n;i++){
    p[3*i]=(words[i]/16383-.5)*w;
    p[3*i+1]=words[n+i]/16383*h;
    p[3*i+2]=(words[2*n+i]/16383-.5)*d;
    uv[2*i]=(u+words[3*n+i]*width/8191)/2048;
    uv[2*i+1]=(v+words[4*n+i]*width/8191)/2048;
    let x=oct[i]/127-1,y=oct[n+i]/127-1,z=1-Math.abs(x)-Math.abs(y);
    if(z<0)[x,y]=[(1-Math.abs(y))*sign(x),(1-Math.abs(x))*sign(y)];
    const length=Math.hypot(x,y,z);
    norm[3*i]=x/length;norm[3*i+1]=y/length;norm[3*i+2]=z/length;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('normal',new T.BufferAttribute(norm,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(new T.BufferAttribute(words.subarray(6*n),1));
  return g;
}

// 星やともしびが白い壁に埋もれないよう、色を選べる布と真鍮の縁を添える。
function nightSky(k,w,h,cloth){
  const gold='#e1ac62', oak='#87462a';
  k.box(0,.02,.012,w+.096,h+.12,.016,cloth,'cloth',{b:.006});
  for(const s of [-1,1]){
    const x=s*(w/2+.027);
    k.box(x,.036,.02,.003,h+.088,.002,gold,'metal',{b:.0005});
    const y=s<0?.019:h+.141;
    k.beam([-.5*w-.066,y,.019],[.5*w+.066,y,.019],.038,.038,oak,'wood',{round:true,seg:12});
    for(const side of [-1,1]){
      k.ball(side*(w/2+.066),y,.019,.018,gold,'metal',{seg:9,seg2:6});
      k.ball(side*x,s<0?.056:h+.104,.021,.008,gold,'metal',{seg:8,seg2:5});
    }
  }
}

function item(data,piece,wall){
  const {id,name,cat,size,parts}=piece,[w,d,h]=size;
  const key='art'+id, canHang=mountable.has(id);
  const stand=!wall && (canHang||roundBase.has(id));
  const r=stand?Math.min(.067,Math.max(.032,w*.31)):0;
  const sky=wallOnly.has(id);
  const base=sky ? .08 : stand ? (canHang ? .033 : .014) : 0;
  const lit=candles.has(id)||/^P(0\d|1[01])$/.test(id);
  const lantern=id==='WayfarerLamp';
  const light=lit||lantern||id==='Nightlights';
  const D={
    name:shelfNames[id]||name,cat,art:id,place:wall?'wall':'top',
    size:sky ? [w+.168,d+.032,h+.16] : [Math.max(w,2*r),Math.max(d,2*r)+(wall ? .005 : 0),h+base],
    colors:sky ? [['夜空',{Starfield:'#184552',VesperStars:'#56334e',Nightlights:'#244363'}[id]]]
      : (stand||canHang) ? [['台座','#6e3b26']] : [],
    build(k,c){
      if(sky)nightSky(k,w,h,c[0]);
      if(stand){
        k.cyl(0,0,0,r,r,.012,c[0],'wood',{b:.003,seg:24});
        k.cyl(0,.010,0,r*.95,r*.92,.004,'#d99b45','metal',{b:.0012,seg:24});
        if(canHang){
          const z=-d*.29;
          k.cyl(0,.013,z,.005,.003,h*.45,'#be7e31','metal',{seg:10});
          k.cyl(0,.013,z,.013,.009,.011,'#e1ae58','metal');
        }
      }
      for(const part of parts){
        const glow=part[3]&&light;
        const color=lit&&!part[3]&&id[0]==='P'
          ? (x,y)=>y>h*.881?new T.Color(2.6,2.2,1.34):0xffffff : 0xffffff;
        k.add(geometry(data,piece,part),0,base,wall ? d*.5+(sky ? .028 : .004) : 0,color,
          glow?'storyLight':'story',{j:0,keepUV:true});
      }
    }
  };
  if(wall)D.y=Math.min(1.3,1.41-D.size[2]/2);
  if(canHang)D.mount=wall?key:key+'Wall';
  if(light)D.light=[0,base+h*(lantern ? .49 : lit ? .951 : .54),wall ? .118 : .016,
    '#ffb95f',lantern ? .52 : lit ? .25 : .4,lantern?1.46:lit?1.06:1.5];
  D.flicker=lit;
  return D;
}

export async function installCollection(mats){
  const mesh=unpack();
  const map=new T.Texture();
  map.colorSpace=T.SRGBColorSpace;
  map.flipY=false;
  map.anisotropy=2;
  if(typeof Image!=='undefined'){
    const img=new Image();
    img.src=atlas;
    await img.decode();
    map.image=img;
    map.needsUpdate=true;
  }
  for(const [name,glow] of [['story',0],['storyLight',3.1]]){
    mats[name]=village(new T.MeshStandardMaterial({map,vertexColors:true,roughness:.79}),{
      glow,frag:'fuzz=.11; emis+=diffuseColor.rgb*.025;'
    });
  }
  const data=await mesh;
  for(const piece of pieces){
    const key='art'+piece.id;
    CATALOG[key]=item(data,piece,wallOnly.has(piece.id));
    if(mountable.has(piece.id))CATALOG[key+'Wall']={...item(data,piece,true),cat:null};
  }
  CATALOG.storycase=cabinet;
}
