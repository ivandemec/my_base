function packGroupKey(d, order, visibleNotes) {
    if (order === "tag") {
        var tags = connectedNodes(d, "tag").sort((a, b) => d3.ascending(a.label, b.label));
        return tags.length ? tags[0].label : "Untagged";
    }
    var topics = connectedNodes(d, "note").filter(n => visibleNotes.has(n)).sort((a, b) =>
        d3.descending(a.link_count, b.link_count) || d3.ascending(a.label, b.label));
    return topics.length ? topics[0].label : "Unlinked";
}

function renderPack(order, visibleNotes, duration) {
    var top = document.getElementById("topbar").getBoundingClientRect().bottom;
    var packWidth = width;
    var packHeight = Math.max(320, height - top);
    var notes = nodes.filter(d => visibleNotes.has(d));
    var leaf = item => ({ name: item.label, value: Math.max(1, item.link_count), node: item });
    var children = order ? d3.nest()
        .key(d => packGroupKey(d, order, visibleNotes))
        .entries(notes)
        .sort((a, b) => d3.ascending(a.key.toLowerCase(), b.key.toLowerCase()))
        .map(group => ({ name: group.key, children: group.values.map(leaf) }))
        : notes.map(leaf);
    var hierarchy = { name: "Vault", children: children };
    var root = d3.pack().size([packWidth, packHeight]).padding(4)(
        d3.hierarchy(hierarchy).sum(d => d.value || 0).sort((a, b) => b.value - a.value));
    var descendants = root.descendants().filter(d => d.depth > 0);

    function key(d) {
        return d.data.node ? "note:" + d.data.node.id : "group:" + d.data.name;
    }

    function move(selection) {
        selection.interrupt();
        return duration ? selection.transition().duration(duration) : selection;
    }

    packLayer.attr("transform", "translate(0," + top + ")");
    var circles = packLayer.selectAll("circle")
        .data(descendants, key)
        .join(enter => enter.insert("circle", "text")
            .attr("class", d => d.data.node ? "pack-node" : "pack-group")
            .attr("cx", d => d.x).attr("cy", d => d.y).attr("r", 0));
    move(circles).attr("cx", d => d.x).attr("cy", d => d.y).attr("r", d => d.r);

    var query = document.getElementById("search").value.trim().toLowerCase();
    packLeaf = circles.filter(d => d.data.node)
        .attr("fill", d => nodeColor(d.data.node))
        .attr("opacity", d => !query || d.data.name.toLowerCase().includes(query) ? 1 : 0.12)
        .on("mouseover", function (d) { nodeOver.call(this, d.data.node); })
        .on("mousemove", nodeMove)
        .on("mouseout", function (d) { nodeOut.call(this, d.data.node); })
        .on("click", function (d) { nodeClick(d.data.node); });

    var labelY = d => d.data.node ? d.y + 4 : d.y - d.r + 15;
    var labels = packLayer.selectAll("text")
        .data(descendants.filter(d => d.r > (d.data.node ? 13 : 32)), key)
        .join(enter => enter.append("text")
            .attr("class", d => d.data.node ? "pack-note-label" : "pack-label")
            .attr("x", d => d.x).attr("y", labelY))
        .style("font-size", d => d.data.node ? Math.min(12, Math.max(8, d.r / 3)) + "px" : null)
        .text(d => {
            var limit = Math.max(3, Math.floor(d.data.node ? d.r / 4 : (d.r * 2 - 12) / 7));
            return d.data.name.length > limit ? d.data.name.slice(0, limit - 1) + "…" : d.data.name;
        });
    move(labels).attr("x", d => d.x).attr("y", labelY);
}
