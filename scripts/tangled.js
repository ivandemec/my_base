function buildTangledRows(order) {
    const byId = new Map(nodes.map(d => [d.id, d]));
    const groups = new Map();

    function memberships(names, type) {
        const tag = type === "tag";
        const unique = new Set();
        for (const name of names.length ? names : [""]) {
            const id = tag ? "#" + name : name.toLowerCase().replace(/\.md$/, "") + ".md";
            const key = name ? (tag ? id : topicColorKey(id.slice(0, -3))) : "missing:" + type;
            if (!groups.has(key)) {
                const node = name ? byId.get(id) : null;
                const label = node ? node.label : (tag ? id : name);
                groups.set(key, {
                    key, node, notes: [], bundles: [],
                    name: name ? label : (tag ? "Untagged" : "Uncategorized"),
                    sort: name ? label.toLowerCase() : "\uffff"
                });
            }
            unique.add(groups.get(key));
        }
        return Array.from(unique).sort((a, b) => d3.ascending(a.sort, b.sort));
    }

    const rows = nodes.filter(d => d.type === "note").map(node => {
        const topics = memberships(node.topics, "topic");
        const tags = memberships(node.tags, "tag");
        const [left, right] = order === "tag" ? [tags, topics] : [topics, tags];
        return {
            node, name: node.label, left, right,
            sort: [left, right].map(side => side.map(d => d.sort).join("\0"))
        };
    });
    return rows.sort((a, b) => d3.ascending(a.sort[0], b.sort[0])
        || d3.ascending(a.sort[1], b.sort[1]) || a.name.localeCompare(b.name));
}

function tangledSide(rows, side, x) {
    const members = new Set();
    const bundles = new Map();
    // Notes with the same set of parents share a spine, regardless of property order.
    for (const row of rows) {
        const parents = row[side];
        const key = JSON.stringify(parents.map(d => d.key));
        if (!bundles.has(key)) {
            const bundle = { parents, notes: [], color: d3.schemeDark2[bundles.size % d3.schemeDark2.length] };
            bundles.set(key, bundle);
            parents.forEach(parent => parent.bundles.push(bundle));
        }
        bundles.get(key).notes.push(row);
        parents.forEach(parent => {
            members.add(parent);
            parent.notes.push(row);
        });
    }

    // Keep busy groups near the median branch rather than stretching every line to the first note.
    const groups = Array.from(members);
    const anchor = group => group.bundles[Math.floor((group.bundles.length - 1) / 2)].notes[0].y;
    groups.sort((a, b) => anchor(a) - anchor(b));
    let bottom = 0;
    for (const group of groups) {
        if (!group.node && group.key.startsWith("#")) {
            // Tag pages still exist when the vault hides tag nodes in the force graph.
            group.node = {
                id: group.key, label: group.name, type: "tag",
                baseColor: DEFAULT_COLORS.tag, link_count: group.notes.length
            };
        }
        group.x = x;
        group.y = Math.max(bottom, anchor(group) + (side === "left" ? -39 : 13));
        group.span = (group.bundles.length - 1) * 6;
        bottom = group.y + group.span + 26;
    }

    const paths = Array.from(bundles.values());
    for (const bundle of paths) {
        bundle.ports = bundle.parents.map(group => ({
            x, y: group.y + group.bundles.indexOf(bundle) * 6
        }));
        bundle.top = Math.min(bundle.notes[0].y, d3.min(bundle.ports, d => d.y));
        bundle.bottom = Math.max(bundle.notes[bundle.notes.length - 1].y, d3.max(bundle.ports, d => d.y));
    }
    // Reuse a lane only once the previous bundle has ended.
    const lanes = [];
    paths.sort((a, b) => a.top - b.top);
    for (const bundle of paths) {
        const free = lanes.findIndex(end => end + 6 < bundle.top);
        bundle.lane = free < 0 ? lanes.length : free;
        lanes[bundle.lane] = bundle.bottom;
    }
    return { groups, paths, bottom, lanes: lanes.length };
}

function tangledPath(bundle, notes) {
    const ends = bundle.ports.concat(notes);
    const top = d3.min(ends, d => d.y);
    const bottom = d3.max(ends, d => d.y);
    const mid = (top + bottom) / 2;
    const spine = bundle.spine;
    const path = d3.path();
    for (const end of ends) {
        path.moveTo(end.x, end.y);
        path.arcTo(spine, end.y, spine, mid, Math.min(12, Math.abs(mid - end.y)));
    }
    const inset = Math.min(12, (bottom - top) / 2);
    path.moveTo(spine, top + inset);
    path.lineTo(spine, bottom - inset);
    return path.toString();
}

function tangledColor(d) {
    return userNodeColors[d.key] || (d.node ? nodeColor(d.node) : DEFAULT_COLORS.note);
}

let pinnedTangledKey = null;

function highlightTangled(match) {
    if (pinnedTangledKey !== null) match = d => d.key === pinnedTangledKey;
    const items = tangledLayer.selectAll(".tangled-node");
    const paths = tangledLayer.selectAll(".tangled-bundle");
    const notes = new Set();
    if (match) {
        items.filter(match).each(d => {
            if (d.notes) d.notes.forEach(note => notes.add(note));
            else notes.add(d);
        });
    }
    const lit = d => !match || (d.notes ? d.notes.some(note => notes.has(note)) : notes.has(d));
    items.classed("pinned", d => d.key === pinnedTangledKey)
        .attr("opacity", d => lit(d) ? 1 : 0.12);
    paths.attr("opacity", d => lit(d) ? 1 : 0.06).each(function (d) {
        const active = match ? d.notes.filter(note => notes.has(note)) : d.notes;
        const path = active.length && active.length < d.notes.length ? tangledPath(d, active) : d.path;
        if (path !== d.visiblePath) {
            d3.select(this).selectAll("path").attr("d", path);
            d.visiblePath = path;
        }
    });
}

function renderTangled(order) {
    const top = document.getElementById("topbar").getBoundingClientRect().bottom;
    const available = window.innerWidth - toolbar.offsetWidth;
    const w = Math.min(1480, available - 48);
    const rows = buildTangledRows(order);
    rows.forEach((row, i) => { row.y = 48 + i * 26; });
    const leftX = w * 0.21, rightX = w * 0.81;
    const left = tangledSide(rows, "left", leftX);
    const right = tangledSide(rows, "right", rightX);
    // Give the busier side more room without squeezing the note labels.
    const shift = Math.max(-w * 0.09, Math.min(w * 0.09, 2 * (left.lanes - right.lanes)));
    const noteX = w * 0.38 + shift;
    const labelWidth = w * 0.26;
    rows.forEach(row => { row.x = noteX; });
    const bottom = Math.max(left.bottom, right.bottom, 48 + rows.length * 26);
    svg.style("height", Math.max(window.innerHeight, top + bottom + 80) + "px");
    tangledLayer.attr("transform", `translate(${(available - w) / 2},${top + 64})`)
        .selectAll("*").remove();

    const headings = order === "tag" ? ["Tags", "Notes", "Topics"] : ["Topics", "Notes", "Tags"];
    tangledLayer.selectAll(".tangled-heading").data(headings).enter().append("text")
        .attr("class", "tangled-heading")
        .attr("x", (_, i) => [leftX, noteX, rightX][i]).attr("y", -34)
        .attr("text-anchor", (_, i) => i === 0 ? "end" : "start")
        .text((name, i) => name.toUpperCase() + "  " + [left.groups, rows, right.groups][i].length);
    if (!rows.length) {
        tangledLayer.append("text").attr("x", noteX).text("No notes in this vault.");
        return;
    }

    function drawBundles(side, start, end) {
        const step = (end - start - 24) / (side.lanes + 1);
        const bundles = tangledLayer.append("g").selectAll("g").data(side.paths)
            .enter().append("g").attr("class", "tangled-bundle")
            .each(d => {
                d.spine = start + 12 + step * (d.lane + 1);
                d.path = d.visiblePath = tangledPath(d, d.notes);
            });
        bundles.append("path").attr("d", d => d.path).attr("stroke", "var(--bg)")
            .attr("stroke-width", Math.min(5, step * 0.9));
        bundles.append("path").attr("d", d => d.path).attr("stroke", d => d.color).attr("stroke-width", 2);
    }
    drawBundles(left, leftX, noteX);
    drawBundles(right, noteX + labelWidth, rightX);

    const items = tangledLayer.selectAll(".tangled-node").data(left.groups.concat(rows, right.groups))
        .enter().append("g").attr("class", "tangled-node")
        .attr("transform", d => `translate(${d.x},${d.y})`)
        .style("cursor", "pointer")
        .on("mouseenter", function (d) {
            if (pinnedTangledKey === null) highlightTangled(item => item === d);
            if (d.node) {
                nodeOver.call(this, d.node);
                if (d.notes) {
                    previewHint.textContent = d.key === pinnedTangledKey
                        ? "Click to unpin this branch" : "Click to pin this branch";
                }
                nodeMove();
            }
        })
        .on("mousemove", nodeMove)
        .on("mouseleave", function () {
            nodeOut.call(this);
            if (pinnedTangledKey === null) applySearchHighlight();
        })
        .on("click", function (d) {
            if (!d.notes) return nodeClick(d.node);
            pinnedTangledKey = d.key === pinnedTangledKey ? null : d.key;
            nodeOut.call(this);
            applySearchHighlight();
        })
        .on("dblclick", d => { if (d.notes) d3.event.stopPropagation(); });
    items.append("rect").attr("x", -4).attr("y", -4).attr("rx", 4)
        .attr("width", 8).attr("height", d => 8 + (d.span || 0)).attr("fill", tangledColor);
    items.append("text")
        .attr("x", d => d.x === leftX ? -10 : 10)
        .attr("y", d => d.notes ? d.span / 2 + 4 : -5)
        .attr("text-anchor", d => d.x === leftX ? "end" : "start")
        .text(d => d.name)
        .each(function (d) {
            const max = d.notes ? w * 0.19 - 46 : labelWidth - 22;
            if (this.getComputedTextLength() > max) {
                let count = 0;
                const chars = this.getNumberOfChars();
                while (count < chars && this.getSubStringLength(0, count + 1) < max - 12) count++;
                this.textContent = d.name.slice(0, count) + "…";
                if (!d.node) d3.select(this.parentNode).append("title").text(d.name);
            }
            if (d.notes) d3.select(this).append("tspan").text("  " + d.notes.length);
        });
    applySearchHighlight();
}
