import {flowers,caps,flowerIds,capIds,inks,inkIds,icon} from './botany.js';

const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  node.className=cls;
  if(text)node.textContent=text;
  return node;
};
const image=(id,cls='')=>{
  const i=el('img',cls);i.src=icon(id);i.alt='';return i;
};
const button=(cls,text,fn)=>{
  const b=el('button',cls,text);b.onclick=fn;return b;
};
const title=(key)=>{
  const [f,i]=key.split('-');
  return flowers[f].name+' × '+inks[i][0];
};
function option(id,name,note,fn){
  const b=button('folioOption','',fn);
  b.append(image(id),el('strong','',name),el('span','',note));return b;
}

export class StudyPages{
  constructor(study){this.s=study;this.c=study.c;}
  seed(b){
    const list=el('div','folioRow');
    for(const id of flowerIds){
      list.append(option(id,flowers[id].name,'約'+flowers[id].hours+'時間',()=>{
        this.c.close();this.s.sow(b,id);
      }));
    }
    this.c.open('folio','どの花を育てますか',[
      list,el('p','folioNote','水をやったときの、村の時間です。水を忘れても枯れません。')
    ]);
  }
  menu(it){
    const row=el('div','folioRow');
    row.append(
      option('poppy','押し花の栞','花とインクを選ぶ',()=>this.design(it)),
      option('night','キノコの実験','光のインクを作る',()=>this.lab(it)),
      option(this.s.current||'forget-plain','書斎の手帖','栞と実験の記録',()=>this.album(()=>this.menu(it)))
    );
    this.c.open('folio','書きもの机',[row,el('p','folioNote','花は2階のバルコニーで。キノコは池の南や畑のそばで見つかります。')]);
  }
  choose(it,lab,color){
    const {c,s}=this,data=lab?caps:flowers,ids=lab?capIds:flowerIds;
    let id=ids.find(k=>c.have(k)>0)||ids[0],index=lab?0:color;
    const root=el('div','folioChoice'),panel=el('div','folioPanel'),summary=el('div','folioSummary');
    const options=el('div','folioRow');
    const buttons=ids.map(k=>{
      const b=option(k,data[k].name,'かごに '+c.have(k)+(lab?' 片':' 輪'),()=>{id=k;draw();});
      options.append(b);return b;
    });
    const colors=el('div',lab?'folioLights':'folioInks');
    const keys=lab?['sun','moon']:inkIds;
    const tones=keys.map((k,n)=>{
      const label=lab?['日光','月光'][n]:inks[k][0];
      const b=button('','',()=>{index=lab?n:k;draw();});
      if(lab)b.append(image(k),label,el('span'));
      else{
        const known=s.colors.includes(k);
        b.disabled=!known;
        b.title=known?label:'実験で見つかる色';
        b.setAttribute('aria-label',b.title);
        b.style.setProperty('--swatch',known?inks[k][1]:'#eadfc3');
        if(!known)b.textContent='？';
      }
      colors.append(b);return b;
    });
    panel.append(el('h3','',lab?'キノコをひとつ':'花を一輪'),options,el('h3','',lab?'小瓶に集めた光':'縁取りのインク'),colors);
    const text=el('p','folioNote'),nav=el('div','folioNav');
    const start=button('folioGo','',()=>{
      c.close();s.begin(it,id,lab?data[id].inks[index]:index,lab?keys[index]:null);
    });
    nav.append(button('folioBack','戻る',()=>this.menu(it)),start);
    const draw=()=>{
      buttons.forEach((b,n)=>b.setAttribute('aria-pressed',id===ids[n]));
      tones.forEach((b,n)=>{
        b.setAttribute('aria-pressed',index===(lab?n:keys[n]));
        if(lab){
          const key=data[id].inks[n];
          b.lastElementChild.textContent=s.colors.includes(key)?inks[key][0]:'未発見';
        }
      });
      const ink=lab?data[id].inks[index]:index,known=s.colors.includes(ink);
      const label=lab?known?inks[ink][0]:'どんな色？':inks[ink][0];
      summary.replaceChildren(image(lab?(known?ink:id):id+'-'+ink),el('strong','',label));
      const available=c.have(id)>0,practice=!available&&c.world.preview;
      start.disabled=!available&&!practice;
      start.textContent=practice?'見本で試す':lab?'実験を始める':'押し花器を開く';
      text.textContent=practice?'試作の村の見本を使います。かごの材料は減りません。':
        !available?(lab?data[id].where+'を探してみよう。':'2階のバルコニーで'+data[id].name+'を育ててみよう。'):
        lab?'ひとかけらで一色。見つけたインクは何度でも使えます。':'キノコの実験で、栞に使えるインクが増えます。';
    };
    draw();root.append(panel,summary);
    c.open('folio',lab?'キノコと光の実験':'押し花の栞',[root,text,nav]);
  }
  lab(it){this.choose(it,true);}
  design(it,ink='plain'){this.choose(it,false,ink);}
  bookRow(){
    const s=this.s,row=button('folioLink','',()=>this.album(()=>this.c.showBook()));
    const line=el('div');
    line.append(el('strong','','書斎の手帖　›'),el('span','',s.current?title(s.current)+' の栞':'赤い屋根の家の2階で、花の栞とキノコの実験'));
    row.append(image(s.current||'daisy-plain'),line,el('small','',Object.keys(s.marks).length+' 種の栞　'+(s.colors.length-1)+' 色の発見'));
    return row;
  }
  album(back){
    const {c,s}=this;
    const saved=Object.keys(s.marks);
    const shelf=el('div','folioShelf');
    for(const id of saved){
      const b=button('','',()=>{
        s.current=id;c.dirty();c.sound.fx('page');
        for(const q of shelf.children)q.setAttribute('aria-pressed',q===b);
      });
      b.setAttribute('aria-pressed',id===s.current);
      const [flower,ink]=id.split('-');
      b.append(image(id),el('span','',flowers[flower].name),el('span','',inks[ink][0]+'　×'+s.marks[id]));
      shelf.append(b);
    }
    const finds=el('div','folioFinds');
    for(const cap of capIds){
      const line=el('div','folioFind');
      const label=el('div');
      label.append(el('strong','',caps[cap].name),el('span','',caps[cap].where));
      line.append(image(cap),label);
      for(const [i,key] of caps[cap].inks.entries()){
        const v=el('div'),known=s.colors.includes(key);
        v.append(el('small','',i?'月光':'日光'),el('span','',known?inks[key][0]:'？'));
        v.style.setProperty('--inkTone',known?inks[key][1]:'#c9bc9d');line.append(v);
      }
      finds.append(line);
    }
    c.open('folio','書斎の手帖',[
      el('h3','','押し花の栞　'+saved.length+' / 21'),shelf,
      el('p','folioNote',saved.length?'好きな栞を選ぶと、かごと手帳にはさめます。':'赤い屋根の家の2階で、バルコニーの花を摘んで書きもの机に持って行こう。'),
      el('h3','','光のインク　'+(s.colors.length-1)+' / 6'),finds,
      el('p','folioNote','キノコの傘を少しだけもらって、机の上で日光や月光と合わせます。'),
      button('folioBack','戻る',back)
    ]);
  }
}
