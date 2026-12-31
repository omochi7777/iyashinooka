// オフラインで一度だけ実行する小物の変換。元の GLB は読み取り専用。
// 入力は Y-up、バインド姿勢、各模型で共通のベースカラー画像が1枚の2作品集に限定。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const sharp=createRequire(import.meta.url)('sharp');
const root=fileURLToPath(new URL('../',import.meta.url));
const folder=process.argv[2] || path.join(root,'../sozai');
const rows=[],images=[],segments=[];
let input=0, before=0, after=0, offset=0;

function read(file){
  const buf=fs.readFileSync(file);
  input+=buf.length;
  assert.equal(buf.toString('ascii',0,4),'glTF');
  const end=20+buf.readUInt32LE(12),g=JSON.parse(buf.toString('utf8',20,end)),raw=buf.subarray(end+8);
  assert.equal(g.meshes.length,1);
  for(const node of g.nodes.filter(n=>n.mesh!=null))assert(!node.translation&&!node.scale&&!node.rotation&&!node.matrix);
  function attr(i){
    const a=g.accessors[i],b=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3}[a.type];
    const T={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    assert(n&&T&&!a.sparse);
    const v=new T(raw.buffer,raw.byteOffset+(a.byteOffset||0)+(b.byteOffset||0),b.byteLength/T.BYTES_PER_ELEMENT-((a.byteOffset||0)/T.BYTES_PER_ELEMENT));
    const stride=b.byteStride/T.BYTES_PER_ELEMENT||n;
    return Array.from({length:a.count},(_,i)=>Array.from(v.subarray(i*stride,i*stride+n)));
  }
  const parts=[],faces=g.meshes[0].primitives;
  const total=faces.reduce((count,p)=>count+g.accessors[p.indices].count/3,0);
  before+=total;
  const ratio=Math.max(.28,Math.min(1,2500/total));
  let image;
  for(const p of faces){
    const a=p.attributes,m=g.materials[p.material],src=g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source;
    if(image!==undefined)assert.equal(image,src);
    image=src;
    assert.equal(p.mode??4,4);
    const V=attr(a.POSITION),N=attr(a.NORMAL),UV=attr(a.TEXCOORD_0);
    const vertices=V.map((v,i)=>[...v,...N[i],...UV[i]]);
    let indices=Uint32Array.from(attr(p.indices).flat());
    if(process.env.MESHOPTIMIZER&&ratio<1&&indices.length>720){
      const header=Uint32Array.of(V.length,indices.length,Math.floor(indices.length*ratio/3)*3);
      const data=Buffer.concat([header,Float32Array.from(vertices.flat()),indices].map(a=>Buffer.from(a.buffer)));
      const out=execFileSync('python3',[path.join(root,'preview/compact-props.py')],{input:data});
      indices=new Uint32Array(out.buffer.slice(out.byteOffset,out.byteOffset+out.length));
    }
    const ids=new Map(),verts=[],idx=[];
    for(const id of indices){
      if(!ids.has(id)){ids.set(id,verts.length);verts.push(vertices[id]);}
      idx.push(ids.get(id));
    }
    after+=idx.length/3;
    parts.push({verts,idx,glow:!!m.emissiveTexture});
  }
  const b=g.bufferViews[g.images[image].bufferView];
  return {parts,image:raw.subarray(b.byteOffset,b.byteOffset+b.byteLength)};
}

// 各成分を別々に並べ、前の頂点との差を格納する。法線は八面体に投影。
function pack({verts,idx,glow},min,span){
  const n=verts.length;
  assert(n<65536);
  const data=Buffer.alloc(12*n+idx.length*2);
  for(let i=0;i<n;i++){
    const v=verts[i];
    for(let j=0;j<5;j++){
      const u=j<3?(v[j]-min[j])/(span[j]||1):v[j+3];
      assert(u>=-.0005 && u<=1.0005,'range '+u);
      data.writeUInt16LE(Math.round(Math.max(0,Math.min(u,1))*(j<3?16383:8191)),(j*n+i)*2);
    }
    let [x,y,z]=v.slice(3,6),l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=l;y/=l;
    if(z<0)[x,y]=[(1-Math.abs(y))*Math.sign(x||1),(1-Math.abs(x))*Math.sign(y||1)];
    data[10*n+i]=Math.round(127*x)+127;
    data[11*n+i]=Math.round(127*y)+127;
  }
  idx.forEach((k,i)=>data.writeUInt16LE(k,12*n+i*2));
  for(let i=data.length-2;i>=2;i-=2)data.writeUInt16LE((data.readUInt16LE(i)-data.readUInt16LE(i-2))&65535,i);
  segments.push(data);
  const from=offset; offset+=data.length;
  return [from,n,idx.length,glow?1:0];
}

const dirs=['Ehon_Game/05_Lite_GLB','Hoshi_GLB/GLB'].map(s=>path.join(folder,s));
const files=dirs.map(d=>fs.readdirSync(d,{recursive:true}).filter(f=>f.includes('/')&&f.endsWith('.glb')));
const names=new Map();
for(const [i,d] of dirs.entries()){
  const parent=path.dirname(d);
  const csv=fs.readFileSync(path.join(parent,fs.readdirSync(parent).find(f=>f.endsWith('.csv'))),'utf8');
  for(const line of csv.split(/\r?\n/).slice(1)) {
    const c=line.split(',');
    if(c.length>5)names.set(c[i?0:4],c[i?1:3]);
  }
}
// 高さは村のメートル単位。幅のあるものは横幅を上限に縮める。
const sets=[
 ['ehon',{
    Armillary:.323, WayfarerLamp:.267, VolumesLeft:.146, VolumesRight:.143,
    Lighthouse:.306, Beacon:.27, FiveLights:.32, AzureTaper:.251, StarTaper:.23,
    DottedTaper:.286, RedTaper:.314, FloatingCandle:.17, TurquoiseSpire:.325, ProcessionalCross:.275,
    ShellMoon:.248, HoneyStar:.205, HarvestMoon:.257, Noon:.269, Eclipse:.148,
    Starfield:1.08,VesperStars:.92,Nightlights:.76
 }],
 ['hoshi',Object.fromEntries([.282,.31,.278,.32,.215,.304,.196,.188,.174,.171,.203,
    .296,.23,.224,.161,.24,.173,.258,.195,.212].map((h,i)=>['P'+String(i+1).padStart(2,'0'),h]))],
 ['dolls',{CrownedOwl:.312,Soot:.181,PocketClock:.19,Calico:.132,Scout:.205,Seacat:.207,Confetti:.106,
    A01:.316,A03:.275,A05:.262,A06:.294,A07:.259,B07:.313,C14:.194}],
];
const large=['CrownedOwl','B07'];
const cells=Array.from({length:64},(_,i)=>i).filter(i=>i>=16||i%8>=4);
for(const [cat,set] of sets)for(const [id,height] of Object.entries(set)){
  const i=/^[A-Z]\d\d$/.test(id)?1:0;
  const file=files[i].find(s=>path.basename(s).startsWith(id+'_'));
  assert(file&&names.has(id),id);
  const {parts,image}=read(path.join(dirs[i],file));
  const verts=parts.flatMap(q=>q.verts);
  const min=[0,1,2].map(j=>Math.min(...verts.map(v=>v[j])));
  const span=min.map((m,j)=>Math.max(...verts.map(v=>v[j]))-m);
  const depth=/^(Starfield|Nightlights|VesperStars)$/.test(id)?.045:0;
  const scale=Math.min(height/span[1],(depth?.83:.358)/span[0]);
  const size=[span[0]*scale,depth||span[2]*scale,span[1]*scale].map(s=>+s.toFixed(5));
  const cell=large.includes(id)?large.indexOf(id)*2:cells.shift();
  const x=cell%8*256,y=(cell>>3)*256,w=large.includes(id)?512:256,pad=5;
  assert(Number.isFinite(x));
  const side=w-pad*2;
  images.push({left:x,top:y,input:await sharp(image).resize(side,side,{fit:'fill'}).removeAlpha()
    .extend({top:pad,bottom:pad,left:pad,right:pad,extendWith:'copy'}).png().toBuffer()});
  rows.push({id,name:names.get(id),cat,size,uv:[x+pad,y+pad,side],parts:parts.map(p=>pack(p,min,span))});
}
const atlas=await sharp({create:{width:2048,height:2048,channels:3,background:'#ba956b'}})
 .composite(images).removeAlpha().webp({quality:88,effort:5,smartSubsample:true}).toBuffer();
const geometry=deflateSync(Buffer.concat(segments),{level:9});
console.log({items:rows.length,input,before,after,atlas:atlas.length,geometry:geometry.length,unpacked:offset});
const header='// preview/pack-props.mjs で生成した村用の模型。元のGLBは不要。\n';
fs.writeFileSync(path.join(root,'js/models/collection-data.js'),header+
 'export const pieces='+JSON.stringify(rows,null,0)+';\nexport const atlas="data:image/webp;base64,'+atlas.toString('base64')+
 '";\nexport const meshData="'+geometry.toString('base64')+'";\n');
