/* Listening room: synthetic waveform silhouettes, NOT measured audio.
   Horizontal extent is proportional to mean recording-level sound-class share.
   A shared decorative envelope has no acoustic or statistical meaning. */
class SoundMixVis {
  constructor(parentId,sliderId,ageLabelId,playId,readoutId,data){
    this.parent=document.getElementById(parentId);
    this.slider=document.getElementById(sliderId);
    this.ageLabel=document.getElementById(ageLabelId);
    this.playButton=document.getElementById(playId);
    this.readout=document.getElementById(readoutId);
    this.mode=document.getElementById("soundprint-mode");
    this.bands=["0–11 mo","12–23 mo","24–35 mo","36–48 mo"];
    this.categories=[
      {field:"prop_linguistic",label:"Linguistic",color:"#8DE2CE",dash:""},
      {field:"prop_cry",label:"Crying",color:"#E9B7F3",dash:"5 3"},
      {field:"prop_vegetative",label:"Vegetative",color:"#E8D18E",dash:"1 4"}
    ];
    this.data=data.filter(d=>this.categories.every(c=>Number.isFinite(d[c.field])&&d[c.field]>=0&&d[c.field]<=1)&&this.categories.reduce((s,c)=>s+d[c.field],0)>0);
    this.index=+this.slider.value;this.timer=null;
    this.host=d3.select(this.parent);
    this.slider.addEventListener("input",()=>{this.stop();this.setAge(+this.slider.value);});
    this.mode.addEventListener("change",()=>{this.stop();this.render();});
    this.playButton.addEventListener("click",()=>this.timer?this.stop():this.play());
    this.setAge(this.index);
  }
  aggregate(rows){
    if(!rows.length)return null;
    return {n:rows.length,children:new Set(rows.map(d=>d.child_id)).size,
      shares:this.categories.map(c=>d3.mean(rows,d=>d[c.field]/this.categories.reduce((s,k)=>s+d[k.field],0)))};
  }
  setAge(i){
    this.index=Math.max(0,Math.min(3,i));this.slider.value=this.index;
    const label=this.bands[this.index].replace(" mo"," months");
    this.ageLabel.textContent=label;this.slider.setAttribute("aria-valuetext",label);
    document.querySelectorAll("[data-wave-age]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.waveAge===this.index)));
    this.render();
  }
  render(){
    const rows=this.data.filter(d=>d.age_band===this.bands[this.index]);
    const groups=this.mode.value==="all"?[{title:"All recordings",sub:"Across this age group",rows}]:[
      {title:"Less adult talk",sub:"Lowest fifth",rows:rows.filter(d=>d.talk_quintile===1)},
      {title:"More adult talk",sub:"Highest fifth",rows:rows.filter(d=>d.talk_quintile===5)}];
    groups.forEach(g=>g.mix=this.aggregate(g.rows));
    const panels=this.host.selectAll("article.wave-track").data(groups,d=>d.title).join("article").attr("class","wave-track");
    panels.each((group,i,nodes)=>{
      const panel=d3.select(nodes[i]);panel.selectAll("*").remove();
      const head=panel.append("div").attr("class","wave-track-head");
      const title=head.append("div");title.append("span").attr("class","wave-eyebrow").text("CHANNEL "+String(i+1).padStart(2,"0")+" / "+group.sub);
      title.append("h3").text(group.title);
      if(!group.mix){panel.append("p").text("No valid recordings.");return;}
      const m=group.mix;
      head.append("span").attr("class","wave-sample").text(m.n+" recordings · "+m.children+" children");
      const svg=panel.append("svg").attr("viewBox","0 0 900 160").attr("role","img")
        .attr("aria-label",group.title+": "+this.categories.map((c,k)=>c.label+" "+d3.format(".1%")(m.shares[k])).join(", "));
      const x=d3.scaleLinear().domain([0,1]).range([14,886]), mid=70;
      svg.selectAll("line.wave-gridline").data(d3.range(0,1.01,.25)).join("line").attr("x1",x).attr("x2",x).attr("y1",8).attr("y2",132).attr("stroke","#40514F").attr("stroke-dasharray","2 5");
      svg.append("line").attr("x1",14).attr("x2",886).attr("y1",mid).attr("y2",mid).attr("stroke","#718581");
      // Same fixed, deterministic amplitude profile for every group.
      // Only category boundaries vary with measured shares.
      const amp=t=>4+52*(.18+.82*Math.pow(Math.abs(Math.sin(t*19.4+0.7)),.85))*(.35+.65*Math.abs(Math.sin(t*83.1+1.1)))*(.62+.38*Math.abs(Math.cos(t*211.7)));
      const envelope=t=>Math.min(1,t*22,(1-t)*22);
      let start=0;
      this.categories.forEach((cat,k)=>{
        const end=k===2?1:start+m.shares[k];
        // Include exact endpoints; shared waveform shape never represents loudness.
        const ts=d3.range(Math.max(2,Math.ceil((end-start)*700)+1));
        const values=ts.map(j=>start+(end-start)*j/(ts.length-1));
        const area=d3.area().x(x).y0(t=>mid-amp(t)*envelope(t)).y1(t=>mid+amp(t)*envelope(t)).curve(d3.curveLinear);
        svg.append("path").datum(values).attr("d",area).attr("fill",cat.color).attr("fill-opacity",.72);
        const line=d3.line().x(x).y(t=>mid-amp(t)*envelope(t));
        svg.append("path").datum(values).attr("d",line).attr("fill","none").attr("stroke",cat.color).attr("stroke-width",1.6).attr("stroke-dasharray",cat.dash);
        if(k>0)svg.append("line").attr("x1",x(start)).attr("x2",x(start)).attr("y1",6).attr("y2",132).attr("stroke","#F3F3EA").attr("stroke-width",1.5);
        start=end;
      });
      svg.selectAll("text.wave-tick").data([0,.25,.5,.75,1]).join("text").attr("x",x).attr("y",151).attr("text-anchor",d=>d===0?"start":d===1?"end":"middle").attr("fill","#C5D2CF").attr("font-size",12).text(d3.format(".0%"));
      const metrics=panel.append("div").attr("class","wave-metrics");
      this.categories.forEach((cat,k)=>{
        const item=metrics.append("div").attr("class","wave-metric").style("--wave-color",cat.color);
        item.append("span").text(cat.label);item.append("strong").text(d3.format(".1%")(m.shares[k]));
      });
    });
    if(groups.length===2&&groups.every(g=>g.mix)){
      const delta=(groups[1].mix.shares[0]-groups[0].mix.shares[0])*100;
      this.readout.textContent=(delta>=0?"+":"−")+Math.abs(delta).toFixed(1)+" percentage points in linguistic share in the higher-adult-talk group. This comparison is descriptive, not causal.";
    }else this.readout.textContent="Average composition across recordings at the selected age.";
  }
  play(){if(this.index===3)this.setAge(0);this.playButton.textContent="Pause journey";this.timer=setInterval(()=>{if(this.index===3){this.stop();return;}this.setAge(this.index+1);},2200);}
  stop(){clearInterval(this.timer);this.timer=null;this.playButton.textContent="Play journey";}
}
