// 散歩用の模型。共有の素材はそのままに、関節は個体ごとに独立させる。
import * as T from '../../vendor/three/three.module.min.js';
import {village} from '../materials.js';
import {actors,shapes} from './walker-data.js';
import {clamp,smooth} from '../rand.js';

const {PI,sin,cos,atan2,hypot}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a);

export async function loadWalkers(){
  const bytes=Uint8Array.from(atob(shapes),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  const data=new Uint16Array(await new Response(stream).arrayBuffer());
  const cache=new Map();
  const images={};
  if(typeof Image!=='undefined'){
    await Promise.all(Object.entries(actors).map(async([id,a])=>{
      const img=images[id]=new Image();
      img.src=a.image;
      await img.decode();
    }));
  }
  return id=>{
    if(!cache.has(id))cache.set(id,build(id,data,images[id]));
    return cache.get(id);
  };
}

function build(id,data,img){
  const {bones,offset,n,count}=actors[id], w=data.slice(offset,offset+8*n+count);
  for(let i=1;i<w.length;i++)w[i]+=w[i-1];
  const xyz=new Int16Array(w.buffer),p=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2);
  const index=new Uint8Array(n*4),weight=new Uint8Array(n*4),color=new Float32Array(n*3);
  color.fill(1);
  for(let i=0;i<n;i++){
    for(let a=0;a<3;a++)p[3*i+a]=xyz[a*n+i]/12000;
    for(let a=0;a<2;a++)uv[2*i+a]=w[(a+3)*n+i]/8191;
    const dir=w[5*n+i],tag=w[6*n+i],mix=w[7*n+i];
    let x=(dir&255)/127-1,y=(dir>>8)/127-1,z=1-Math.abs(x)-Math.abs(y);
    if(z<0)[x,y]=[(1-Math.abs(y))*Math.sign(x||1),(1-Math.abs(x))*Math.sign(y||1)];
    const l=hypot(x,y,z);
    normal.set([x/l,y/l,z/l],i*3);
    index[4*i]=tag&31;index[4*i+1]=(tag>>5)&31;
    weight[4*i]=255-mix;weight[4*i+1]=mix;
    if(tag&1024)color[3*i]=2;
  }
  const g=new T.BufferGeometry();
  for(const [name,array,num] of [['position',p,3],['normal',normal,3],['uv',uv,2],['color',color,3],['skinIndex',index,4],['skinWeight',weight,4]])
    g.setAttribute(name,new T.BufferAttribute(array,num,name==='skinWeight'));
  g.setIndex(new T.BufferAttribute(w.slice(8*n),1));
  const map=new T.Texture(img);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
  if(img)map.needsUpdate=true;
  const spirit=['Longstep','Soot','Pip','Mist','Dew'].includes(id);
  const mat=village(new T.MeshStandardMaterial({map,vertexColors:true,roughness:id==='Scout' ? .59 : .92}),{
    frag:`
    float shine=vColor.r-1.0;
    diffuseColor.r/=vColor.r;
    fuzz=${id==='NightWolf'?'0.10':'0.15'};
    emis+=diffuseColor.rgb*(shine*(1.75+uLamp*2.8)+${spirit?'0.065+0.31*uLamp':'0.018+0.085*uLamp'});
    vec3 toLight=uWalkerLamp.xyz-vWPos;
    emis+=uWalkerLamp.w*vec3(1.,.46,.11)*(diffuseColor.rgb+.024)*max(0.,dot(wn,normalize(toLight)))*exp(-dot(toLight,toLight)*2.7);
    `
  });
  const mesh=new T.SkinnedMesh(g,mat), joints={}, list=[];
  mesh.name=id;
  for(const [name,parent,x,y,z] of bones){
    const bone=new T.Bone();
    bone.name=name;
    bone.position.set(x,y,z);
    if(parent>=0)bone.position.sub(v(...bones[parent].slice(2)));
    bone.rest=bone.position.clone();
    (parent<0?mesh:list[parent]).add(bone);
    list.push(bone);joints[name]=bone;
  }
  mesh.bind(new T.Skeleton(list));
  mesh.castShadow=true;mesh.receiveShadow=true;
  g.computeBoundingSphere();mesh.boundingSphere=g.boundingSphere.clone();mesh.boundingSphere.radius+=.36;
  return {mesh,b:joints};
}

// 接地中は進んだ距離ぶん足を後ろに送り、地面を離れた足だけ弧を描いて前へ出す。
function stride(phase,length,height,walk){
  const u=phase-Math.floor(phase),support=.59,lift=Math.max(0,(u-support)/(1-support));
  return [length*(u-support*.5-smooth(0,1,lift))*walk,height*sin(PI*lift)**2*walk];
}

// 二つの骨で足先を目標点に運ぶ。関節の曲がる向きは前脚と後脚で逆。
function leg(a,b,paw,dx,dy,bend,axis=0){
  const X=cos(axis),Z=-sin(axis);
  const u=b.rest.x*X+b.rest.z*Z,w=paw.rest.x*X+paw.rest.z*Z;
  const lenA=hypot(u,b.rest.y),lenB=hypot(w,paw.rest.y),d=hypot(dx,dy);
  const cosA=clamp((lenA*lenA+d*d-lenB*lenB)/(2*lenA*d),-1,1);
  const angle=atan2(dy,dx)+bend*Math.acos(cosA);
  const joint=atan2(dy-lenA*sin(angle),dx-lenA*cos(angle));
  const first=angle-atan2(b.rest.y,u),second=joint-atan2(paw.rest.y,w);
  const normal=v(-Z,0,X);
  a.quaternion.setFromAxisAngle(normal,first);
  b.quaternion.setFromAxisAngle(normal,second-first);
  paw.quaternion.setFromAxisAngle(normal,-second);
  // 絵本の片脚を持ち上げた姿勢でも、短い方のすねをわずかに伸ばして着地。
  const stretch=Math.max(0,d-lenA-lenB);
  paw.position.copy(paw.rest).addScaledVector(v(X*w,paw.rest.y,Z*w),stretch/lenB);
}

function wolf(b,t,step,walk,look,hello){
  const s=step*tau, bob=.014*sin(t*2)+walk*(.015*sin(2*s)-.035);
  b.Pelvis.position.y=b.Pelvis.rest.y+bob;
  b.Neck.rotation.z=-.025*sin(t*1.65)-.036*walk*sin(2*s-.75)+hello*.145;
  b.Head.rotation.y=look*.59-.28+.032*sin(t*1.4);
  b.Head.rotation.x=.042*sin(t*1.2)+hello*.18;
  b['Ear.L'].rotation.z=.06*sin(3*t)+hello*.22;
  b['Ear.R'].rotation.z=.04*sin(t*2.3)-.21*Math.max(0,sin(t*1.8))**14;
  b.LampHook.rotation.z=-b.Neck.rotation.z;
  b.Lantern.rotation.z=(.036+.135*walk)*sin(s-.68)+.044*sin(3*t);
  b.Lantern.rotation.x=-b.Head.rotation.x+.079*cos(s)*walk;
  for(let i=1;i<=3;i++){
    const q=b['Tail.0'+i];
    q.rotation.y=(.1+.23*hello)*sin(t*(hello?6:2.4)-.52*i);
    q.rotation.z=.058*cos(t*2.35-.7*i)+.11*hello;
  }
  for(const [id,delay,rest,foot] of [
    ['Fore.Near',0,-.055,.056],['Fore.Air',.5,-.032,.105],
    ['Hind.Near',.72,.059,.085],['Hind.Far',.22,.068,.07]
  ]){
    const [x,y]=stride(step+delay,1.01,.122,walk);
    const fore=id.startsWith('Fore'), a=b['Upper.'+id], lower=b['Lower.'+id],paw=b['Paw.'+id];
    const y0=a.rest.y+(fore?b.Ribcage.rest.y:0)+b.Pelvis.position.y;
    leg(a,lower,paw,rest+x,foot+y-y0,fore?1:-1);
    if(id==='Fore.Air')paw.rotation.z-=2.18;
  }
}

function traveler(b,t,step,walk,look,hello){
  const s=step*tau, y=walk*(.018*cos(2*s+2.6)-.026);
  b.Pelvis.position.y=b.Pelvis.rest.y+y;
  for(const [side,phase] of [['L',0],['R',.5]]){
    const [x,lift]=stride(step+phase,.79,.091,walk);
    leg(b['Thigh.'+side],b['Shin.'+side],b['Boot.'+side],x,-.582-y+lift,-1,.916);
    const arm=b['Sleeve.'+side],angle=sin(s+phase*tau)*walk*.30;
    arm.rotation.set(-angle*.8,0,-angle*.6);
    if(side==='L'){arm.rotation.x-=hello*.92;b['Cuff.L'].rotation.z=-hello*(.8+.24*sin(t*11));}
  }
  b.Hem.rotation.x=.072*sin(s)*walk;
  b.Head.rotation.y=look*.78+.1*sin(t*.91);
  b.Head.rotation.z=hello*.15+.022*sin(t*2.35);
  b.Bob.rotation.x=walk*.04*cos(s);
  b.Scarf.rotation.z=.045*cos(2*t);
}

function cat(b,t,step,walk,look,hello){
  for(let i=1;i<=4;i++){
    const l=b['Leg.'+i], [x,y]=stride(step+[0,.5,.73,.23][i-1],.392,.06,walk);
    l.rotation.z=atan2(x,.19-y);
    l.scale.y=hypot(x,.19-y)/.19;
  }
  b.Head.rotation.y=.63*look-.23;
  b.Head.rotation.z=-hello*.25+.056*sin(2*t);
  b['Ear.R'].rotation.x=.19*Math.max(0,cos(2.5*t))**14;
  for(let i=1;i<=3;i++){
    b['Tail.0'+i].rotation.set(0,.24*sin(3*t-.82*i),.25+.135*sin(2*t-.4*i)+.09*hello);
  }
}

export function stroll(id,actor,t,step,walk,look,hello){
  const {mesh,b}=actor;
  if(id==='NightWolf')wolf(b,t,step,walk,look,hello);
  else if(id==='Reed')traveler(b,t,step,walk,look,hello);
  else if(id==='Calico')cat(b,t,step,walk,look,hello);
  else if(id==='Scout'){
    for(const [side,offset] of [['L',0],['R',.5]]){
      const [x,y]=stride(step+offset,.252,.036,walk);
      b[side].quaternion.setFromAxisAngle(v(.9,0,-.436),atan2(x,.11-y));
      b[side].scale.y=hypot(x,.11-y)/.11;
    }
    b.Dome.rotation.y=look+.25*cos(t*1.8);
    b.Aerial.rotation.z=.1*sin(t*3)+.12*walk*sin(step*tau);
    b.Chassis.rotation.z=.032*cos(t*2.6)+walk*.025*sin(step*tau);
    b['Grip.L'].rotation.z=hello*(1.06+.36*sin(t*12))+.2*cos(t*2);
    b['Grip.R'].rotation.z=.19*sin(t*2);
  }else if(b.Float){
    const flow=sin(t*2.3);
    b.Float.rotation.set(.04*flow,look*.57,.055*cos(t*2.1)+hello*.135);
    b.Hood.rotation.y=.11*sin(t*1.28)+look*.21;
    b.Fringe.rotation.z=.105*sin(t*3.2);
    if(b['Stilt.L']){
      b['Stilt.L'].rotation.z=.08*flow;
      b['Stilt.R'].rotation.z=-.085*flow;
    }
  }else{
    const s=step*tau,rock=.036*walk*sin(s);
    mesh.position.y=.015+walk*.085*sin(s)**2+hello*.06;
    b.Root.rotation.set(.026*sin(t*2)+hello*.18,look*.76,rock+.012*sin(t*1.6));
    b.L.rotation.x=walk*.75*cos(s);b.R.rotation.x=-b.L.rotation.x;
    b.Tail.rotation.x=.14*sin(t*2.3);
  }
}
