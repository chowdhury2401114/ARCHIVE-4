const cards = document.getElementById("cards");
const statusBox = document.getElementById("status");
const aiAnswer = document.getElementById("aiAnswer");
const graphArea = document.getElementById("graphArea");

let lastResults = [];

function setStatus(msg) {
  statusBox.innerHTML = msg;
}

function normalizeLocal(item) {
  return {
    title: item.title,
    creator: item.authors.join(", "),
    description: item.description,
    sourceName: "Local Catalog",
    category: item.category,
    type: item.type,
    access: item.access_type,
    url: "api/catalog.json",
    related: item.related_topics || item.tags || []
  };
}

function normalizeOpenLibrary(doc) {
  const cover = doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : "";
  return {
    title: doc.title || "Untitled",
    creator: (doc.author_name || []).slice(0,3).join(", ") || "Unknown author",
    description: `First published: ${doc.first_publish_year || "Unknown"}. Editions: ${doc.edition_count || "Unknown"}.`,
    sourceName: "Open Library",
    category: "Book",
    type: "Book metadata",
    access: "Search / Borrow / Editions",
    url: doc.key ? `https://openlibrary.org${doc.key}` : "https://openlibrary.org",
    cover,
    related: [doc.subject?.[0], doc.subject?.[1], doc.language?.[0]].filter(Boolean)
  };
}

function normalizeGoogleBook(volume) {
  const info = volume.volumeInfo || {};
  return {
    title: info.title || "Untitled",
    creator: (info.authors || []).join(", ") || "Unknown author",
    description: info.description ? stripHtml(info.description).slice(0,260) + "..." : "Google Books metadata result.",
    sourceName: "Google Books",
    category: (info.categories || ["Book"])[0],
    type: "Book metadata / Preview",
    access: info.previewLink ? "Preview available" : "Metadata only",
    url: info.previewLink || info.infoLink || "https://books.google.com",
    cover: info.imageLinks?.thumbnail || "",
    related: [...(info.categories || []), info.publisher, info.publishedDate].filter(Boolean)
  };
}

function normalizeWikipedia(item) {
  return {
    title: item.title,
    creator: "Wikipedia",
    description: item.snippet ? stripHtml(item.snippet) + "..." : "Wikipedia search result.",
    sourceName: "Wikipedia",
    category: "Reference",
    type: "Encyclopedia article",
    access: "Free article",
    url: `https://en.wikipedia.org/?curid=${item.pageid}`,
    related: ["Reference", "Citations", "Encyclopedia"]
  };
}

function normalizeGutenberg(book) {
  return {
    title: book.title || "Untitled",
    creator: (book.authors || []).map(a => a.name).join(", ") || "Unknown author",
    description: `Public-domain ebook. Downloads: ${book.download_count || 0}.`,
    sourceName: "Project Gutenberg / Gutendex",
    category: "Public Domain",
    type: "Ebook",
    access: "Free public-domain text",
    url: book.formats?.["text/html"] || book.formats?.["application/epub+zip"] || `https://www.gutenberg.org/ebooks/${book.id}`,
    related: [...(book.subjects || []).slice(0,3), ...(book.bookshelves || []).slice(0,2)]
  };
}

function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || div.innerText || "";
}

async function searchAll() {
  const q = document.getElementById("searchInput").value.trim();
  if (!q) {
    alert("Please enter a search term.");
    return;
  }

  cards.innerHTML = "";
  lastResults = [];
  setStatus("Searching selected sources...");

  const tasks = [];

  if (document.getElementById("useLocal").checked) tasks.push(searchLocal(q));
  if (document.getElementById("useOpenLibrary").checked) tasks.push(searchOpenLibrary(q));
  if (document.getElementById("useGoogleBooks").checked) tasks.push(searchGoogleBooks(q));
  if (document.getElementById("useWikipedia").checked) tasks.push(searchWikipedia(q));
  if (document.getElementById("useGutenberg").checked) tasks.push(searchGutenberg(q));

  const settled = await Promise.allSettled(tasks);
  const errors = [];

  settled.forEach(result => {
    if (result.status === "fulfilled") {
      lastResults.push(...result.value);
    } else {
      errors.push(result.reason?.message || "Unknown API error");
    }
  });

  renderResults(lastResults);
  renderAI(q, lastResults, errors);
  if (lastResults[0]) showGraph(lastResults[0]);

  setStatus(`Finished. Found ${lastResults.length} results.${errors.length ? "<br>Some APIs failed: " + errors.join("; ") : ""}`);
}

async function searchLocal(q) {
  const lower = q.toLowerCase();
  return seedCatalog.filter(item => {
    const text = [
      item.title, item.authors.join(" "), item.category, item.type,
      item.description, item.tags.join(" "), item.sources.join(" "),
      item.related_topics.join(" ")
    ].join(" ").toLowerCase();
    return text.includes(lower);
  }).map(normalizeLocal);
}

async function searchOpenLibrary(q) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Open Library failed");
  const data = await res.json();
  return (data.docs || []).slice(0,8).map(normalizeOpenLibrary);
}

async function searchGoogleBooks(q) {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Google Books failed");
  const data = await res.json();
  return (data.items || []).slice(0,8).map(normalizeGoogleBook);
}

async function searchWikipedia(q) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*&srlimit=8`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Wikipedia failed");
  const data = await res.json();
  return (data.query?.search || []).slice(0,8).map(normalizeWikipedia);
}

async function searchGutenberg(q) {
  const url = `https://gutendex.com/books/?search=${encodeURIComponent(q)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Gutendex failed");
  const data = await res.json();
  return (data.results || []).slice(0,8).map(normalizeGutenberg);
}

function renderResults(results) {
  cards.innerHTML = "";

  if (!results.length) {
    cards.innerHTML = `<div class="card"><h3>No result found</h3><p>Try a broader search term or disable some source filters.</p></div>`;
    return;
  }

  results.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <span class="badge">${item.category}</span>
      <span class="source">${item.sourceName}</span>
      <h3>${item.title}</h3>
      <p><b>Creator:</b> ${item.creator}</p>
      ${item.cover ? `<img src="${item.cover}" alt="cover" style="max-width:90px;border-radius:8px;margin:8px 0;">` : ""}
      <p>${item.description}</p>
      <p><b>Access:</b> ${item.access}</p>
      <a href="${item.url}" target="_blank">Open source</a><br>
      <button onclick="showGraph(lastResults[${index}])">Show Graph</button>
    `;
    cards.appendChild(card);
  });
}

function renderAI(q, results, errors) {
  if (!results.length) {
    aiAnswer.innerHTML = `<h3>No strong result for "${q}"</h3><p>Try another keyword. The full product should store failed searches as user demand.</p>`;
    return;
  }

  const grouped = {};
  results.forEach(r => {
    grouped[r.sourceName] = (grouped[r.sourceName] || 0) + 1;
  });

  const top = results[0];
  aiAnswer.innerHTML = `
    <h3>Combined answer for "${q}"</h3>
    <p><b>Best visible result:</b> ${top.title} from ${top.sourceName}.</p>
    <p>${top.description}</p>
    <p><b>Where to look legally:</b> Open the listed sources. Prefer official pages, libraries, public-domain texts, previews, or purchase/borrow options.</p>
    <p><b>Results by source:</b> ${Object.entries(grouped).map(([k,v]) => `${k}: ${v}`).join(", ")}.</p>
    ${errors.length ? `<p><b>API warnings:</b> ${errors.join("; ")}</p>` : ""}
  `;
}

function showGraph(item) {
  graphArea.innerHTML = "";
  const main = document.createElement("div");
  main.className = "node main";
  main.textContent = item.title;
  graphArea.appendChild(main);

  const rels = item.related?.length ? item.related : [item.creator, item.category, item.sourceName];
  rels.slice(0,10).forEach(r => {
    const node = document.createElement("div");
    node.className = "node";
    node.textContent = r;
    node.onclick = () => {
      document.getElementById("searchInput").value = r;
      searchAll();
    };
    graphArea.appendChild(node);
  });
}

renderResults(seedCatalog.map(normalizeLocal));
renderAI("seed catalog", seedCatalog.map(normalizeLocal), []);
showGraph(normalizeLocal(seedCatalog[0]));
