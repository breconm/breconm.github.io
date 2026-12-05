/* ============================================================
   data.js: the blog ("Writing") and the Kind words wall.
   Everything is stored in Supabase. Settings are in js/config.js.
   You write posts and approve notes on admin.html.
   ============================================================ */
(function () {
  "use strict";
  const { $, el, toast, getSupabase } = window.UI;
  const sb = getSupabase();

  const fmt = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const ago = (t) => {
    const s = (Date.now() - new Date(t).getTime()) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    const d = Math.floor(s / 86400);
    return d < 30 ? d + "d ago" : fmt(t);
  };

  let posts = [];
  let openPostId = null;

  /* ---------- blog ---------- */
  async function loadPosts() {
    const box = $("#posts"), mode = $("#blogMode");
    if (!sb) {
      mode.textContent = "";
      box.replaceChildren(el("div", { class: "empty", text: "First posts are on the way. Check back soon." }));
      return;
    }
    const { data, error } = await sb.from("posts")
      .select("id, title, body, tags, created_at, post_comments(count)")
      .order("created_at", { ascending: false });
    if (error) { mode.textContent = "Posts can't be loaded right now."; return; }
    posts = data || [];
    mode.textContent = posts.length ? posts.length + (posts.length === 1 ? " post" : " posts") : "";
    if (!posts.length) {
      box.replaceChildren(el("div", { class: "empty", text: "First posts are on the way. Check back soon." }));
      return;
    }
    box.replaceChildren(...posts.map((p) => {
      const n = (p.post_comments && p.post_comments[0] && p.post_comments[0].count) || 0;
      const first = String(p.body || "").split(/\n\s*\n/)[0];
      return el("button", { class: "post", type: "button", onclick: () => openPost(p.id) },
        el("span", { class: "d", text: fmt(p.created_at) }),
        el("div", {}, el("h3", { text: p.title }), el("p", { text: first.length > 150 ? first.slice(0, 147) + "…" : first })),
        el("span", { class: "n", text: n + (n === 1 ? " comment" : " comments") }));
    }));
  }

  async function openPost(id) {
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    openPostId = id;
    $("#pTitle").textContent = p.title;
    $("#pDate").textContent = fmt(p.created_at);
    $("#pTags").replaceChildren(...(p.tags || []).map((t) => el("span", { text: "#" + t })));
    $("#pBody").replaceChildren(...String(p.body || "").split(/\n\s*\n/).map((par) => el("p", { text: par })));
    await loadComments();
    const d = $("#postDlg");
    if (!d.open) d.showModal();
  }

  async function loadComments() {
    const { data } = await sb.from("post_comments").select("id, name, message, created_at")
      .eq("post_id", openPostId).order("created_at", { ascending: true });
    const cs = data || [];
    $("#pCount").textContent = cs.length + (cs.length === 1 ? " comment" : " comments");
    $("#pCmts").replaceChildren(...cs.map((c) => el("div", { class: "cmt" },
      el("b", { text: c.name }), el("span", { class: "muted", text: "  " + ago(c.created_at) }), el("p", { text: c.message }))));
  }

  $("#cForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#cName").value.trim(), message = $("#cMsg").value.trim();
    if (!name || !message) { toast("Add your name and a comment first."); return; }
    const { error } = await sb.from("post_comments").insert({ post_id: openPostId, name, message });
    if (error) { toast("Couldn't post that comment. Please try again."); return; }
    $("#cMsg").value = "";
    await loadComments();
    loadPosts();
  });

  /* ---------- Kind words wall ---------- */
  async function loadNotes() {
    const box = $("#notes");
    const empty = () => box.replaceChildren(el("div", { class: "note" },
      el("span", { class: "q", "aria-hidden": "true", text: "“" }),
      el("p", { class: "muted", text: "No notes yet. If we've worked or studied together, be the first." })));
    if (!sb) return empty();
    const { data, error } = await sb.from("wall_notes").select("id, name, relation, message, created_at")
      .eq("approved", true).order("created_at", { ascending: false });
    if (error || !data || !data.length) return empty();
    box.replaceChildren(...data.map((w) => el("figure", { class: "note" },
      el("span", { class: "q", "aria-hidden": "true", text: "“" }),
      el("p", { text: w.message }),
      el("div", { class: "who" }, w.name, el("span", { text: " · " + (w.relation || "Visitor") + " · " + ago(w.created_at) })))));
  }

  $("#wallForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#wName").value.trim(), message = $("#wMsg").value.trim();
    if (!name || !message) { toast("Add your name and a note first."); return; }
    if (!sb) { toast("Notes open soon. Thanks for stopping by!"); return; }
    const { error } = await sb.from("wall_notes").insert({ name, relation: $("#wRel").value, message });
    if (error) { toast("Couldn't send your note. Please try again."); return; }
    $("#wallForm").reset();
    toast("Thanks! Your note will appear once Brecon approves it.");
  });

  /* ---------- dialogs ---------- */
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));

  loadPosts();
  loadNotes();
})();
