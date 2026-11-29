/* Soundprint: 100 symbolic marks encode the mean recording-level composition.
   Marks are NOT audio samples, waveforms, event times, or individual recordings. */
class SoundMixVis {
  constructor(parentId, sliderId, ageLabelId, playId, readoutId, data) {
    this.parent = document.getElementById(parentId);
    this.slider = document.getElementById(sliderId);
    this.ageLabel = document.getElementById(ageLabelId);
    this.playButton = document.getElementById(playId);
    this.readout = document.getElementById(readoutId);
    this.mode = document.getElementById("soundprint-mode");
    this.bands = ["0–11 mo","12–23 mo","24–35 mo","36–48 mo"];
    this.categories = [
      {key:"linguistic",field:"prop_linguistic",label:"Linguistic",color:"#006B66",shape:"M0,-6 V6"},
      {key:"crying",field:"prop_cry",label:"Crying",color:"#783E78",shape:"M-4,-4 L4,4 M4,-4 L-4,4"},
      {key:"vegetative",field:"prop_vegetative",label:"Vegetative",color:"#735719",shape:"M-4,0 A4,4 0 1,0 4,0 A4,4 0 1,0 -4,0"}
    ];
    this.data = data.filter(d => this.categories.every(c => Number.isFinite(d[c.field]) && d[c.field]>=0 && d[c.field]<=1) && this.categories.reduce((s,c)=>s+d[c.field],0)>0);
    this.timer = null;
    this.index = +this.slider.value;
    this.host = d3.select(this.parent);
    this.slider.addEventListener("input",()=>{this.stop();this.setAge(+this.slider.value);});
    this.mode.addEventListener("change",()=>this.render());
    this.playButton.addEventListener("click",()=>this.timer?this.stop():this.play());
    this.setAge(this.index);
  }
  aggregate(rows) {
    if (!rows.length) return null;
    const shares=this.categories.map(c=>d3.mean(rows,d=>d[c.field]/this.categories.reduce((s,k)=>s+d[k.field],0)));
    const exact=shares.map(x=>x*100);
    const counts=exact.map(Math.floor);
    const order=d3.range(counts.length).sort((a,b)=>(exact[b]-counts[b])-(exact[a]-counts[a]));
    for(let i=0;i<100-d3.sum(counts);i++) counts[order[i]]++;
    return {n:rows.length,children:new Set(rows.map(d=>d.child_id)).size,shares,counts};
  }
  setAge(index) {
    this.index=Math.max(0,Math.min(3,index));
    this.slider.value=this.index;
    const label=this.bands[this.index].replace(" mo"," months");
    this.ageLabel.textContent=label;
    this.slider.setAttribute("aria-valuetext",label);
    this.render();
  }
  render() {
    const rows=this.data.filter(d=>d.age_band===this.bands[this.index]);
    const groups=this.mode.value==="all"?
      [{title:"All recordings",sub:"Across this age group",rows}]:
      [{title:"Less adult talk",sub:"Lowest fifth within this age group",rows:rows.filter(d=>d.talk_quintile===1)},
       {title:"More adult talk",sub:"Highest fifth within this age group",rows:rows.filter(d=>d.talk_quintile===5)}];
    groups.forEach(g=>g.mix=this.aggregate(g.rows));
    const panels=this.host.selectAll(".soundprint-panel").data(groups,d=>d.title).join("div").attr("class","soundprint-panel");
    panels.each((group,i,nodes)=>{
      const panel=d3.select(nodes[i]);panel.selectAll("*").remove();
      panel.append("h3").text(group.title);
      panel.append("p").attr("class","soundprint-sub").text(group.sub);
      if(!group.mix){panel.append("p").text("No valid recordings in this group.");return;}
      const m=group.mix;
      panel.append("p").attr("class","soundprint-n").text(m.n+" recordings · "+m.children+" children");
      const svg=panel.append("svg").attr("viewBox","0 0 460 220").attr("role","img")
        .attr("aria-label",group.title+": "+this.categories.map((c,j)=>c.label+" "+d3.format(".1%")(m.shares[j])).join(", "));
      // One equal-count mark = about one percentage point. The curved rows are a
      // reading/listening motif, not a measured amplitude or sequence.
      const marks=[];
      this.categories.forEach((c,j)=>{for(let k=0;k<m.counts[j];k++)marks.push(c);});
      const x=i=>18+(i%20)*22.3;
      const y=i=>24+Math.floor(i/20)*43+5*Math.sin((i%20)*Math.PI/9.5);
      svg.selectAll("path.guide").data(d3.range(5)).join("path").attr("class","guide")
        .attr("d",r=>d3.line()(d3.range(20).map(j=>[x(r*20+j),y(r*20+j)])))
        .attr("fill","none").attr("stroke","#dedad2").attr("stroke-width",1);
      svg.selectAll("path.pulse").data(marks).join("path").attr("class","pulse")
        .attr("d",d=>d.shape).attr("transform",(d,j)=>"translate("+x(j)+","+y(j)+")")
        .attr("fill","none").attr("stroke",d=>d.color).attr("stroke-width",3)
        .attr("stroke-linecap","round").attr("stroke-linejoin","round");
      const stats=panel.append("div").attr("class","soundprint-stats");
      this.categories.forEach((c,j)=>{
        const item=stats.append("div").attr("class","soundprint-stat");
        const icon=item.append("svg").attr("viewBox","-9 -9 18 18").attr("aria-hidden","true");
        icon.append("path").attr("d",c.shape).attr("stroke",c.color).attr("stroke-width",3).attr("stroke-linecap","round").attr("fill","none");
        item.append("span").text(c.label);
        item.append("strong").text(d3.format(".1%")(m.shares[j]));
      });
    });
    this.parent.classList.toggle("soundprint-single",groups.length===1);
    if(groups.length===2 && groups.every(g=>g.mix)){
      const delta=(groups[1].mix.shares[0]-groups[0].mix.shares[0])*100;
      this.readout.textContent="Linguistic share: "+(delta>=0?"+":"−")+Math.abs(delta).toFixed(1)+" percentage points in the higher-adult-talk group. This is a descriptive comparison, not evidence that adult talk causes the difference.";
    } else this.readout.textContent="The proportions describe the average recorded day's sound mix, not the number of words spoken.";
  }
  play(){
    if(this.index===3)this.setAge(0);
    this.playButton.textContent="Pause age journey";
    this.timer=setInterval(()=>{if(this.index===3){this.stop();return;}this.setAge(this.index+1);},1800);
  }
  stop(){clearInterval(this.timer);this.timer=null;this.playButton.textContent="Play age journey";}
}
