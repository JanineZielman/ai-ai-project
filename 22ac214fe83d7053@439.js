function _1(colorout, colorin, md) {
  return (
    md`<div style="color: grey; font: 13px/25.5px var(--sans-serif); text-transform: uppercase;"><h1 style="display: none;">Hierarchical edge bundling</h1><a href="https://d3js.org/">D3</a> › <a href="/@d3/gallery">Gallery</a></div>

# Hierarchical edge bundling

This chart shows relationships among classes in a software hierarchy. Hover a class to reveal its imports (<b style="color: ${colorout};">outgoing</b> edges) and classes that import it (<b style="color: ${colorin};">incoming</b> edges).`
  )
}

function _chart(d3, bilink, data, id, colornone, colorin, colorout) {
  const width = 1100;
  const radius = width / 2;
  const articles = data.children || data.articles || data;
  const container = d3.create("div").attr("class", "bundle-shell");
  const modal = container.append("div")
    .attr("class", "bundle-modal")
    .attr("aria-hidden", "true");
  const modalBackdrop = modal.append("div")
    .attr("class", "bundle-modal__backdrop");
  const modalPanel = modal.append("div")
    .attr("class", "bundle-modal__panel")
    .attr("role", "dialog")
    .attr("aria-modal", "true")
    .attr("aria-label", "Item details");
  const modalClose = modalPanel.append("button")
    .attr("class", "bundle-modal__close")
    .attr("type", "button")
    .text("Close");
  const modalMeta = modalPanel.append("div").attr("class", "bundle-modal__meta");
  const modalTitle = modalPanel.append("h2").attr("class", "bundle-modal__title");
  const modalBody = modalPanel.append("p").attr("class", "bundle-modal__body");
  const modalStats = modalPanel.append("div").attr("class", "bundle-modal__stats");
  const modalRelations = modalPanel.append("div").attr("class", "bundle-modal__relations");

  const tree = d3.cluster()
    .size([2 * Math.PI, radius - 160]);
  const root = tree(bilink(d3.hierarchy({
    children: articles.map(article => ({
      ...article,
      children: [...(article.tags || []), ...(article.keywords || [])].map(keyword => ({
        ...keyword,
        articleId: article.id,
        articleTitle: article.title,
        articleSummary: article.summary,
        articleKind: article.kind,
        articleSourceFile: article.sourceFile,
        articleMedium: article.medium,
        articleCreator: article.creator
      }))
    }))
  })
    .sort((a, b) => d3.ascending(a.height, b.height) || d3.ascending(id(a), id(b)))));

  const svg = container.append("svg")
    .attr("width", width)
    .attr("height", width)
    .attr("viewBox", [-width / 2, -width / 2, width, width])
    .attr("style", "max-width: 100%; height: auto; font: 13px 'IBM Plex Mono', monospace;");

  const node = svg.append("g")
    .selectAll()
    .data(root.leaves())
    .join("g")
    .attr("transform", d => `rotate(${d.x * 180 / Math.PI - 90}) translate(${d.y},0)`)
    .append("text")
    .attr("dy", "0.31em")
    .attr("x", d => d.x < Math.PI ? 6 : -6)
    .attr("text-anchor", d => d.x < Math.PI ? "start" : "end")
    .attr("transform", d => d.x >= Math.PI ? "rotate(180)" : null)
    .attr("fill", colornone)
    .text(d => d.data.label || d.data.title)
    .each(function (d) { d.text = this; })
    .on("mouseover", overed)
    .on("mouseout", outed)
    .on("click", clicked)
    .call(text => text.append("title").text(d => `${id(d)}
${d.outgoing.length} outgoing
${d.incoming.length} incoming`));

  const line = d3.lineRadial()
    .curve(d3.curveBundle.beta(0.85))
    .radius(d => d.y)
    .angle(d => d.x);

  const link = svg.append("g")
    .attr("stroke", colornone)
    .attr("fill", "none")
    .selectAll()
    .data(root.leaves().flatMap(leaf => leaf.outgoing))
    .join("path")
    .attr("stroke-opacity", 0.35)
    .style("mix-blend-mode", "screen")
    .attr("d", ([i, o]) => line(i.path(o)))
    .each(function (d) { d.path = this; });

  function overed(event, d) {
    link.attr("stroke", colornone).attr("stroke-opacity", 0.08);
    d3.select(this).attr("font-weight", "bold").attr("fill", colorout);
    d3.selectAll(d.incoming.map(d => d.path)).attr("stroke", colorin).attr("stroke-opacity", 1).raise();
    d3.selectAll(d.incoming.map(([d]) => d.text)).attr("fill", colorin).attr("font-weight", "bold");
    d3.selectAll(d.outgoing.map(d => d.path)).attr("stroke", colorout).attr("stroke-opacity", 1).raise();
    d3.selectAll(d.outgoing.map(([, d]) => d.text)).attr("fill", colorout).attr("font-weight", "bold");
  }

  function outed(event, d) {
    link.attr("stroke", colornone).attr("stroke-opacity", 0.35);
    d3.select(this).attr("font-weight", null).attr("fill", colornone);
    d3.selectAll(d.incoming.map(d => d.path)).attr("stroke", colornone).attr("stroke-opacity", 0.35);
    d3.selectAll(d.incoming.map(([d]) => d.text)).attr("fill", colornone).attr("font-weight", null);
    d3.selectAll(d.outgoing.map(d => d.path)).attr("stroke", colornone).attr("stroke-opacity", 0.35);
    d3.selectAll(d.outgoing.map(([, d]) => d.text)).attr("fill", colornone).attr("font-weight", null);
  }

  function clicked(event, d) {
    event.stopPropagation();
    openModal(d);
  }

  function openModal(d) {
    populateModal(d);
    modal.classed("is-open", true).attr("aria-hidden", "false");
  }

  function closeModal() {
    modal.classed("is-open", false).attr("aria-hidden", "true");
  }

  function populateModal(d) {
    const fullname = id(d);
    const meta = d.parent?.data.title || d.data.articleTitle || d.data.kind || d.data.type || inferType(d);
    const summary = d.data.note || d.data.summary || d.parent?.data.summary || d.data.description || d.data.content || `${fullname} is connected to ${d.outgoing.length} outgoing and ${d.incoming.length} incoming related items.`;
    const incomingItems = d.incoming.map(([source]) => source);
    const outgoingItems = d.outgoing.map(([, target]) => target);

    modalMeta.text(meta);
    modalTitle.text(d.data.label || d.data.title || fullname);
    modalBody.text(summary);

    modalStats.html("");
    [
      { label: "Article", value: d.parent?.data.title || d.data.articleTitle || "Unknown" },
      { label: "Category", value: d.data.category || "keyword" },
      { label: "Medium", value: d.data.articleMedium || d.parent?.data.medium || "Unknown" },
      { label: "Creator", value: d.data.articleCreator || d.parent?.data.creator || "Unknown" },
      { label: "Source", value: d.data.articleSourceFile || d.data.sourceFile || d.parent?.data.sourceFile || "Unknown" },
      { label: "Outgoing", value: String(d.outgoing.length) },
      { label: "Incoming", value: String(d.incoming.length) },
      { label: "Elements", value: d.parent?.data.children ? String(d.parent.data.children.length) : "0" }
    ].forEach(item => {
      const stat = modalStats.append("div").attr("class", "bundle-stat");
      stat.append("span").attr("class", "bundle-stat__label").text(item.label);
      stat.append("strong").attr("class", "bundle-stat__value").text(item.value);
    });

    modalRelations.html("");
    renderRelationGroup("Incoming", incomingItems, colorin);
    renderRelationGroup("Outgoing", outgoingItems, colorout);
  }

  function renderRelationGroup(label, items, accent) {
    const section = modalRelations.append("section").attr("class", "bundle-relations__group");
    section.append("h3").text(`${label} (${items.length})`);
    if (!items.length) {
      section.append("p").attr("class", "bundle-relations__empty").text("No related items yet.");
      return;
    }

    const list = section.append("div").attr("class", "bundle-relations__list");
    list.selectAll()
      .data(items)
      .join("button")
      .attr("type", "button")
      .attr("class", "bundle-chip")
      .style("--chip-accent", accent)
      .text(node => node.data.label || node.data.title || id(node))
      .on("mouseover", overed)
      .on("mouseout", outed)
      .on("click", (event, node) => {
        event.stopPropagation();
        openModal(node);
      });
  }

  function inferType(d) {
    if (d.data.category) return d.data.category;
    if (d.data.articleKind) return d.data.articleKind;
    if (d.data.kind) return d.data.kind;
    if (d.data.type) return d.data.type;
    return "article";
  }

  modalBackdrop.on("click", closeModal);
  modalClose.on("click", closeModal);
  d3.select(window).on("keydown.bundle-modal", event => {
    if (event.key === "Escape") closeModal();
  });

  return container.node();
}


async function _data(hierarchy, FileAttachment) {
  return (
    hierarchy(await FileAttachment("articles-schema.json").json())
  )
}

function _hierarchy() {
  return (
    function hierarchy(data) {
      return {
        children: data.articles.map(article => ({ ...article }))
      };
    }
  )
}

function _bilink(id) {
  return (
    function bilink(root) {
      const map = new Map(root.leaves().map(d => [id(d), d]));
      for (const d of root.leaves()) d.incoming = [], d.outgoing = (d.data.related || []).map(i => [d, map.get(i)]).filter(([, target]) => target);
      for (const d of root.leaves()) for (const o of d.outgoing) o[1].incoming.push(o);
      return root;
    }
  )
}

function _id() {
  return (
    function id(node) {
      return node.data.id || node.data.title || node.data.name;
    }
  )
}

function _colorin() {
  return (
    "rgb(199, 171, 85)"
  )
}

function _colorout() {
  return (
    "rgb(172, 140, 65)"
  )
}

function _colornone() {
  return (
    "#fff"
  )
}

export default function define(runtime, observer) {
  const main = runtime.module();
  function toString() { return this.url; }
  const fileAttachments = new Map([
    ["articles-schema.json", { url: new URL("./files/articles-schema.json", import.meta.url), mimeType: "application/json", toString }]
  ]);
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));
  main.variable(observer()).define(["colorout", "colorin", "md"], _1);
  main.variable(observer("chart")).define("chart", ["d3", "bilink", "data", "id", "colornone", "colorin", "colorout"], _chart);
  main.variable(observer("data")).define("data", ["hierarchy", "FileAttachment"], _data);
  main.variable(observer("hierarchy")).define("hierarchy", _hierarchy);
  main.variable(observer("bilink")).define("bilink", ["id"], _bilink);
  main.variable(observer("id")).define("id", _id);
  main.variable(observer("colorin")).define("colorin", _colorin);
  main.variable(observer("colorout")).define("colorout", _colorout);
  main.variable(observer("colornone")).define("colornone", _colornone);
  return main;
}
