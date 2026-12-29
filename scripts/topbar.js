(function () {
    const newNote = document.getElementById("new-note");
    const search = document.getElementById("search");
    const searchPanel = document.getElementById("search-panel");
    const searchSummary = document.getElementById("search-summary");
    const searchResults = document.getElementById("search-results");
    let searchTimer;
    let searchToken = 0;

    document.getElementById("theme-toggle").addEventListener("click", function () {
        const root = document.documentElement;
        root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
        localStorage.setItem("vault-theme", root.dataset.theme);
    });

    document.addEventListener("keydown", function (event) {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === "Escape" && (event.target === search || searchPanel.contains(event.target))) {
            event.preventDefault();
            search.value = "";
            search.dispatchEvent(new Event("input"));
            search.blur();
            return;
        }
        if (event.target.isContentEditable ||
            (event.target instanceof Element && event.target.matches("input, textarea, select"))) return;
        const key = event.key.toLowerCase();
        if (!event.shiftKey && (key === "n" || key === "e")) {
            const action = key === "n" ? newNote : document.getElementById("edit-note");
            if (!action) return;
            event.preventDefault();
            if (!event.repeat) action.click();
        } else if (event.key === "/") {
            event.preventDefault();
            search.focus();
            search.select();
        }
    });

    function highlightedText(text, query) {
        const fragment = document.createDocumentFragment();
        const lowerText = text.toLocaleLowerCase();
        const lowerQuery = query.toLocaleLowerCase();
        let cursor = 0;
        let index;
        while ((index = lowerText.indexOf(lowerQuery, cursor)) !== -1) {
            fragment.appendChild(document.createTextNode(text.slice(cursor, index)));
            const mark = document.createElement("mark");
            mark.textContent = text.slice(index, index + query.length);
            fragment.appendChild(mark);
            cursor = index + query.length;
        }
        fragment.appendChild(document.createTextNode(text.slice(cursor)));
        return fragment;
    }

    function renderSearchResults(results, query) {
        searchResults.replaceChildren();
        searchSummary.textContent = results.length + (results.length === 1 ? " note" : " notes");
        if (!results.length) {
            const empty = document.createElement("div");
            empty.className = "search-empty";
            empty.textContent = "No matching notes";
            searchResults.appendChild(empty);
            return;
        }

        results.forEach(function (result) {
            const item = document.createElement("a");
            item.className = "search-result";
            item.href = result.url;
            item.target = newNote.target;
            item.rel = newNote.rel;
            const title = document.createElement("div");
            title.className = "search-result-title";
            title.appendChild(highlightedText(result.title, query));
            if (result.match_count) {
                const count = document.createElement("span");
                count.className = "search-result-count";
                count.textContent = result.match_count + (result.match_count === 1 ? " match" : " matches");
                title.appendChild(count);
            }
            item.appendChild(title);
            result.snippets.forEach(function (snippet) {
                const context = document.createElement("p");
                context.className = "search-result-snippet";
                context.appendChild(highlightedText(snippet.text, query));
                item.appendChild(context);
            });
            searchResults.appendChild(item);
        });
    }

    search.addEventListener("input", function () {
        clearTimeout(searchTimer);
        const query = search.value.trim();
        const token = ++searchToken;
        searchPanel.classList.toggle("visible", !!query);
        searchPanel.inert = !query;
        search.setAttribute("aria-expanded", String(!!query));
        searchResults.replaceChildren();
        if (!query) return;

        searchSummary.textContent = "Searching…";
        searchTimer = setTimeout(function () {
            fetch("/api/search?q=" + encodeURIComponent(query))
                .then(response => response.ok ? response.json() : Promise.reject())
                .then(data => {
                    if (token === searchToken) renderSearchResults(data.results, query);
                })
                .catch(() => {
                    if (token !== searchToken) return;
                    searchSummary.textContent = "Search unavailable";
                    searchResults.replaceChildren();
                });
        }, 180);
    });
})();
