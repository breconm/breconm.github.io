/* ============================================================
   main.js: page behavior (menu, rotating phrase, skills, projects, repos).
   Look for "EDIT" to find the lists you can change.

   PROJECTS FILL THEMSELVES IN from two places:
     1. GitHub: every public repo with the topic "portfolio" (launch guide, Step 10).
     2. admin.html: projects that aren't on GitHub, stored in Supabase.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- small helpers, shared with data.js and admin.js ---------- */
  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    kids.flat().forEach((c) => c != null && n.append(c));
    return n;
  };
  const toast = (msg) => {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 3200);
  };

  /* One shared Supabase connection (null until js/config.js is filled in) */
  const cfg = window.SITE_CONFIG || {};
  const supaReady = /^https:\/\/.+\.supabase\.co/.test(cfg.SUPABASE_URL || "") && !/YOUR-/.test(cfg.SUPABASE_URL + cfg.SUPABASE_PUBLISHABLE_KEY);
  let client;
  const getSupabase = () => {
    if (client === undefined) client = supaReady && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY) : null;
    return client;
  };

  /* Card colors. admin.html offers these names in its color menu. */
  const PALETTE = {
    blue: ["#1434F0", "#A9B9FF"], teal: ["#0E7490", "#8EDCEE"], orange: ["#D9580F", "#FFC79E"],
    purple: ["#5B2FD6", "#C7B6FF"], green: ["#0F8C6B", "#9FE3CB"], coral: ["#C2410C", "#FFB59E"], charcoal: ["#23242C", "#8D8F9C"]
  };
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "");
  window.UI = { $, el, toast, getSupabase, PALETTE, safeUrl };

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!$("#workList")) return; // admin.html only needs the helpers above

  /* ---------- menu ---------- */
  const nav = $("#nav"), burger = $("#burger");
  if (nav && burger) {
    const setMenu = (open) => {
      nav.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) setMenu(false); });
    document.querySelectorAll("[data-go]").forEach((b) =>
      b.addEventListener("click", () => {
        setMenu(false);
        const t = document.getElementById(b.dataset.go);
        if (t) t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      })
    );
  }

  /* ---------- EDIT: rotating phrase under your name ---------- */
  const words = ["solving their problems.", "designing simpler tools.", "turning data into answers.", "making tech feel human."];
  const rot = $("#rot");
  if (rot && !reduce) {
    let i = 0;
    setInterval(() => {
      rot.classList.add("out");
      setTimeout(() => { i = (i + 1) % words.length; rot.textContent = words[i]; rot.classList.remove("out"); }, 400);
    }, 3000);
  }

  /* ---------- EDIT: skills chips ---------- */
  const chips = (id, list) => { const box = $(id); if (box) list.forEach((t) => box.append(el("span", { text: t }))); };
  chips("#toolbox", ["Python", "GitHub", "Excel", "Word", "PowerPoint", "TeamDynamix", "Windows Administration", "Ticketing"]);
  chips("#strengths", ["Customer service", "Troubleshooting", "Data analysis & reporting", "Project management", "Team collaboration", "Communication"]);
  chips("#langs", ["English", "Setswana", "isiZulu", "French (basic)", "Korean (basic)"]);

  /* ---------- contact email (set it in js/config.js) ---------- */
  if (cfg.CONTACT_EMAIL && $("#emailLink")) {
    $("#emailLink").href = "mailto:" + cfg.CONTACT_EMAIL;
    $("#emailText").textContent = cfg.CONTACT_EMAIL;
  }

  /* ============================================================
     PROJECTS
     ============================================================ */
  const GITHUB_USER = "breconm";      // EDIT if your GitHub username changes
  const PORTFOLIO_TOPIC = "portfolio"; // repos with this topic appear in Projects

  // Status labels you can set on a repo by adding one of these topics
  const STATUS_TOPICS = { "in-progress": "In progress", "mvp": "MVP", "complete": "Complete", "research": "Research", "prototype": "Prototype" };

  // EDIT (only until Supabase is connected): projects that aren't on GitHub.
  // After Step 8, manage these on admin.html instead.
  const MANUAL_PROJECTS = [
    { title: "Honors in Action", description: "Leading Phi Theta Kappa's research into how time scarcity affects students' use of green spaces and their mental health, from research question to campus event.", status: "Research", stack: "Team research", color: "green", url: "" },
    { title: "Transfer Tracker", description: "A Python tracker for transfer applications to eight Michigan Information Science programs. Next: saving to file, per-school checklists and export.", status: "Python", stack: "Python", color: "purple", url: "" },
    { title: "Home Lab", description: "Turning an old laptop into a home lab to practice the systems and security skills I'm learning in class.", status: "In progress", stack: "Hardware · security", color: "charcoal", url: "" }
  ];

  // Shown only if GitHub can't be reached, or no repo has the "portfolio" topic yet
  const FALLBACK_GITHUB_PROJECTS = [
    { title: "SideStarter", description: "A community-first web and mobile app that helps young people and first-time earners find small local gigs and start their first income, even with poor connectivity.", status: "In progress", stack: "React · Firebase", color: "teal", url: "https://github.com/breconm/SideStarter", go: "Code" },
    { title: "SORTed", description: "A minimalist shopping list app that groups items by category and store. The front-end MVP is built; saving lists is next.", status: "MVP", stack: "React · Vite", color: "orange", url: "https://github.com/breconm/SORTed", go: "Code" }
  ];
  const FALLBACK_REPOS = [
    ["SORTed", "Minimalist shopping list app grouped by category and store", "JavaScript"],
    ["SideStarter", "Helping first-time earners find small local gigs", "JavaScript"],
    ["Java-Programming-Build-a-Recommendation-System", "Duke University / Coursera Java capstone", "Java"],
    ["palCheck", "Tells you whether a word is a palindrome", "CSS"],
    ["RomanNumConv", "Roman numeral converter", "CSS"],
    ["breconm", "My GitHub profile page", "HTML"]
  ];

  const colorFor = (name) => {
    const keys = Object.keys(PALETTE);
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return keys[h % keys.length];
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const monthYear = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", year: "numeric" });

  // Turn a GitHub repo into a project card
  const fromRepo = (r) => {
    const topics = r.topics || [];
    const statusTopic = topics.find((t) => STATUS_TOPICS[t]);
    const extra = topics.filter((t) => t !== PORTFOLIO_TOPIC && !STATUS_TOPICS[t]).slice(0, 2).map(cap);
    const stack = [r.language, ...extra].filter(Boolean).join(" · ");
    return {
      title: r.name.replace(/[-_]+/g, " "),
      description: r.description || "No description yet.",
      status: statusTopic ? STATUS_TOPICS[statusTopic] : (r.language || "Project"),
      stack: [stack, "updated " + monthYear(r.pushed_at)].filter(Boolean).join(" · "),
      color: colorFor(r.name),
      url: safeUrl(r.homepage) || r.html_url,
      go: safeUrl(r.homepage) ? "Live demo" : "Code"
    };
  };

  function renderProjects(list) {
    const box = $("#workList");
    box.replaceChildren(...list.map((p) => {
      const g = PALETTE[p.color] || PALETTE.blue;
      const url = safeUrl(p.url);
      const attrs = url ? { class: "proj", href: url, target: "_blank", rel: "noopener" } : { class: "proj" };
      return el(url ? "a" : "div", { ...attrs, style: `--g1:${g[0]};--g2:${g[1]}` },
        el("div", { class: "shot" },
          el("span", { class: "status", text: p.status || "Project" }),
          el("div", { class: "screen" }, el("div", { class: "dots" }, el("i"), el("i"), el("i")), el("b", { text: p.title }), el("div", { class: "ln" }), el("div", { class: "ln s" }), el("div", { class: "btnm" })),
          el("div", { class: "base" })),
        el("h3", { text: p.title }),
        el("p", { text: p.description }),
        el("div", { class: "foot" }, el("span", { text: p.stack || "" }), url ? el("span", { text: (p.go || "Open") + " ↗" }) : null));
    }));
  }

  const langColors = { HTML: "#E34C26", CSS: "#663399", JavaScript: "#E8C81E", TypeScript: "#3178C6", Python: "#3572A5", Java: "#B07219", Shell: "#89E051" };
  function renderRepos(rows, total) {
    const box = $("#repos");
    if (!box) return;
    if (total != null && $("#repoCount")) $("#repoCount").textContent = total + (total === 1 ? " public repository" : " public repositories");
    box.replaceChildren(...rows.map(([n, d, l]) =>
      el("a", { class: "repo", href: "https://github.com/" + GITHUB_USER + "/" + n, target: "_blank", rel: "noopener" },
        el("b", { text: n }), el("span", { text: d || "No description yet." }),
        el("small", {}, el("i", { class: "dot", style: `background:${langColors[l] || "#999"}` }), l || "Other"))));
  }

  // GitHub allows about 60 requests an hour per visitor without a login,
  // so the answer is kept in the visitor's browser for 1 hour.
  async function fetchRepos() {
    const KEY = "gh-repos-" + GITHUB_USER, HOUR = 3600 * 1000;
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (cached && Date.now() - cached.time < HOUR) return cached.repos;
    try {
      const res = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed`, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error("GitHub " + res.status);
      const repos = (await res.json()).map((r) => ({
        name: r.name, description: r.description, language: r.language, topics: r.topics, homepage: r.homepage,
        html_url: r.html_url, pushed_at: r.pushed_at, fork: r.fork
      }));
      try { localStorage.setItem(KEY, JSON.stringify({ time: Date.now(), repos })); } catch (e) {}
      return repos;
    } catch (e) {
      return cached ? cached.repos : null; // an older copy beats nothing
    }
  }

  async function fetchManualProjects() {
    const sb = getSupabase();
    if (!sb) return MANUAL_PROJECTS;
    const { data, error } = await sb.from("projects").select("title, description, status, stack, url, color")
      .order("sort_order", { ascending: true }).order("created_at", { ascending: true });
    return error || !data ? MANUAL_PROJECTS : data;
  }

  async function loadProjects() {
    // Show the saved lists at once, then swap in live data
    renderProjects([...MANUAL_PROJECTS, ...FALLBACK_GITHUB_PROJECTS]);
    renderRepos(FALLBACK_REPOS);
    const [repos, manual] = await Promise.all([fetchRepos(), fetchManualProjects()]);
    let fromGitHub = FALLBACK_GITHUB_PROJECTS;
    if (repos) {
      const tagged = repos.filter((r) => !r.fork && (r.topics || []).includes(PORTFOLIO_TOPIC)).map(fromRepo);
      if (tagged.length) fromGitHub = tagged;
      renderRepos(repos.filter((r) => !r.fork).slice(0, 6).map((r) => [r.name, r.description, r.language]), repos.length);
    }
    renderProjects([...manual, ...fromGitHub]);
  }
  loadProjects();
})();
