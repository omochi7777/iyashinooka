import * as T from '../../vendor/three/three.module.min.js';
import { Kit } from '../kit.js';
import { leafMaterial } from '../materials.js';
import { bead, ring, stem, leaf, TAU } from './form.js';

const walnut='#7b4126', honey='#ce8040', golden='#efaf4c', brass='#ad652c', dark='#34323b', steel='#8a9996';
const blue='#08787c', turquoise='#18b4ac', bark='#eed8aa', cream='#ffdf9f', round={round:true}, sides=[-1,1];
export const cutHeight=.52, top=.86;

function endGrain(k,x,y,z,r){
  k.cyl(x,y-.004,z,r,r,.006,cream,'wood',{seg:22,b:.001});
  for(const q of [.21,.46,.57,.84])ring(k,x+r*.06,y+.002,z,q*r,.012*r,'#d89454','wood',22);
}

export function bundle(k){
  for(const [x,y] of [[-.052,.05],[.052,.05],[0,.138]]){
    k.at(x,y,0,0,()=>{
      k.beam([0,0,-.18],[0,0,.18],.102,.102,walnut,'wood',{round:true,seg:14});
      for(const s of sides)k.beam([0,0,.178*s],[0,0,.182*s],.086,.086,cream,'wood',{round:true,seg:14});
    });
  }
  for(const s of sides)ring(k,0,.081,s*.088,.109,.009,turquoise,'cloth',24,[0,0,0]);
}

// 工具の原点はそれぞれ刃先、のこぎりの歯、木槌の打面。
export const tools={
  axe(k){
    k.beam([.17,.036,-.08],[.235,-.29,.64],.047,.041,honey,'wood',round);
    k.beam([.219,-.2,.44],[.235,-.29,.64],.051,.052,blue,'wood',round);
    for(let j=0;j<6;j++)bead(k,[.219+j*.003,-.2-j*.017,.44+j*.037],[.027,.026,.009],j%5?walnut:golden,'wood',[.42,0,0]);
    k.box(.174,-.059,0,.124,.122,.084,dark,'metal');
    for(const [x,w,h,d,c] of [[.105,.16,.067,.034,dark],[.019,.034,.072,.016,'#d6e3dd']]){
      const g=new T.BoxGeometry(w,h*2,d);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const a=p.getX(i)>0?1:-1;
        p.setY(i,p.getY(i)*(1-a*.12));p.setZ(i,p.getZ(i)*(1+a*.34));
      }
      g.computeVertexNormals(); k.add(g,x,0,0,c,'metal');
    }
    bead(k,[.166,0,.043],[.014,.014,.003],golden,'metal');
  },
  saw(k){
    k.box(0,.008,0,.54,.093,.006,steel,'metal');
    k.box(0,.098,0,.54,.011,.015,brass,'metal');
    for(let j=0;j<32;j++)k.box(-.26+.0165*j,0,0,.011,.013,.005,steel,'metal',{r:[0,0,.7],b:0});
    k.box(.269,0,0,.06,.124,.034,walnut);
    k.tube([[.28,.105,0],[.379,.11,0],[.403,.019,0],[.28,.024,0]],.019,honey,'wood');
    for(const y of [.031,.092])bead(k,[.26,y,.017],.008,golden,'metal');
  },
  mallet(k){
    k.beam([0,.079,-.004],[.368,.017,.11],.034,.027,honey,'wood',round);
    k.beam([.24,.039,.071],[.368,.017,.11],.037,.032,blue,'wood',round);
    k.box(0,0,0,.092,.141,.084,walnut,'wood',{b:.009});
    for(const y of [.012,.112])k.box(0,y,0,.095,.014,.087,brass,'metal');
    bead(k,[0,.143,0],[.016,.003,.014],cream,'wood');
  },
  board(k){
    for(let j=0;j<3;j++)k.box(0,0,(j-1)*.104,.67,.05,.102,[honey,'#d89450','#e3a963'][j],'wood',{b:.005});
    for(const s of sides)k.box(.147,.05,.112*s,.004,.001,.084,walnut);
  }
};

function bench(k,sign){
  for(const s of sides){
    for(const d of sides){
      k.box(s*.76,-.18,d*.268,.122,.976,.108,walnut);
      k.box(s*.76,.085,d*.268,.135,.066,.123,brass,'metal');
      k.box(s*.76,.176,d*.268,.14,.037,.13,honey);
    }
    k.box(s*.76,.162,0,.093,.118,.69,'#934720');
    k.box(s*.761,.7,-.303,.076,.94,.076,walnut);
    k.box(s*.76,1.58,-.304,.089,.074,.09,brass,'metal');
    k.box(s*.344,.548,0,.688,.215,.64,walnut);
    k.box(s*.344,.565,.328,.662,.178,.055,blue);
    k.box(s*.344,.62,.36,.153,.062,.016,brass,'metal');
    bead(k,[s*.344,.648,.388],[.04,.028,.029],golden,'metal');
  }
  k.box(0,.245,0,1.53,.055,.58,honey);
  for(let j=0;j<4;j++)k.box(-.04+.05*(j%2),.3+j*.054,.01,1.17-j*.045,.054,.355,[walnut,honey][j%2]);
  for(let j=0;j<4;j++)k.box(0,.762,.2*(j-1.5),1.866,.098,.199,['#b66b35','#c67f45','#c07b43','#ce8547'][j]);
  for(const s of sides)for(const z of [-.32,.32])bead(k,[s*.755,top,z],[.014,.003,.014],dark,'metal');
  k.box(0,1.245,-.29,1.57,.307,.085,walnut);
  sign(k,'森の木工所',0,1.397,-.243,0,1.04,.226,{fg:'#fff1bd',bg:'#145b57'});
  for(const s of sides){
    k.box(.636*s,1.349,-.24,.091,.091,.013,golden,'wood',{r:[0,0,.784]});
    bead(k,[.636*s,1.395,-.23],.02,blue,'wood');
  }
  k.box(-.03,top,-.295,.859,.01,.067,cream);
  for(let j=0;j<42;j++)k.box(-.44+j*.02,top+.01,-.272,.002,.001,j%5?.013:.031,walnut);
  // 道具差し、鉋、かすがいと万力
  k.box(.624,top,-.186,.264,.172,.174,blue);
  k.box(.624,1.01,-.186,.27,.034,.183,brass,'metal');
  for(let j=0;j<4;j++){
    const x=.526+.064*j,y=1.08+.04*(j%3);
    k.cyl(x,.997,-.19,.009,.012,y-.997,steel,'metal');
    k.cyl(x,y,-.19,.022,.028,.1,[walnut,honey,'#af3d21',walnut][j]);
    k.cyl(x,y,-.19,.021,.023,.02,golden,'metal');
  }
  k.at(-.647,top,-.065,-.28,()=>{
    k.box(0,0,0,.305,.062,.117,walnut);
    k.box(.026,.033,0,.038,.114,.088,dark,'metal',{r:[0,0,-.44]});
    bead(k,[-.097,.09,0],.046,honey,'wood');
    k.tube([[.089,.042,0],[.1,.139,0],[.048,.19,0]],.023,honey,'wood');
  });
  k.box(-.65,.66,.423,.272,.2,.093,blue);
  k.beam([-.65,.752,.46],[-.65,.752,.547],.067,.067,dark,'metal',round);
  k.beam([-.719,.558,.508],[-.582,.946,.508],.028,.028,brass,'metal',round);
  for(const s of sides)bead(k,[-.65+s*.069,.752+s*.194,.508],.03,honey,'wood');
}

function birch(mats,geo,material,i){
  const k=new Kit(182+i);
  k.cyl(0,-.23,0,.193,.148,cutHeight+.23,bark,'wood',{seg:18,b:.004});
  for(let j=0;j<7;j++)k.at(0,0,0,j*TAU/7,()=>{
    stem(k,[[0,.23,0,.098],[.148,.058,0,.078],[.367,-.099,.042,.019]],'#a07a51','wood',{tip:walnut});
  });
  endGrain(k,0,cutHeight,0,.137);
  const scars=(bottom,h,r)=>{
    for(let j=0;j<h*14;j++)k.at(0,bottom+j*.071,0,j*2.405,()=>{
      const w=k.r.range(.027,.109);
      bead(k,[0,0,r(j*.071)],[w*.5,k.r.range(.004,.014),.009],j%3?'#886048':'#553a2c','wood',[0,0,k.r.range(-.18,.18)],7);
    });
  };
  scars(.11,.39,h=>.173-.058*h);
  const stump=k.build(mats,'birchRoot');
  k.cyl(0,0,0,.148,.081,1.86,bark,'wood',{seg:18,b:.003});
  scars(.057,1.74,h=>.146-.036*h);
  const clusters=[[0,2.762+i*.151,0,.954,.922]];
  for(let j=0;j<6;j++){
    const a=j*2.405+.72*i, r=.749-j*.039, x=Math.cos(a)*r,z=Math.sin(a)*r,h=1.592+j*.159;
    stem(k,[[0,1.01+j*.14,0,.066],[x*.64,h-.27,z*.64,.046],[x,h,z,.023]],bark,'wood',{tip:'#8b6941'});
    clusters.push([x,h+.133,z,.76,.632]);
  }
  k.cyl(0,.46,0,.138,.134,.155,blue,'cloth',{seg:20,b:.004});
  for(const y of [.47,.589])k.cyl(0,y,0,.139,.139,.014,turquoise,'cloth',{seg:20,b:.003});
  for(const s of sides){
    k.tube([[0,.54,.136],[s*.102,.618,.151],[s*.146,.556,.162],[s*.108,.514,.15],[0,.533,.147]],.021,turquoise,'cloth');
    k.box(s*.069,.324,.153,.055,.235,.017,turquoise,'cloth',{r:[.081,0,s*.466]});
  }
  bead(k,[0,.537,.16],.039,golden,'metal');
  const crown=k.build(mats,'birchCrown');
  crown.position.y=cutHeight;
  const leaves=new T.InstancedMesh(geo,material,clusters.length),obj=new T.Object3D();
  for(const [j,[x,y,z,w,h]] of clusters.entries()){
    obj.position.set(x,y,z);obj.scale.set(w,h,w);obj.rotation.set(.14,j*2.4,.13);obj.updateMatrix();
    leaves.setMatrixAt(j,obj.matrix);
    leaves.setColorAt(j,new T.Color([['#b6ce51','#749844','#92b63f'],['#f5b233','#c66b28','#e68d25'],['#adc74e','#729743','#8fb659']][i][j%3]));
  }
  leaves.castShadow=leaves.receiveShadow=true;leaves.layers.enable(1);crown.add(leaves);
  stem(k,[[0,0,0,.018],[.017,.194,0,.014],[-.022,.393,0,.004]],walnut,'wood');
  for(let j=0;j<7;j++)leaf(k,[0,.095+j*.044,0],j*2.4,.173-.007*j,.089,.048,.062,'#49802c','#bed64c',{mat:'cloth'});
  const shoot=k.build(mats,'birchShoot');shoot.position.y=cutHeight;shoot.visible=false;
  stump.add(crown,shoot);
  return {base:stump,crown,shoot};
}

export function buildWoodlot(scene,world,mats,flora,sign){
  const Tn=world.terrain,k=new Kit(903),x=-27.92,z=-5.51,ry=.94,y=Tn.height(x,z);
  k.at(x,y,z,ry,()=>bench(k,sign));
  scene.add(k.build(mats,'workbench'));
  const station=new T.Group();station.position.set(x,y,z);station.rotation.y=ry;scene.add(station);
  world.wall(x,z,1.86,.846,ry);Tn.stampBox(x,z,1.86,.85,ry,.54,1,.47);
  const geo=flora.protos.ball.geo.clone(),material=leafMaterial(1);
  const trees=[[-26.7,-1.29],[-29.55,-1.04],[-32.66,-2.06]].map(([x,z],i)=>{
    const tree=birch(mats,geo,material,i);
    tree.base.position.set(x,Tn.height(x,z),z);tree.base.rotation.y=1.92;
    scene.add(tree.base);world.solid(x,z,.181);Tn.stamp(x,z,.49,.41,1,.43);
    return tree;
  });
  return {station,trees};
}
