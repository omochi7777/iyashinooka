// オリジナルの GLB はそのままに、歩行に使う頂点・骨の位置・ウェイト・色を梱包する。
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {deflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
const sharp=createRequire(import.meta.url)('sharp');
const root=fileURLToPath(new URL('../',import.meta.url));
const src=process.argv[2]||path.join(root,'../sozai');
const set={NightWolf:768,Longstep:256,Soot:256,Pip:256,Reed:640,Calico:384,Mist:384,Dew:256,Scout:384,A01:512,A03:512};
const result={}, chunks=[];
let bytes=0,total=0,input=0;
const out=new URL('../js/models/walker-data.js',import.meta.url);
for(const [id,side] of Object.entries(set)){
  const toys=id.startsWith('A');
  const dir=path.join(src,toys?'Hoshi_GLB/GLB/A':'Ehon_Game/05_Lite_GLB');
  const file=fs.readdirSync(dir,{recursive:true}).find(s=>path.basename(s).startsWith(id+'_')&&s.endsWith('.glb'));
  const buf=fs.readFileSync(path.join(dir,file)), end=20+buf.readUInt32LE(12);
  input+=buf.length;
  const g=JSON.parse(buf.toString('utf8',20,end)),raw=buf.subarray(end+8);
  assert(g.meshes.length===1 && g.nodes.filter(n=>n.mesh!=null).every(n=>!n.translation&&!n.rotation&&!n.scale&&!n.matrix));
  function attr(i){
    const a=g.accessors[i], b=g.bufferViews[a.bufferView], n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
    const T={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    assert(T&&n&&!a.sparse&&!a.normalized);
    const v=new T(raw.buffer,raw.byteOffset+(a.byteOffset||0)+(b.byteOffset||0), (b.byteLength-(a.byteOffset||0))/T.BYTES_PER_ELEMENT);
    const stride=b.byteStride/T.BYTES_PER_ELEMENT||n;
    return Array.from({length:a.count},(_,j)=>Array.from(v.subarray(j*stride,j*stride+n)));
  }
  // 全関節の軸をモデルの座標系に揃える。逆バインド変換から回転中心を復元する。
  const skin=g.skins?.[0], inv=skin&&attr(skin.inverseBindMatrices);
  const bones=toys?[['Root',-1,0,0,0],['L',0,-.12,.094,0],['R',0,.12,.094,0],['Tail',0,-.2,.13,0]]
    :skin.joints.map((i,k)=>{
      const m=inv[k], parent=skin.joints.findIndex(j=>g.nodes[j].children?.includes(i));
      const center=[0,1,2].map(a=>Number((-([0,1,2].reduce((v,b)=>v+m[a*4+b]*m[12+b],0))).toFixed(6)));
      return [g.nodes[i].name,parent,...center];
    });
  // 探索ロボットの足は元データの Root に固まっているので左右に分ける。
  if(id==='Scout')bones.push(['L',0,-.062,.108,.03],['R',0,.065,.108,-.03]);
  const data=[],idx=[];
  let image;
  for(const p of g.meshes[0].primitives){
    const a=p.attributes,mat=g.materials[p.material],img=g.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source;
    if(image!=null)assert(img===image);image=img;
    const base=data.length,V=attr(a.POSITION),N=attr(a.NORMAL),UV=attr(a.TEXCOORD_0);
    const J=toys?null:attr(a.JOINTS_0),W=toys?null:attr(a.WEIGHTS_0);
    const shine=/_Glow$|_Flame$/.test(mat.name);
    for(const [k,v] of V.entries()){
      const [x,y]=v;
      let j=0,l=0,t=0;
      if(toys){
        if(id==='A03'&&x<-.304)j=3;
        else if(y<(id==='A01' ? .064 : .087))j=x<0?1:2;
      }else{
        [j,l]=J[k];t=W[k][1];
        if(id==='Scout'&&j===0)j=bones.length-(x<0?2:1);
        assert(W[k][2]===0 && Math.abs(W[k][0]+t-1)<.001 && j<32 && l<32);
      }
      let [a,b,c]=N[k],len=Math.abs(a)+Math.abs(b)+Math.abs(c)||1;
      a/=len;b/=len;
      if(c<0)[a,b]=[(1-Math.abs(b))*Math.sign(a||1),(1-Math.abs(a))*Math.sign(b||1)];
      assert(UV[k].every(v=>v>=-.0001&&v<=1.0001));
      data.push([...v.map(v=>Math.round(v*12000)),...UV[k].map(v=>Math.round(v*8191)),
        Math.round(127*a)+127+256*(Math.round(127*b)+127),j+32*l+(shine?1024:0),Math.round(t*255)]);
    }
    for(const [i] of attr(p.indices))idx.push(base+i);
  }
  const n=data.length;
  assert(n<65536&&idx.every(i=>i<n));
  const block=Buffer.alloc(n*16+idx.length*2);
  for(let i=0;i<n;i++)for(let k=0;k<8;k++)block.writeUInt16LE(data[i][k]&65535,2*(n*k+i));
  idx.forEach((v,i)=>block.writeUInt16LE(v,16*n+2*i));
  for(let i=block.length-2;i>0;i-=2)block.writeUInt16LE((block.readUInt16LE(i)-block.readUInt16LE(i-2))&65535,i);
  const b=g.bufferViews[g.images[image].bufferView],o=b.byteOffset||0;
  const pic=await sharp(raw.subarray(o,o+b.byteLength)).resize(side,side).removeAlpha().webp({quality:90,effort:5,smartSubsample:true}).toBuffer();
  result[id]={bones,offset:bytes/2,n,count:idx.length,image:'data:image/webp;base64,'+pic.toString('base64')};
  chunks.push(block);bytes+=block.length;total+=idx.length/3;
}
fs.writeFileSync(out,'// preview/pack-walkers.mjs で生成。\nexport const actors='+JSON.stringify(result)+';\n'+
  'export const shapes="'+deflateSync(Buffer.concat(chunks),{level:9}).toString('base64')+'";\n');
console.log({models:chunks.length,triangles:total,input,embedded:fs.statSync(out).size});
