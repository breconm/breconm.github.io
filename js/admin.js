/* ============================================================
   admin.js: log in, publish posts, manage non-GitHub projects,
   approve or delete notes and comments.
   ============================================================ */
(function () {
  "use strict";
  const { $, el, toast, getSupabase, PALETTE } = window.UI;
  const show = (id, on) => $(id).classList.toggle("hide", !on);

  const sb = getSupabase();
  if (!sb) {
    $("#status").textContent = "Supabase isn't connected yet. Fill in js/config.js (launch guide, Step 8), then reload.";
    return;
  }
  const fmt = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const btn = (label, onclick) => el("button", { class: "ghost", type: "button", text: label, onclick });

  async function setLoggedIn(session) {
    const yes = !!session;
    show("#loginPanel", !yes);
    show("#desk", yes);
    show("#logout", yes);
    $("#status").textContent = yes ? "Logged in as " + session.user.email + "." : "Log in to write posts and approve notes.";
    if (yes) refresh();
  }

  async function refresh() {
    const [{ data: posts }, { data: notes }, { data: comments }, { data: projects }] = await Promise.all([
      sb.from("posts").select("id, title, created_at").order("created_at", { ascending: false }),
      sb.from("wall_notes").select("*").order("created_at", { ascending: false }),
      sb.from("post_comments").select("id, name, message, created_at, posts(title)").order("created_at", { ascending: false }).limit(50),
      sb.from("projects").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true })
    ]);

    projectCache = projects || [];
    $("#projectList").replaceChildren(...(projectCache.length ? projectCache.map((p) => el("div", { class: "row" },
      el("div", {}, el("b", { text: p.title }), el("span", { class: "muted", text: " · " + (p.status || "Project") + " · order " + p.sort_order })),
      el("div", { class: "actions" }, btn("Edit", () => editProject(p)), btn("Delete", () => remove("projects", p.id, "this project")))))
      : [el("p", { class: "muted", text: "No projects yet. GitHub projects tagged \"portfolio\" appear on the site by themselves." })]));

    show("#ideas", !(posts || []).length);
    $("#postList").replaceChildren(...((posts || []).length ? posts.map((p) => el("div", { class: "row" },
      el("div", {}, el("b", { text: p.title }), el("div", { class: "muted", text: fmt(p.created_at) })),
      el("div", { class: "actions" }, btn("Delete", () => remove("posts", p.id, "this post and its comments")))))
      : [el("p", { class: "muted", text: "No posts yet." })]));

    const pending = (notes || []).filter((n) => !n.approved), approved = (notes || []).filter((n) => n.approved);
    const noteRow = (n) => el("div", { class: "row" },
      el("div", {}, el("b", { text: n.name }), el("span", { class: "muted", text: " · " + (n.relation || "Visitor") + " · " + fmt(n.created_at) }), el("p", { text: n.message, style: "margin:6px 0 0" })),
      el("div", { class: "actions" },
        n.approved ? btn("Hide", () => setApproved(n.id, false)) : btn("Approve", () => setApproved(n.id, true)),
        btn("Delete", () => remove("wall_notes", n.id, "this note"))));
    $("#pendingNotes").replaceChildren(...(pending.length ? pending.map(noteRow) : [el("p", { class: "muted", text: "Nothing waiting." })]));
    $("#approvedNotes").replaceChildren(...(approved.length ? approved.map(noteRow) : [el("p", { class: "muted", text: "No approved notes yet." })]));

    $("#commentList").replaceChildren(...((comments || []).length ? comments.map((c) => el("div", { class: "row" },
      el("div", {}, el("b", { text: c.name }), el("span", { class: "muted", text: " on “" + ((c.posts && c.posts.title) || "a post") + "” · " + fmt(c.created_at) }), el("p", { text: c.message, style: "margin:6px 0 0" })),
      el("div", { class: "actions" }, btn("Delete", () => remove("post_comments", c.id, "this comment")))))
      : [el("p", { class: "muted", text: "No comments yet." })]));
  }

  /* ---------- projects that aren't on GitHub ---------- */
  let projectCache = [], editingId = null;
  const colorSel = $("#pColor");
  Object.keys(PALETTE).forEach((k) => colorSel.append(el("option", { value: k, text: k.charAt(0).toUpperCase() + k.slice(1) })));

  function editProject(p) {
    editingId = p.id;
    $("#pTitle").value = p.title; $("#pDesc").value = p.description; $("#pStatus").value = p.status || "";
    $("#pStack").value = p.stack || ""; $("#pUrl").value = p.url || ""; $("#pColor").value = p.color || "blue";
    $("#pOrder").value = p.sort_order;
    $("#pSave").textContent = "Save changes"; show("#pCancel", true);
    $("#projectForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function resetProjectForm() {
    editingId = null; $("#projectForm").reset(); $("#pOrder").value = 10;
    $("#pSave").textContent = "Add project"; show("#pCancel", false);
  }
  $("#pCancel").addEventListener("click", resetProjectForm);
  $("#projectForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const row = {
      title: $("#pTitle").value.trim(), description: $("#pDesc").value.trim(), status: $("#pStatus").value.trim(),
      stack: $("#pStack").value.trim(), url: $("#pUrl").value.trim(), color: $("#pColor").value,
      sort_order: parseInt($("#pOrder").value, 10) || 10
    };
    if (!row.title || !row.description) { toast("A project needs a title and a description."); return; }
    if (row.url && !/^https?:\/\//i.test(row.url)) { toast("Links must start with https://"); return; }
    const q = editingId ? sb.from("projects").update(row).eq("id", editingId) : sb.from("projects").insert(row);
    const { error } = await q;
    if (error) { toast("Couldn't save: " + error.message); return; }
    toast(editingId ? "Project updated. It's live on your site." : "Project added. It's live on your site.");
    resetProjectForm();
    refresh();
  });

  async function setApproved(id, value) {
    const { error } = await sb.from("wall_notes").update({ approved: value }).eq("id", id);
    toast(error ? "Couldn't update that note." : value ? "Note approved. It's live on your site." : "Note hidden.");
    refresh();
  }

  async function remove(table, id, what) {
    if (!confirm("Delete " + what + "? This can't be undone.")) return;
    const { error } = await sb.from(table).delete().eq("id", id);
    toast(error ? "Couldn't delete that." : "Deleted.");
    refresh();
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { data, error } = await sb.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#pw").value });
    if (error) { toast("Login failed: check your email and password."); return; }
    $("#pw").value = "";
    setLoggedIn(data.session);
  });

  $("#logout").addEventListener("click", async () => { await sb.auth.signOut(); setLoggedIn(null); });

  $("#postForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = $("#title").value.trim(), body = $("#body").value.trim();
    if (!title || !body) { toast("A post needs a title and some text."); return; }
    const tags = $("#tags").value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 6);
    const { error } = await sb.from("posts").insert({ title, body, tags });
    if (error) { toast("Couldn't publish: " + error.message); return; }
    $("#postForm").reset();
    toast("Published. It's live on your site.");
    refresh();
  });

  sb.auth.getSession().then(({ data }) => setLoggedIn(data.session));
})();
