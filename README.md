# MyBase — Obsidian Vault Graph & Wiki

MyBase is a Flask web app for visualizing and browsing an
[Obsidian](https://obsidian.md/) vault as a linked knowledge graph. It walks
every `.md` file, extracts
`[[wikilinks]]`, Markdown links and embeds to build edges, collects tags (from
YAML frontmatter and inline `#tags`), and reads node colors from your Obsidian
`.obsidian/graph.json` color groups.

## Requirements

- Python 3.8+
- Dependencies from `requirements.txt`:

```bash
pip install -r requirements.txt
```

`flask`, `markdown`, and `pymdown-extensions` power the web app and Markdown
rendering.
`nh3` sanitizes the rendered Markdown HTML before it reaches the browser. It
restricts note content to an allowlist of HTML tags and attributes and only
allows `http`, `https`, and `mailto` link schemes. This prevents unsafe HTML
and JavaScript in notes from running as cross-site scripting (XSS).

## Features

`app.py`

A Flask app that serves your vault as a browsable wiki:

- The landing page (`/`) renders the interactive D3 graph.
- **Tangled tree** shows each note once, with bundled lines for all its topics
  and tags. **By Topic** puts topics on the left and tags on the right.
  **By Tag** reverses the columns and sorts notes by tag. Hover a label to
  trace its connections. Click a topic or tag to keep its branch highlighted.
  Click it again to clear the highlight, or click another group to switch branches.
  Clicking a note still opens it. Scroll to browse, drag to pan, or Ctrl+scroll to zoom.
  The layout is inspired by [Matteo Abrate's tangled tree](https://observablehq.com/@nitaku/tangled-tree-visualization-ii).
- The **Toolbar** sidebar opens by default with topic and tag color pickers. Type
  in **Filter topics and tags** to narrow both lists as you type. Hover over a
  topic or tag to highlight its related notes in the graph. Click names to keep
  several groups highlighted together. Click a selected name again to deselect it.
  **Reset graph** clears selections, pinned branches, search and filters, stops
  playback, and restores the current layout's initial view and full timeline.
  Saved colors and preferences are unchanged. In the two force-directed layouts,
  the toolbar also shows graph force sliders. Use the
  **Toolbar** button to hide or reopen it.
  Use **Topics** and **Tags** to show or hide each category and its connections.
  Hiding topics removes notes referenced by the `Topics` property, not the notes
  that reference them. Grouped layouts use the remaining category, or show
  ungrouped notes when both are off. Treemap only shows notes, so only the
  **Topics** toggle applies. Choices are saved per vault in your browser.
- In **Force-directed**, **Disjoint force-directed** and **Circle packing**, the
  **Timeline** starts at the full vault. Press **Play** to reveal notes oldest first, change **Speed**
  during playback, or drag the slider to pause and inspect a step. Each step adds
  one note, its tags and any links whose endpoints are now visible. Circle packing
  regroups the visible notes by topic or tag. Switching between these three layouts
  keeps your place. Dates come
  from ISO `created`, `created_at`, `creation date` or `date created` frontmatter,
  falling back to file modification time. Ties are ordered by filename. This
  replays current connections, not historical edits or deletions.
- Hovering a node shows a live preview of the note.
- Clicking a node opens the note (`/note/<id>`) with its Markdown rendered,
  including fenced code, tables, footnotes and internal `[[wikilinks]]` rewritten
  to working links.

## Usage

```bash
python app.py
```

Then open http://127.0.0.1:5000 in your browser.

Outside a text field or editor, press `n` for **New note** or `/` to search
note titles and text. When viewing a note, press `e` to edit it.
Press `Esc` in search to clear the query and close the
results. In the editor, new notes and search results open in a separate tab
so your draft stays open.

When creating or editing a note, press `Ctrl+Enter` to save or `Esc` to
cancel without saving. If a suggestion menu is open, `Esc` dismisses it first.

By default the app serves the `Random thoughts` folder in the project root.
Click **Open vault** in the graph toolbar and choose another directory in the
native Windows, macOS, or Linux folder picker to switch vaults while the app is
running. You can also choose the startup vault with the `VAULT_DIR` environment
variable:

```bash
VAULT_DIR=/path/to/your/vault python app.py
```

## Routes

| Route | Description |
| --- | --- |
| `/` | Interactive graph landing page. |
| `/vault` | Selects and loads an existing vault directory. |
| `/note/<id>` | Rendered note view. |
| `/api/preview/<id>` | JSON preview snippet used for hover cards. |
| `/reload` | Re-parses the vault without restarting the server. |
