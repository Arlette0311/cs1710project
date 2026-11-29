/* A constellation plot of the age-specific adult-talk/child-speech correlations */
class ConstellationVis {
  constructor(parentId, bands) {
    this.parent = document.getElementById(parentId);
    this.bands = bands;
    this.draw();
    onResize(() => this.draw());
  }

  draw() {
    const width = 760, height = 370;
    const margin = { top: 38, right: 38, bottom: 76, left: 76 };
    const x = d3.scaleLinear().domain([0, 48]).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0.1, 0.6]).range([height - margin.bottom, margin.top]);
    const data = this.bands.map((d, i) => ({ ...d, month: i * 12 + 6 }));
    const host = d3.select(this.parent);
    host.selectAll("*").remove();

    const svg = host.append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "img")
      .attr("aria-labelledby", "constellation-title constellation-desc");
    svg.append("title").attr("id", "constellation-title")
      .text("Conversation constellation: adult-talk and child-speech correlations by age");
    svg.append("desc").attr("id", "constellation-desc")
      .text("Four stars are plotted by age and correlation. The association is stronger for older children, reaching 0.55 for ages 36 to 48 months.");

    const plotBottom = height - margin.bottom;
    const plotRight = width - margin.right;
    const grid = svg.append("g");
    [0.2, 0.4, 0.6].forEach(value => {
      grid.append("line")
        .attr("x1", margin.left).attr("x2", plotRight)
        .attr("y1", y(value)).attr("y2", y(value))
        .attr("stroke", css("--grid"));
      grid.append("text")
        .attr("x", margin.left - 14).attr("y", y(value) + 4)
        .attr("text-anchor", "end").attr("fill", css("--muted"))
        .attr("font-size", 12).text(value.toFixed(1));
    });

    svg.append("line")
      .attr("x1", margin.left).attr("x2", plotRight)
      .attr("y1", plotBottom).attr("y2", plotBottom)
      .attr("stroke", css("--axis"));
    svg.append("text")
      .attr("transform", `translate(20 ${(margin.top + plotBottom) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle").attr("fill", css("--ink-2"))
      .attr("font-size", 12).text("Correlation (r)");
    svg.append("text")
      .attr("x", (margin.left + plotRight) / 2).attr("y", height - 12)
      .attr("text-anchor", "middle").attr("fill", css("--ink-2"))
      .attr("font-size", 12).text("Age group");

    svg.append("path").datum(data)
      .attr("fill", "none").attr("stroke", css("--adult"))
      .attr("stroke-width", 2).attr("stroke-dasharray", "4 6")
      .attr("d", d3.line().curve(d3.curveMonotoneX).x(d => x(d.month)).y(d => y(d.r)));

    const stars = svg.selectAll(".constellation-star").data(data).join("g")
      .attr("class", "constellation-star")
      .attr("transform", d => `translate(${x(d.month)} ${y(d.r)})`);
    stars.append("circle").attr("r", 19).attr("fill", css("--child-soft")).attr("opacity", 0.85);
    stars.append("path")
      .attr("d", d3.symbol().type(d3.symbolStar).size(145))
      .attr("fill", css("--child")).attr("stroke", css("--ink")).attr("stroke-width", 0.7);
    stars.append("text").attr("y", -25).attr("text-anchor", "middle")
      .attr("fill", css("--ink")).attr("font-size", 12).attr("font-weight", 600)
      .text(d => `r = ${d.r.toFixed(2)}`);
    stars.append("text").attr("y", 42).attr("text-anchor", "middle")
      .attr("fill", css("--ink-2")).attr("font-size", 12)
      .text(d => d.band.replace(" mo", " months"));
  }
}
