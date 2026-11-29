/* Interactive stacked stream showing how children's classified vocalization mix varies with age */
class SoundMixVis {
  constructor(parentId, sliderId, ageLabelId, playId, readoutId, data) {
    this.parent = document.getElementById(parentId);
    this.slider = document.getElementById(sliderId);
    this.ageLabel = document.getElementById(ageLabelId);
    this.playButton = document.getElementById(playId);
    this.readout = document.getElementById(readoutId);
    this.categories = [
      { key: "linguistic", label: "Linguistic", color: css("--sound-linguistic") },
      { key: "vegetative", label: "Vegetative (VFX)", color: css("--sound-vegetative") },
      { key: "crying", label: "Crying", color: css("--sound-crying") }
    ];
    this.data = this.summarize(data);
    this.age = +this.slider.value;
    this.playTimer = null;
    this.init();
  }

  summarize(data) {
    return d3.range(2, 49).map(age => {
      let radius = 2;
      let rows = data.filter(d => Math.abs(d.age_mo - age) <= radius);
      while (rows.length < 8 && radius < 6) {
        rows = data.filter(d => Math.abs(d.age_mo - age) <= ++radius);
      }
      if (!rows.length) return null;

      const mix = {
        age,
        n: rows.length,
        linguistic: d3.mean(rows, d => d.prop_linguistic),
        vegetative: d3.mean(rows, d => d.prop_vegetative),
        crying: d3.mean(rows, d => d.prop_cry)
      };
      const total = this.categories.reduce((sum, category) => sum + mix[category.key], 0);
      this.categories.forEach(category => { mix[category.key] /= total; });
      return mix;
    }).filter(Boolean);
  }

  init() {
    this.svg = d3.select(this.parent).append("svg");
    this.g = this.svg.append("g");
    this.gridG = this.g.append("g").attr("class", "grid");
    this.xAxisG = this.g.append("g").attr("class", "axis");
    this.yAxisG = this.g.append("g").attr("class", "axis");
    this.areaG = this.g.append("g");
    this.cursorG = this.g.append("g");
    this.cursor = this.cursorG.append("line").attr("class", "soundmix-cursor");
    this.dots = this.cursorG.selectAll("circle").data(this.categories).join("circle")
      .attr("class", "soundmix-dot").attr("r", 5).attr("fill", d => d.color);
    this.xLabel = this.g.append("text").attr("class", "axis-label").attr("text-anchor", "middle")
      .text("Child's age (months)");
    this.yLabel = this.g.append("text").attr("class", "axis-label").attr("text-anchor", "middle")
      .attr("transform", "rotate(-90)").text("Share of vocalizations");
    this.overlay = this.g.append("rect").attr("fill", "transparent").style("cursor", "crosshair");
    this.slider.addEventListener("input", () => {
      this.stop();
      this.setAge(+this.slider.value);
    });
    this.playButton.addEventListener("click", () => this.playTimer ? this.stop() : this.play());
    this.render();
    this.setAge(this.age, false);
    onResize(() => {
      this.render();
      this.setAge(this.age, false);
    });
  }

  render() {
    const W = this.parent.clientWidth;
    if (!W || !this.data.length) return;
    const H = Math.max(270, Math.min(360, W * 0.38));
    const m = { top: 12, right: 12, bottom: 42, left: 52 };
    const w = W - m.left - m.right, h = H - m.top - m.bottom;
    this.svg.attr("width", W).attr("height", H);
    this.g.attr("transform", `translate(${m.left},${m.top})`);
    this.x = d3.scaleLinear().domain(d3.extent(this.data, d => d.age)).range([0, w]);
    this.y = d3.scaleLinear().domain([0, 1]).range([h, 0]);

    this.gridG.call(d3.axisLeft(this.y).tickValues([0, 0.25, 0.5, 0.75, 1]).tickSize(-w).tickFormat(""));
    this.xAxisG.attr("transform", `translate(0,${h})`)
      .call(d3.axisBottom(this.x).tickValues([2, 6, 12, 18, 24, 30, 36, 42, 48]).tickFormat(d => `${d}`));
    this.yAxisG.call(d3.axisLeft(this.y).tickValues([0, 0.25, 0.5, 0.75, 1]).tickFormat(d3.format(".0%")));
    this.xLabel.attr("x", w / 2).attr("y", h + 36);
    this.yLabel.attr("x", -h / 2).attr("y", -40);

    const stacked = d3.stack().keys(this.categories.map(d => d.key))(this.data);
    const area = d3.area().curve(d3.curveMonotoneX)
      .x(d => this.x(d.data.age)).y0(d => this.y(d[0])).y1(d => this.y(d[1]));
    this.areaG.selectAll("path").data(stacked, d => d.key).join("path")
      .attr("d", area).attr("fill", d => this.categories.find(c => c.key === d.key).color)
      .attr("fill-opacity", 0.8);

    this.overlay.attr("width", w).attr("height", h)
      .on("mousemove", event => {
        const [mx] = d3.pointer(event, this.overlay.node());
        const age = this.x.invert(mx);
        const row = this.nearest(age);
        this.setAge(row.age);
        Tooltip.show(tipRows(`${row.age} months`, this.categories.map(c => [
          c.label, d3.format(".0%")(row[c.key])
        ]), `${row.n} recordings in the moving window`), event);
      })
      .on("mouseleave", () => Tooltip.hide());
  }

  nearest(age) {
    return this.data[d3.bisector(d => d.age).center(this.data, age)];
  }

  setAge(age, updateSlider = true) {
    const row = this.nearest(age);
    if (!row) return;
    this.age = row.age;
    if (updateSlider) this.slider.value = row.age;
    this.slider.setAttribute("aria-valuetext", `${row.age} months`);
    this.ageLabel.textContent = `${row.age} ${row.age === 1 ? "month" : "months"}`;

    let cumulative = 0;
    const positions = this.categories.map(category => {
      const mid = cumulative + row[category.key] / 2;
      cumulative += row[category.key];
      return { ...category, y: this.y(mid) };
    });
    this.cursor.attr("x1", this.x(row.age)).attr("x2", this.x(row.age))
      .attr("y1", this.y(1)).attr("y2", this.y(0));
    this.dots.data(positions).attr("cx", this.x(row.age)).attr("cy", d => d.y);
    this.readout.innerHTML = positions.map(category =>
      `<div class="soundmix-value" style="--sound-color:${category.color}">` +
      `<span>${category.label}</span><b>${d3.format(".0%")(row[category.key])}</b></div>`
    ).join("");
  }

  play() {
    if (this.age >= 48) this.setAge(2);
    this.playButton.textContent = "Pause age journey";
    this.playTimer = setInterval(() => {
      if (this.age >= 48) return this.stop();
      this.setAge(this.age + 1);
    }, 260);
  }

  stop() {
    clearInterval(this.playTimer);
    this.playTimer = null;
    this.playButton.textContent = "Play age journey";
  }
}
