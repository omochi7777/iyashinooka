// 風や時刻で野花の位置が変わらないよう、起動時に一度だけ日照を調べる。
// 赤は日中の直射日光が届く割合、緑は頭上の空が開けている割合。
import * as T from '../../vendor/three/three.module.min.js';
import { MAP_SIZE, lightDir } from '../env.js';

export function bakeSunlight(renderer,scene) {
  const ground=scene.getObjectByName('terrain');
  const sun=new T.OrthographicCamera(-72,72,72,-72,1,215);
  const depth=new T.WebGLRenderTarget(1024,1024,{ depthTexture:new T.DepthTexture(1024,1024) });
  const light=new T.WebGLRenderTarget(512,512,{ depthBuffer:false });
  const solid=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  const projection=new T.Matrix4();
  const weight=new T.Vector2();
  const exposure=new T.ShaderMaterial({
    uniforms:{ sunDepth:{value:depth.depthTexture}, projection:{value:projection}, weight:{value:weight} },
    side:T.DoubleSide, depthTest:false, depthWrite:false, blending:T.AdditiveBlending, transparent:true,
    vertexShader:`
      uniform mat4 projection;
      varying vec3 shadowCoord;
      void main(){
        gl_Position=vec4(position.xz * ${(2/MAP_SIZE).toFixed(6)}, 0.,1.);
        shadowCoord=(projection*vec4(position+vec3(0.,.16,0.),1.)).xyz*.5+.5;
      }`,
    fragmentShader:`
      uniform vec2 weight;
      uniform sampler2D sunDepth;
      varying vec3 shadowCoord;
      void main(){
        float lit=0.;
        for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
          float d=texture2D(sunDepth,shadowCoord.xy+vec2(i,j)/1024.).r;
          lit+=step(shadowCoord.z-.00045,d);
        }
        gl_FragColor=vec4(weight*lit/9.,0.,1.);
      }`,
  });
  const map=new T.Mesh(ground.geometry,exposure);
  map.frustumCulled=false;
  const previous=renderer.getRenderTarget(), auto=renderer.autoClear, override=scene.overrideMaterial;
  const hidden=[];
  try {
    // 雲や空を除き、地形や樹冠、家など影を落とす形だけを投影する。
    scene.traverse(o=>{
      if(o.visible && (o.isMesh||o.isPoints||o.isSprite) && !o.castShadow) {
        o.visible=false;
        hidden.push(o);
      }
    });
    scene.overrideMaterial=solid;
    renderer.autoClear=false;
    renderer.setRenderTarget(light);
    renderer.clear();
    const hours=[8.5,10.25,12,13.75,15.5];
    for(const h of [...hours,null]) {
      if(h===null) sun.position.set(0,1,.0001);
      else lightDir(h,sun.position);
      sun.position.multiplyScalar(106);
      sun.lookAt(0,0,0);
      renderer.setRenderTarget(depth);
      renderer.clearDepth();
      renderer.render(scene,sun);
      projection.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
      weight.set(h===null?0:1/hours.length,h===null?1:0);
      renderer.setRenderTarget(light);
      renderer.render(map,sun);
    }
    return light.texture;
  } finally {
    renderer.setRenderTarget(previous);
    renderer.autoClear=auto;
    scene.overrideMaterial=override;
    for(const o of hidden) o.visible=true;
    depth.dispose(); exposure.dispose(); solid.dispose();
  }
}

