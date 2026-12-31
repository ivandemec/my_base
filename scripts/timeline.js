function setupTimeline() {
    const panel = document.getElementById("timeline");
    const play = document.getElementById("timeline-play");
    const speed = document.getElementById("timeline-speed");
    const position = document.getElementById("timeline-position");
    const date = document.getElementById("timeline-date");
    const count = document.getElementById("timeline-count");
    const format = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
    const allNotes = nodes.filter(d => d.type === "note")
        .sort((a, b) => a.timestamp - b.timestamp || d3.ascending(a.id, b.id));
    let notes = [];
    let topicsVisible;
    let timer = null;

    function syncNotes() {
        if (topicsVisible === show.topic) return;
        topicsVisible = show.topic;
        // Keep the same point in time when topic notes enter or leave the timeline.
        const step = position.valueAsNumber;
        const last = step < notes.length ? notes[step - 1] : null;
        notes = show.topic ? allNotes : allNotes.filter(visibleNote);
        position.min = notes.length ? 1 : 0;
        position.max = notes.length;
        position.value = last ? allNotes.slice(0, allNotes.indexOf(last) + 1).filter(visibleNote).length : notes.length;
        play.disabled = speed.disabled = position.disabled = notes.length < 2;
        if (notes.length < 2 || position.valueAsNumber === notes.length) pause();
    }

    function showTime(step) {
        position.value = step;
        date.textContent = step ? format.format(notes[step - 1].timestamp * 1000) : "No notes";
        count.textContent = step + " / " + notes.length + (notes.length === 1 ? " note" : " notes");
        position.setAttribute("aria-valuetext", date.textContent + ", " + count.textContent);
    }

    function seek(step, duration = 0) {
        showTime(step);
        const visible = new Set(notes.slice(0, step));
        if (graphType === "pack") {
            renderPack(visibleGroups(packOrder)[0], visible, duration);
            return;
        }
        if (show.tag && show.topic && step === notes.length && simulation.nodes().length === nodes.length) return;

        if (show.tag) {
            links.forEach(d => {
                if (d.target.type === "tag" && (step === notes.length || visible.has(d.source))) {
                    visible.add(d.target);
                }
            });
        }
        const activeLink = d => visible.has(d.source) && visible.has(d.target);
        node.attr("display", d => visible.has(d) ? null : "none");
        text.attr("display", d => visible.has(d) ? null : "none");
        link.attr("display", d => activeLink(d) ? null : "none");

        // Detach old links before D3 reindexes the remaining nodes.
        const linkForce = simulation.force("link").links([]);
        simulation.nodes(nodes.filter(d => visible.has(d)));
        linkForce.links(links.filter(activeLink));
        if (!panel.hidden) simulation.alpha(Math.max(0.35, simulation.alpha())).restart();
    }

    function pause() {
        clearInterval(timer);
        timer = null;
        play.textContent = "▶ Play";
    }

    function start() {
        clearInterval(timer);
        play.textContent = "⏸ Pause";
        const delay = 250 / Number(speed.value);
        timer = setInterval(function () {
            seek(position.valueAsNumber + 1, delay * 0.8);
            if (position.valueAsNumber === notes.length) pause();
        }, delay);
    }

    play.addEventListener("click", function () {
        if (timer !== null) return pause();
        if (position.valueAsNumber === notes.length) seek(1);
        start();
    });
    speed.addEventListener("change", function () {
        if (timer !== null) start();
    });
    position.addEventListener("input", function () {
        pause();
        seek(position.valueAsNumber);
    });

    return function syncTimeline(reset = false) {
        syncNotes();
        panel.hidden = graphType !== "pack" && LAYOUT_TYPES.includes(graphType);
        if (panel.hidden || reset) pause();
        if (reset) {
            position.value = notes.length;
            speed.value = "1";
        }
        seek(panel.hidden ? notes.length : position.valueAsNumber);
    };
}
