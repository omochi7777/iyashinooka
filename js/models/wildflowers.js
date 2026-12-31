// 草花も村と同じ地形マップ・風・照明を使う。花は手前に集めて描画数を抑える。
import { rng } from '../rand.js';
import { tuft } from './meadow.js';

const plant = /* glsl */`
  uniform sampler2D uSunlight;
  attribute vec3 aTint;
  centroid varying vec3 vCol; centroid varying vec3 vW;
  void main() {
    // タイルの中心を視線方向へ寄せたまま、種類ごとに描画距離を変える。
    float tile = uTile * RANGE;
    vec2 center = mix(uFeet.xz, uCenter, RANGE);
    vec2 p = aSeed.xy * tile;
    p += tile * floor((center-p)/tile+.5);
    vec2 d = abs(p-center) / (.5*tile);
    float fade = 1.-smoothstep(.71,.986,max(d.x,d.y));
    vec2 uv = mapUV(p);
    uv += (.5-uv)/vec2(textureSize(uMapA,0));
    vec4 A=texture2D(uMapA,uv), B=texture2D(uMapB,uv);
    float den=B.r;
    #if KIND == 1
      den *= .91-.72*A.b;
    #elif KIND == 2
      den *= .58+.42*A.b;
    #elif KIND == 3
      // 日の当たる草地でも花のない間を残す。各種が同じ群落の縁を少しずつずらして共有する。
      vec2 light=texture2D(uSunlight,mapUV(p)).rg;
      float sun=smoothstep(.57,.92,light.r)*smoothstep(.29,.83,light.g);
      float patchiness=texture2D(uNoise,p*.115+.102).r*.87+texture2D(uNoise,p*.173+OFFSET).r*.13;
      float cluster=smoothstep(.483,.563,patchiness);
      den=(.42*B.r+.88*B.b)*(1.-.91*A.b)*sun*cluster;
    #endif
    if (fade < .015 || aSeed.z*.86+.056>den || A.r<.08) {
      vCol=vec3(0.);vW=vec3(0.);
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec3 q=position, col=aTint;
    float seed=aSeed.w, k=.74+.54*fract(seed*24.711);
    float a = seed * 39.216;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    q.xz=rot*q.xz;
    vec3 N=normal; N.xz=rot*N.xz;
    float w = smoothstep(0.,.35,q.y);
    #if KIND == 0
      float noise = smoothstep(.26,.77,texture2D(uNoise,p*.115).r);
      float tall = mix(.86+noise*.79,2.13+seed*.61,A.b);
      q.y *= tall*mix(.59,1.,B.r);
      q.xz *= 1.42;
      #if RANGE_NEAR
        q.y*=.74;
        q.xz*=1.02;
      #endif
      w = smoothstep(0.,.21,q.y);
      col *= mix(vec3(.79,.87,.92),vec3(.97,.92,.76),noise);
      col = mix(col,mix(vec3(.139,.067,.022),vec3(.61,.38,.076),w),A.b);
    #elif KIND == 3
      q.xz *= 1.09;
    #endif
    q*=fade*k;
    vec3 base=vec3(p.x,A.r-.005,p.y);
    float push = (1.-smoothstep(.07,.65,distance(p,uFeet.xz)))*(1.-smoothstep(.19,.89,abs(base.y-uFeet.y)));
    vec2 wind=windAt(p)*max(.0,q.y)*(.21+.42*w);
    vec2 away = p-uFeet.xz;
    wind+=away/max(.1,length(away)) * push * w * .176;
    q.xz+=wind; q.y-=push*w*.072+dot(wind,wind)*.48;
    vec3 wp=base+q;
    vec3 normalUp=vec3(wind.x,1.,wind.y);
    if(N.y<0.) N=-N;
    N=normalize(mix(normalUp,N,NORMAL_WEIGHT));
    col*=B.g*(.88+.19*seed);
    vCol=foliageLight(wp,N,col,.39*w,.69+.31*w);
    vW=wp;
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }
`;

export function wildflowers(meadow,{count,flowers},sunlight) {
  meadow.u.uSunlight={value:sunlight};
  const r=rng(918);
  function patch(name,seed,amount,range,kind,weight,simple=true) {
    const shape = tuft(name,seed,simple);
    const shader=`
      #define RANGE ${range.toFixed(3)}
      #define RANGE_NEAR ${range<.35?1:0}
      #define KIND ${kind}
      #define OFFSET ${(seed*.257).toFixed(3)}
      #define NORMAL_WEIGHT ${weight.toFixed(2)}
      ${plant}`;
    const mesh=meadow.instances(shape,Math.round(amount),r,shader);
    mesh.name='野草・'+name;
    mesh.geometry.setAttribute('aTint',shape.attributes.color);
    mesh.material.fragmentShader=mesh.material.fragmentShader.replaceAll('varying vec3 v','centroid varying vec3 v');
    return mesh;
  }
  return [
    patch('grass',15,count*.50,1,0,.31),
    patch('grass',23,count*.36,1,0,.34),
    patch('clover',14,flowers*.41,.61,1,.51),
    patch('oat',89,flowers*.157,.78,2,.36),
    patch('daisy',14,flowers*.234,.57,3,.65),
    patch('gold',28,flowers*.134,.57,3,.62),
    patch('blush',42,flowers*.111,.57,3,.68),
    patch('lavender',33,flowers*.081,.54,3,.52),
    patch('grass',14,count*.029,.193,0,.53,false),
    patch('clover',39,flowers*.10,.236,1,.64),
    patch('daisy',49,flowers*.012,.194,3,.67,false),
  ];
}
