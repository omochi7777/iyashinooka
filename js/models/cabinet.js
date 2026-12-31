// 村の天井や窓台に収まる三段の標本棚。中身もすべて個別の家具。
const levels=[1.01,.638,.268];
export const displayPieces=[
  ['CrownedOwl',0,-.304,-.13],['VolumesLeft',0,-.069,.10],['WayfarerLamp',0,.114,-.1],['Armillary',0,.302,.19],
  ['A01',1,-.303,.06],['A03',1,-.123,.03],['A07',1,.087,-.07],['B07',1,.292,-.14],
  ['Scout',2,-.301,.15],['Calico',2,-.045,.04],['P09',2,.164,-.16],['Lighthouse',2,.302,-.07]
].map(([id,t,x,r])=>({k:'art'+id,t,x,z:t?.022:0,r}));

export const cabinet={
  name:'星の飾り棚',cat:'table',place:'floor',size:[.91,.347,1.01],
  colors:[['塗装','#226567'],['木枠','#99532c'],['棚の奥','#163c4b']],
  tops:levels.map((y,i)=>({x:0,y,z:i?.011:0,w:i?.778:.876,d:i?.24:.3,...i?{h:.329}:{}})),
  build(k,[paint,wood,sky]){
    const gold='#e1a852',edge='#b87338',cream='#fff0be';
    const board=(x,y,z,w,h,d,c,b=.003)=>k.box(x,y,z,w,h,d,c,'wood',{b,j:.018});
    const dot=(x,y,z,r,c)=>k.ball(x,y,z,r,c,'metal',{seg:8,s:[1,1,.5]});
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        k.cyl(.384*s,0,.104*t,.023,.033,.078,wood,'wood');
        k.cyl(.384*s,.024,.104*t,.025,.026,.005,gold,'metal');
      }
      board(s*.409,.066,0,.036,.906,.289,paint,.006);
      board(s*.406,.24,.147,.044,.748,.012,wood);
      board(s*.406,.24,.155,.006,.748,.004,edge);
    }
    board(0,.06,0,.879,.043,.308,wood,.007);
    board(0,.098,0,.81,.142,.26,paint);
    for(const s of [-1,1]){
      board(s*.196,.105,.133,.373,.12,.024,paint,.007);
      board(s*.196,.121,.145,.336,.088,.009,wood,.004);
      board(s*.196,.127,.151,.321,.076,.007,paint,.003);
      for(const x of [-.126,.126])dot(s*.196+x,.164,.157,.005,gold);
      k.ball(s*.196,.164,.167,.016,gold,'metal');
    }
    // 竪板を張った背面。小さな金箔の星を奥に散らす。
    for(let i=-4;i<=4;i++)board(i*.0868,.233,-.136,.0866,.734,.018,sky);
    for(let j=0;j<56;j++){
      const x=k.r.range(-.37,.37),y=k.r.range(.294,.948);
      dot(x,y,-.125,k.r.range(.0012,.0035),j%3?gold:cream);
      if(!(j%6))board(x,y-.008,-.124,.002,.016,.002,gold,.0004);
    }
    for(const [i,y] of levels.entries()){
      board(0,y-.033,0,i?.851:.91,.033,i?.29:.326,wood,.006);
      board(0,y-.031,i?.146:.163,i?.788:.89,.015,.005,edge,.002);
      board(0,y-.026,i?.149:.166,i?.785:.886,.0027,.002,gold,.0004);
      if(i===2)continue;
      for(const s of [-1,1]){
        board(s*.405,y-.068,.147,.054,.035,.022,edge);
        dot(s*.405,y-.051,.159,.007,gold);
      }
    }
  }
};
