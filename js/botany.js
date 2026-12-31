// 栞と光のインク。花ときのこの絵は、かご・種袋・栞で共用する。
export const flowers = {
  daisy: {name:'ヒナギク', petal:'#fff9df', base:'#ffdc96', heart:'#ea9822', count:13, hours:1.5},
  poppy: {name:'ヒナゲシ', petal:'#fa6245', base:'#ae2535', heart:'#4c2930', count:5, hours:2},
  forget: {name:'忘れな草', petal:'#72bafa', base:'#4654b2', heart:'#ffc444', count:5, hours:2.5}
};
export const caps = {
  redcap: {name:'ベニボシ茸', color:'#d6462d', where:'池の南・赤い傘', inks:['sunset','berry']},
  honeycap: {name:'ミツイロ茸', color:'#ed9026', where:'池の南や風車の丘・橙の傘', inks:['amber','moss']},
  glowcap: {name:'ツキアカリ茸', color:'#6784e3', where:'畑のそば・青く光る傘', inks:['lagoon','night']}
};
export const inks = {
  plain:  ['森の緑','#215953','小さな森をひと枝、紙の上に。'],
  sunset: ['夕焼け','#c74431','赤い傘の白い星が、茜色の空にほどけた。'],
  berry:  ['木いちご','#9a3261','月の輪のまわりに、木いちご色の雫ができた。'],
  amber:  ['はちみつ','#c17a13','とろりとした金色。小さな太陽が透けて見える。'],
  moss:   ['若葉','#658537','瓶の底から若葉の色が、ゆっくりのぼってくる。'],
  lagoon: ['浅瀬','#087f99','水面に光が跳ねるように、青緑の粒が弾けた。'],
  night:  ['星の夜','#4a4599','ひと粒ずつ光が灯って、すみれ色の夜が来た。']
};
export const materials={...flowers,...caps};
export const flowerIds=Object.keys(flowers), capIds=Object.keys(caps), inkIds=Object.keys(inks);
export const combinations=flowerIds.flatMap(f=>inkIds.map(i=>f+'-'+i));
const svg=(w,h,body)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*2}" height="${h*2}">${body}</svg>`);
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const star=(x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M0-9 2-2 8 0 2 2 0 9-2 2-8 0-2-2Z"/>`;
function sprig(id){
  const f=flowers[id],p=id==='poppy',d=id==='daisy';
  const head=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">
    ${repeat(f.count,i=>`<g transform="rotate(${i*360/f.count+8})">
      <ellipse cy="-12" rx="${d?4.6:p?14:10}" ry="${d?12:p?12.8:10}" fill="${f.petal}" stroke="${f.base}" stroke-width=".9"/>
      <path d="M-2 0 -1-17 0-8 3-16 2 0Z" fill="${f.base}" opacity=".8"/></g>`)}
    <circle r="${d?8:6.5}" fill="${f.heart}"/>${repeat(7,i=>`<circle transform="rotate(${i*51})" cy="-4.6" r="1.2" fill="#ffe79b"/>`)}</g>`;
  return `<path fill="none" stroke="#3a6852" stroke-width="2.7" stroke-linecap="round" d="M51 92Q35 62 49 31 M44 60 Q62 57 72 37 M44 67 Q28 57 24 43"/>
    <path fill="#497753" d="M46 79Q21 79 14 60Q35 61 46 79 M45 70Q72 70 79 52Q58 53 45 70"/>
    <path fill="#91a656" d="M44 78L14 60Q18 74 44 78 M45 70L79 52Q61 54 45 70 M24 47Q10 45 17 30Q30 34 24 47"/>
    ${d||p?head(71,38,.54)+head(44,28,1):head(24,36,.59)+head(70,34,.63)+head(48,19,.66)+head(47,46,.69)}`;
}
function fungus(id){
  const c=caps[id].color;
  return `<path fill="#865334" d="M13 50Q42 35 87 46Q75 64 13 50"/>
    <path fill="#ffebbd" stroke="#c39061" stroke-width="2" d="M45 43C49 60 29 82 44 87Q74 93 59 69L54 43"/>
    <path fill="${c}" d="M10 49C20 21 31 13 50 13Q79 13 90 46Q75 57 10 49"/>
    <path fill="#703541" opacity=".24" d="M10 49Q65 48 74 24Q83 30 90 46Q75 57 10 49"/>
    <g fill="#fff6da"><ellipse cx="47" cy="23" rx="8" ry="4"/><ellipse cx="26" cy="38" rx="5" ry="4"/><circle cx="65" cy="34" r="5"/><circle cx="48" cy="41" r="3"/></g>
    ${star(80,13,.9,'#db9b36')}${star(19,64,.63,'#db9b36')}`;
}
const bottle=c=>`<rect x="39" y="8" width="22" height="20" rx="4" fill="#9c5c31"/>
 <path d="M34 22H66V31Q60 35 63 40L84 54V79L74 89H26L16 79V54L37 40Q40 35 34 31Z" fill="#fffcde" stroke="#557167" stroke-width="3"/>
 <path fill="${c}" d="M21 55Q32 48 51 54T79 54V77L71 84H29L21 77Z"/>
 <path stroke="#fff4db" stroke-width="5" stroke-linecap="round" opacity=".75" d="M29 57V72"/>
 <path stroke="#e3ae55" stroke-width="5" d="M35 34H65"/>${star(53,65,1.46,'#ffdc77')}${star(78,20,.94,'#ce9534')}`;
const pictures=new Map();
export function icon(id){
  if(!pictures.has(id)){
    let art;
    if(Object.hasOwn(flowers,id))art=sprig(id);
    else if(Object.hasOwn(caps,id))art=fungus(id);
    else if(Object.hasOwn(inks,id))art=bottle(inks[id][1]);
    else if(id==='sun')art=`<circle cx="50" cy="50" r="24" fill="#efa033"/>${repeat(12,i=>`<path transform="rotate(${i*30} 50 50)" fill="#cd722c" d="M46 20L50 5L54 20Z"/>`)}`;
    else if(id==='moon')art=`<path fill="#4c5082" d="M55 11A39 39 0 1 0 89 66Q29 70 55 11"/>${star(70,35,1.7,'#eb9c28')}${star(89,17,.77,'#eb9c28')}`;
    else if(combinations.includes(id)){
      const [f,i]=id.split('-'),color=inks[i][1];
      const ribbon=`<path d="M44 30Q32 8 48 2Q62 9 50 30" fill="none" stroke="${color}" stroke-width="5"/>`;
      const frame=`<path fill="${color}" d="M15 17H81L93 29V231H3V29Z"/><path fill="#fff0ce" d="M16 21H80L89 30V209H7V30Z"/>
        <rect x="11" y="43" width="74" height="160" rx="36" fill="${color}"/><rect x="14" y="46" width="68" height="154" rx="33" fill="none" stroke="#efbf76" stroke-width="1.4"/>
        <circle cx="48" cy="30" r="6" fill="#966538" stroke="#dfb965" stroke-width="3"/>`;
      const pattern=repeat(5,j=>star(18+15*j,220,.74,'#ffdb75'));
      pictures.set(id,svg(96,234,frame+ribbon+pattern+star(48,63,1.1,'#ffdc78')+
        star(25,76,.53,'#fff7e3')+star(70,153,.68,'#fcd06f')+star(46,183,.74,'#f4bf62')+
        `<g transform="translate(4 83) scale(.9)">${sprig(f)}</g>`));
      return pictures.get(id);
    }else throw Error('知らない図柄 '+id);
    pictures.set(id,svg(100,100,art));
  }
  return pictures.get(id);
}
