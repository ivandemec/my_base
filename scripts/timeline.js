function setupTimeline() {
    const play = document.getElementById("timeline-play");
    const speed = document.getElementById("timeline-speed");
    const position = document.getElementById("timeline-position");
    const date = document.getElementById("timeline-date");
    const count = document.getElementById("timeline-count");
    const format = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
    const notes = nodes.filter(d => d.type === "note")
        .sort((a, b) => a.timestamp - b.timestamp || d3.ascending(a.id, b.id));
    let timer = null;

    position.min = notes.length ? 1 : 0;
    position.max = notes.length;
    play.disabled = speed.disabled = position.disabled = notes.length < 2;

    function showTime(step) {
        position.value = step;
        date.textContent = step ? format.format(notes[step - 1].timestamp * 1000) : "No notes";
        count.textContent = step + " / " + notes.length + (notes.length === 1 ? " note" : " notes");
        position.setAttribute("aria-valuetext", date.textContent + ", " + count.textContent);
    }
    showTime(notes.length);

    function seek(step) {
        showTime(step);
        const visible = new Set(notes.slice(0, step));
        links.forEach(d => {
            if (d.target.type === "tag" && visible.has(d.source)) visible.add(d.target);
        });
        const activeLink = d => visible.has(d.source) && visible.has(d.target);
        node.attr("display", d => visible.has(d) ? null : "none");
        text.attr("display", d => visible.has(d) ? null : "none");
        link.attr("display", d => activeLink(d) ? null : "none");

        // Detach old links before D3 reindexes the remaining nodes.
        const linkForce = simulation.force("link").links([]);
        simulation.nodes(nodes.filter(d => visible.has(d)));
        linkForce.links(links.filter(activeLink));
        simulation.alpha(Math.max(0.35, simulation.alpha())).restart();
    }

    function pause() {
        clearInterval(timer);
        timer = null;
        play.textContent = "▶ Play";
    }

    function start() {
        clearInterval(timer);
        play.textContent = "⏸ Pause";
        timer = setInterval(function () {
            seek(position.valueAsNumber + 1);
            if (position.valueAsNumber === notes.length) pause();
        }, 250 / Number(speed.value));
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

    return function resetTimeline() {
        pause();
        if (position.valueAsNumber !== notes.length) seek(notes.length);
    };
}
