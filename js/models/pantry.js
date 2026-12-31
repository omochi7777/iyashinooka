// 台所の小物と鉢植え。染めた麻袋の折り返しや素焼きの鉢をやわらかな曲面で作る。
import { rng } from '../rand.js';
import { TAU, bead, leaf, ring, shade, spun, stem, tint } from './form.js';
import { carrotRoot } from './produce.js';

export function sack(k, [bag,root]=['#c2a26c','#ea7a2c']) {
  const r=rng(704), stripe=tint(bag,'#883a26',.84), hem=tint(bag,'#fff3db',.40);
  const fold = (p,a) => {
    const q=p.y/.26;
    const f=1+.045*Math.sin(a*3+q+.5)+(.017+.021*q)*Math.sin(7*a-1.3*q)+.017*Math.cos(13*a+q);
    p.x*=f; p.z*=f*.94;
    p.y+=q*(.011*Math.sin(a*2+.75)+.006*Math.sin(a*5));
  };
  spun(k,[[0,0],[.113,0],[.14,.012],[.153,.045],[.154,.087],[.15,.111],[.146,.119],[.151,.134],
    [.149,.165],[.135,.224],[.132,.254],[.130,.268,hem],[.112,.266,hem],[.113,.219,shade(bag,.5)],
    [0,.229,shade(bag,.32)]],'linen',bag,48,fold);
  // 口の折り返しには細い赤の二本線
  spun(k,[[.141,.217],[.146,.219],[.148,.226],[.147,.231,stripe],[.147,.235,stripe],
    [.146,.239],[.144,.241,stripe],[.144,.244,stripe],[.142,.247],[.14,.264],
    [.135,.271],[.125,.274],[.114,.270],[.111,.26],[.109,.244,bag]],'linen',hem,48,fold);
  // 六本と中心の一本は肩の高さや葉の広がりを少しずつ変える。
  for(let i=0;i<7;i++){
    const a=i*TAU/6, d=i===6?0:.077;
    const y=i===6?.359:r.range(.299,.342), scale=r.range(.875,1.01);
    k.at(d*Math.cos(a),y,d*Math.sin(a),-a,()=>{
      carrotRoot(k,true,shade(root,r.range(.85,1.08)));
      for(let j=0;j<5;j++) {
        const b=1.98*j-.82;
        const end=[.047*Math.cos(b)+.018,r.range(.053,.098),.042*Math.sin(b)];
        stem(k,[[.003,.004,0,.003],[end[0]*.24,end[1]*.52,end[2]*.28,.0022],[...end,.00075]],
          '#53813b','petal',{sides:4,n:4,tip:'#aac658'});
        for(const s of [-1,0,1]) {
          leaf(k,end.map(x=>x*(s?.70:.88)),b+.93*s,.021,.022,.006,.009,
            '#487237','#94aa40',{n:7,cup:.31,twist:s*.26,
              shape:t=>Math.sin(Math.PI*t)**.62*(.69-.30*Math.cos(t*Math.PI*6))});
        }
      }
    },scale);
  }
}

// まるい葉、細く立つ葉、芽吹き始めの小花を並べる。
export function herbs(k, [clay]=['#c8764a']) {
  const r=rng(718);
  for(let i=0;i<3;i++) k.at(.138*(i-1),0,0,i*.78,()=>{
    const base=shade(clay,[1.04,.78,.95][i]), lip=tint(base,'#fff0cf',.18);
    spun(k,[[0,0],[.037,0],[.040,.005],[.052,.066],[.058,.067],[.059,.071],
      [.059,.084],[.057,.088,lip],[.051,.088,lip],[.05,.075,base],[.049,.074,'#553019'],[0,.076,'#432215']],
      'earthen',base,24);
    for(const y of [.012,.071,.08])
      ring(k,0,y,0,y<.02?.041:.059,.00135,y===.071?lip:shade(base,.82),'earthen',24);
    for(let j=0;j<16;j++){
      const a=j*2.4,d=.045*r();
      bead(k,[d*Math.cos(a),.076,d*Math.sin(a)],r.range(.002,.0055),r.pick(['#3b271a','#76442b','#b3815b']),'earthen',null,5);
    }
    for(let j=0;j<7;j++) {
      const a=j*2.4, d=j===0?.006:r.range(.020,.039);
      const h=(i===1?.14:i===0?.114:.096)-d*.86, x=Math.cos(a)*d,z=Math.sin(a)*d;
      const point=t=>[x*(.26+.74*t),.072+h*t,z*(.26+.74*t)];
      stem(k,[[...point(0),.0027],[...point(.53),.00186],[...point(1),.001]],'#5a7736','petal',{sides:4,n:4});
      for(let u=0;u<(i===1?10:6);u++){
        const t=i===1?.22+.082*u:.30+.125*u, side=u%2?-1:1;
        const size=(1.29-.52*t)*r.range(.023,.034), angle=a+side*1.1+t*.72;
        leaf(k,point(t),angle,i===1?size*.47:size,i===1?.032:.005+t*.012,i===1?.001:.008,
          size*[.45,.095,.32][i],['#2e602d','#28523c','#477527'][i],['#85a63c','#7b9b71','#aece57'][i],
          {n:5,cup:.32,twist:side*.27,round:true});
      }
      if(i===2 && j%2===0) {
        const [x,y,z]=point(1);
        for(let l=0;l<5;l++){
          const a=l*TAU/5;
          bead(k,[x+.006*Math.cos(a),y+.002,z+.006*Math.sin(a)],[.005,.002,.004],'#fff2d1','petal',[0,-a,0],6);
        }
        bead(k,[x,y+.004,z],.004,'#ecb23e','petal',null,7);
      }
    }
  });
}

