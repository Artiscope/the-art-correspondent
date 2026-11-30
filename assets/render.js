/* A site built with Artiscope Digital Home from The Art Correspondent template:
   a quiet, text-led magazine. Draws every page from the site's data.
   Used twice: by tools/build.mjs to write the published pages, and by the page
   editor in Artiscope Digital Home to redraw a page as it is edited.
   The site's details are in data/content.json, its pages and their sections in
   data/pages.json, and the colours and typefaces in data/theme.json. Besides the
   sections every site offers, this design has six of its own: Page opening, Lead
   photograph, Latest stories, Read by subject, Feature band and Page text. */
(function (root) {
  "use strict";

  // ----- small helpers -----
  function esc(v) { return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"); }
  // words typed in the console: shown as written, never as markup
  function txt(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function get(o, k, d) { return o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined && o[k] !== null ? o[k] : d; }
  // an address typed in the console: a page of this site, or a full address
  function addrOk(h) { return /^(\.\/$|#|\/|[a-z0-9-]+\/|https?:\/\/|mailto:)/i.test(String(h || "")); }
  function hrefOf(h) { h = String(h || ""); return /^(https?:|mailto:|\/)/i.test(h) ? h : "@@" + h; }
  // the site's own web address, always ending in a slash
  function addressOf(D) { var a = String(((D || {}).site || {}).address || ""); return /^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._\/-]*)?$/.test(a) ? a.replace(/\/*$/, "/") : "https://example.org/"; }

  // The data file as one object, the same shape Artiscope Digital Home edits.
  // Where stories and subjects live on the site: stories/<name>/ and subjects/<name>/.
  var P = { articles: "stories", artists: "subjects" };
  function fromFiles(content) {
    var c = JSON.parse(JSON.stringify(content || {})), s = c.site || {};
    return { site: { email: String(s.email || ""), address: String(s.address || ""), indexed: s.indexed === true, mark: String(s.mark || ""), icons: String(s.icons || ""), share: String(s.share || "") },
      articles: Array.isArray(c.articles) ? c.articles : [], artists: Array.isArray(c.artists) ? c.artists : [],
      forward: c.forward && typeof c.forward === "object" && !Array.isArray(c.forward) ? c.forward : {} };
  }

  function Site(D, PAGES, THEME, opts) {
    opts = opts || {};
    D = D || {}; PAGES = PAGES || { shared: {}, pages: {} };
    // The fixed words of the design. Edit default text in Artiscope Digital Home keeps changed ones in the
    // page list file under "words"; any word not changed keeps the site's own, written beside each W().
    var WORDS = PAGES.words && typeof PAGES.words === "object" ? PAGES.words : {};
    function Wt(key, dflt) { return typeof WORDS[key] === "string" && WORDS[key].trim() ? WORDS[key] : dflt; }
    function W(key, dflt, slots) {
      var t = txt(Wt(key, dflt)).replace(/"/g, "&quot;");
      Object.keys(slots || {}).forEach(function (k) { t = t.split("{" + k + "}").join(slots[k]); });
      return t;
    }
    function wordsTag() { return Object.keys(WORDS).length ? '<script type="application/json" id="adh-words">' + JSON.stringify(WORDS).replace(/</g, "\\u003c") + '</script>\n' : ""; }
    var SITE = D.site || {}, SITE_URL = addressOf(D), MAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(SITE.email || "") ? SITE.email : "info@artiscope.co.uk";
    // Social media addresses chosen in the theme; nothing is shown until one is filled in.
    function socialHtml() {
      var all = opts.social && typeof opts.social === "object" ? opts.social : {}, out = Object.keys(all).map(function (k) { return all[k]; }).filter(function (x) { return x && /^https:\/\/[^\s<>"']+$/.test(x.href || ""); });
      return out.length ? '<nav class="foot-social" aria-label="' + W("sr.social", "Social media") + '">' + out.map(function (x) { return '<a href="' + esc(x.href) + '" rel="noopener">' + esc(x.label) + '</a>'; }).join("") + '</nav>\n' : "";
    }
    function iconOk() { return typeof opts.favicon === "string" && /^assets\/images\/[A-Za-z0-9._-]{1,120}\.(png|jpe?g|svg|ico)$/.test(opts.favicon); }

    function shared(key) { var part = (PAGES.shared || {})[key] || {}; return [part.settings || {}, get(part, "visible", true) !== false]; }
    function hd() { return shared("header")[0]; }
    function NAME() { return get(hd(), "name", "") || "[Site name]"; }
    // The menu: the links chosen in the console, and nothing added by itself.
    function navLinks() {
      var out = (get(hd(), "links", []) || []).filter(function (l) { return Array.isArray(l) && l[0]; });
      var has = function (a) { return out.some(function (l) { return String(l[1] || "").replace(/^\.?\//, "").replace(/index\.html$/, "") === a; }); };
      return out;
    }
    // ----- articles and artists: the ones visitors can see, newest article first -----
    var stamp = function (a) { var t = Date.parse(String(a.date || "")); return isNaN(t) ? -Infinity : t; };
    var ARTICLES = (D.articles || []).filter(function (a) { return a && a.slug && a.hidden !== true; }).map(function (a, i) { return { a: a, i: i }; })
      .sort(function (x, y) { return stamp(y.a) - stamp(x.a) || x.i - y.i; }).map(function (x) { return x.a; });
    var ARTISTS = (D.artists || []).filter(function (x) { return x && x.slug && x.hidden !== true; });
    function articleOf(slug) { return (D.articles || []).find(function (a) { return a.slug === slug; }) || null; }
    function artistOf(slug) { return (D.artists || []).find(function (a) { return a.slug === slug; }) || null; }
    // A list page is drawn by the site unless a page of the console already uses its address.
    function listOn(k) { return !Object.keys(PAGES.pages || {}).some(function (x) { return PAGES.pages[x].path === P[k] + "/index.html"; }); }
    // where every story is listed: the site's own list, or a page of the console at the same address
    function storiesHref() { return "@@" + P.articles + "/"; }
    function listWords(k) {
      var l = ((PAGES.lists || {})[k]) || {}, h = Array.isArray(l.heading) ? l.heading.filter(Boolean) : l.heading ? [l.heading] : [];
      var name = k === "articles" ? Wt("menu.articles", "All stories") : Wt("menu.artists", "Subjects");
      return { name: name, eyebrow: l.eyebrow == null ? name : l.eyebrow, heading: h.length ? h : [name], intro: l.intro == null ? (k === "articles" ? "[A line about what the stories cover]" : "[A line about the subjects the stories are filed under]") : l.intro };
    }
    // the width and height of a picture in assets/images, when the build knows them
    function sizeOf(file) { var z = typeof opts.imageSize === "function" ? opts.imageSize(file) : null; return z && z.w > 0 && z.h > 0 ? z : null; }
    function sizeAttr(file) { var z = sizeOf(file); return z ? ' width="' + z.w + '" height="' + z.h + '"' : ""; }
    // A to Z by surname: the last word of the name, unless the subject gives its own ("sort")
    var COLL = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator("en-GB", { sensitivity: "base", ignorePunctuation: true }) : null;
    function sortKey(x) { var n = String(x.name || "").trim(), o = String(x.sort || "").trim(); return (o || (x.kind === "theme" ? n : n.split(/\s+/).pop() + " " + n)); }
    function byName(a, b) { var p = sortKey(a), q = sortKey(b); return COLL ? COLL.compare(p, q) : p < q ? -1 : p > q ? 1 : 0; }
    function photo(desc, ratio) {
      var st = ratio ? ' style="aspect-ratio:' + ratio + '"' : "";
      return '<div class="ph" role="img" aria-label="' + W("sr.photo", "Photograph to come: {what}", { what: esc(desc) }) + '"' + st + '><span class="ph-t">' + W("missing.photo", "Photograph to come.") + '</span> <span class="ph-d">' + esc(desc) + '</span></div>';
    }

    // logos added in the console: each on the left, in the centre or on the right of the menu bar
    function headLogos(st, r, where) {
      return (get(st, "logos", []) || []).map(function (g, k) { return { g: g, k: k }; }).filter(function (x) { return x.g && x.g.hidden !== true && (x.g.place || "L") === where; }).map(function (x) {
        var g = x.g, src = g.image ? (opts.imageSrc ? opts.imageSrc(g.image) : r + "assets/images/" + g.image) : "";
        var inner = src ? '<img src="' + esc(src) + '" alt="' + esc(g.alt || "") + '">' : (opts.mark ? '<span class="hlogo-empty">' + txt(g.alt || "Logo") + '</span>' : "");
        if (!inner) return "";
        var h = String(g.href || ""), cls = "hlogo hlogo--" + ({ S: "s", L: "l" }[g.size] || "m"), tag = opts.mark ? ' data-adh-b="logos.' + x.k + '"' : "";
        if (!addrOk(h)) h = ""; else h = hrefOf(h).split("@@").join(r);
        return h ? '<a class="' + cls + '" href="' + esc(h) + '"' + tag + '>' + inner + '</a>' : '<span class="' + cls + '"' + tag + '>' + inner + '</span>';
      }).join("");
    }

    // ----- the frame of every page -----
    // Sections shared by every page: announcement bars above the menu bar, the rest at the top and bottom of the page.
    function groupHtml(where, ann) {
      return (((PAGES.groups || {})[where]) || []).filter(function (sec) { return sec && sec.visible !== false && S[sec.type] && (where !== "top" || (sec.type === "announcement") === !!ann); })
        .map(function (sec) { return mark(cssMark(S[sec.type](sec.settings || {}, { id: sec.id, page: "every" }), sec), sec.id); }).join("\n");
    }

    // ----- add-ons: our own small extras for every page, switched on in Artiscope Digital Home -----
    function aoHtml(A, kind, url, title, esc, link) {
      A = A || {}; var out = { share: "", fixed: "" }, on = function (id) { return !!(A[id] && A[id].on === true); };
      var fits = function (w) { return w === "all" || (w === "items" ? (kind === "article" || kind === "artist") : kind === "article"); };
      if (on("share") && fits(A.share.where || "articles")) {
        var u = encodeURIComponent(url), t = encodeURIComponent(title || "");
        var nets = { email: ["Email", "mailto:?subject=" + t + "&body=" + u], x: ["X", "https://x.com/intent/post?url=" + u + "&text=" + t], linkedin: ["LinkedIn", "https://www.linkedin.com/sharing/share-offsite/?url=" + u], facebook: ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u] };
        var links = (A.share.networks || []).filter(function (n) { return nets[n]; }).map(function (n) { return '<a href="' + esc(nets[n][1]) + '"' + (n === "email" ? "" : ' target="_blank" rel="noopener noreferrer"') + '>' + nets[n][0] + '</a>'; }).join("");
        if (links) out.share = '<aside class="ao-share" aria-label="' + W("sr.share", "Share this page") + '"><span>' + esc(A.share.heading || "Share this page") + '</span>' + links + '</aside>';
      }
      if (on("progress") && fits(A.progress.where || "articles")) out.fixed += A.progress.style === "percent" ? '<div class="ao-progress pct" aria-hidden="true"><b>0%</b></div>' : '<div class="ao-progress" aria-hidden="true"><i></i></div>';
      if (on("top")) out.fixed += '<button type="button" class="ao-top' + (A.top.side === "left" ? " left" : "") + '" data-after="' + (Number(A.top.after) || 600) + '">' + esc(A.top.label || "Top") + '</button>';
      if (on("privacy")) out.fixed += '<div class="ao-privacy" role="region" aria-label="' + W("sr.privacy", "Privacy") + '"><p>' + esc(A.privacy.text || "") + (A.privacy.link && A.privacy.link_label ? ' <a href="' + esc(link(A.privacy.link)) + '">' + esc(A.privacy.link_label) + '</a>' : "") + '</p><button type="button" data-ao-close>' + esc(A.privacy.button || "Close") + '</button></div>';
      return out;
    }
    var AO_KIND = "page";
    // ----- for search engines: structured data, a picture to share and titles short enough to show in full -----
    var MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    function isoDate(s) { var m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(String(s || "").trim()), i = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1; return i < 0 ? "" : m[3] + "-" + ("0" + (i + 1)).slice(-2) + "-" + ("0" + m[1]).slice(-2); }
    function plainText(s, n) { var t = String(s || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim(); return n && t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }
    function shortTitle(t) { t = String(t || ""); var i = t.lastIndexOf(" | "); return t.length > 60 && i > 0 ? t.slice(0, i) : t; }
    function ldTag(o) { return '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + '</script>\n'; }
    function shareTag(file) { return /^[A-Za-z0-9._-]{1,120}\.(png|jpe?g)$/.test(String(file || "")) ? '<meta property="og:image" content="' + esc(SITE_URL + "assets/images/" + file) + '">\n<meta name="twitter:card" content="summary_large_image">\n' : ""; }
    function orgLd() { return { "@type": "Organization", name: plainText(NAME()), url: SITE_URL }; }
    function siteLd(desc) { return ldTag({ "@context": "https://schema.org", "@type": "WebSite", name: plainText(NAME()), url: SITE_URL, description: plainText(desc), publisher: orgLd() }); }
    function articleLd(type, urlPath, title, desc, date, file, about) {
      var o = { "@context": "https://schema.org", "@type": type, headline: plainText(title, 110), description: plainText(desc), url: SITE_URL + urlPath, mainEntityOfPage: SITE_URL + urlPath, author: orgLd(), publisher: orgLd(), isPartOf: { "@type": "WebSite", name: plainText(NAME()), url: SITE_URL } };
      // Google wants a full date and time with a time zone in structured data.
      if (isoDate(date)) o.datePublished = isoDate(date) + "T00:00:00+00:00";
      if (/^[A-Za-z0-9._-]{1,120}\.(png|jpe?g)$/.test(String(file || ""))) o.image = SITE_URL + "assets/images/" + file;
      if (about && about.length) o.about = about.map(aboutLd);
      return ldTag(o);
    }
    // A subject in structured data: an artist is a Person with their page here, a theme stays a plain topic.
    function aboutLd(x) {
      if (typeof x === "string") return { "@type": "Thing", name: plainText(x) };
      var o = { "@type": x.kind === "theme" ? "Thing" : "Person", name: plainText(x.name), url: SITE_URL + P.artists + "/" + x.slug + "/" };
      return o;
    }
    function listLd(urlPath, name, desc, about) { var o = { "@context": "https://schema.org", "@type": "CollectionPage", name: plainText(name), description: plainText(desc), url: SITE_URL + urlPath, isPartOf: { "@type": "WebSite", name: plainText(NAME()), url: SITE_URL } }; if (about) o.about = about; return ldTag(o); }
    function page(path, title, desc, main, o) {
      o = o || {};
      title = shortTitle(title);
      if (path === "index.html" && !o.file) o.head = (o.head || "") + siteLd(desc);
      var urlPath = /index\.html$/.test(path) ? path.slice(0, -"index.html".length) : (o.file ? "" : path);
      var ao = aoHtml(PAGES.addons, AO_KIND, SITE_URL + urlPath, String(title || "").split(" | ")[0], esc, function (x) { return /^(https?:|mailto:|#|\/)/.test(x) ? x : "@@" + x; }); AO_KIND = "page";
      // a page with its own layout has no menu bar, footer or shared sections; popups show on every page
      o.top = o.own ? "" : [groupHtml("top", true), o.top || ""].filter(Boolean).join("\n");
      main = (o.own ? [main, groupHtml("popups"), ao.fixed] : [groupHtml("top", false), main, ao.share, groupHtml("bottom"), groupHtml("popups"), ao.fixed]).filter(Boolean).join("\n  ");
      var depth = (urlPath.match(/\//g) || []).length, r = o.file ? (o.root || "") : new Array(depth + 1).join("../");
      var name = txt(NAME()), st = hd(), hon = shared("header")[1];
      // the site's own mark beside its name, drawn from the outline kept in the site's details
      var markSvg = /^[MLHVCSQTAZmlhvcsqtaz0-9 .,-]{1,600}$/.test(SITE.mark || "") ? '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path fill-rule="evenodd" fill="currentColor" d="' + SITE.mark + '"></path></svg>' : "";
      var icons = /^assets\/[a-z0-9-]+\/$/.test(SITE.icons || "") && !iconOk() ? '<link rel="icon" href="' + r + SITE.icons + 'favicon.svg" type="image/svg+xml">\n<link rel="icon" href="' + r + SITE.icons + 'favicon.png" type="image/png" sizes="32x32">\n<link rel="apple-touch-icon" href="' + r + SITE.icons + 'apple-touch-icon.png">\n' : "";
      var share = o.image && shareTag(o.image) ? shareTag(o.image) : /^assets\/[a-z0-9\/._-]+\.(png|jpe?g)$/.test(SITE.share || "") ? '<meta property="og:image" content="' + esc(SITE_URL + SITE.share) + '">\n<meta name="twitter:card" content="summary_large_image">\n' : "";
      main = String(main).split("@@").join(r);
      var links = navLinks().map(function (l) { return '<a href="' + esc(hrefOf(l[1]).split("@@").join(r)) + '"' + (l[1] && urlPath === String(l[1]).replace(/^\.?\/?/, "") ? ' aria-current="page"' : "") + '>' + txt(l[0]) + '</a>'; }).join("\n    ");
      var logosL = headLogos(st, r, "L"), logosR = headLogos(st, r, "C") + headLogos(st, r, "R");
      // the search box in the menu bar sends the words to the search page, which finds the matches
      var search = o.own ? "" : '  <form class="site-search" role="search" action="' + r + 'search/" method="get"><label class="sr" for="site-q">' + W("search.label", "Search stories and artists") + '</label><input id="site-q" name="q" type="search" placeholder="' + W("search.placeholder", "Search stories and artists") + '" autocomplete="off" enterkeyhint="search"><button type="submit">' + W("search.button", "Search") + '</button></form>\n';
      var nav = !hon || o.own ? "" : '<header class="site-header" id="nav">\n' +
        '  <a class="wordmark" href="' + (r || "./") + '" aria-label="' + esc(plainText(NAME())) + W("sr.home", ", home") + '">' + markSvg + '<span>' + name + '</span></a>\n' + search + (logosL ? '  <span class="hlogos">' + logosL + '</span>\n' : "") +
        (links ? '  <nav class="site-nav" aria-label="' + W("sr.nav", "Sections") + '">\n    ' + links + '\n  </nav>\n' : "") + (logosR ? '  <span class="hlogos">' + logosR + '</span>\n' : "") + '</header>';
      var ft = shared("footer"), f = ft[0];
      var flinks = (get(f, "links", []) || []).filter(function (l) { return Array.isArray(l) && l[0]; }).map(function (l) { return '<a href="' + esc(hrefOf(l[1]).split("@@").join(r)) + '">' + txt(l[0]) + '</a>'; }).join("\n      ");
      var fh = get(f, "links_heading", ""), legal = get(f, "legal", ""), social = socialHtml();
      var foot = !ft[1] || o.own ? "" : '<footer class="site-footer foot" id="foot">\n  <div class="footer-inner">\n' +
        '    <div class="footer-brand"><p class="wordmark">' + markSvg + '<span>' + name + '</span></p>' + (get(f, "tagline", "") ? '<p>' + txt(f.tagline) + '</p>' : "") + '</div>\n' +
        (flinks ? '    <nav class="footer-nav" aria-label="' + (fh ? esc(fh) : W("sr.links", "Links")) + '">' + (fh ? '<h2 class="label">' + txt(fh) + '</h2>' : "") + '\n      ' + flinks + '\n    </nav>\n' : "") +
        '  </div>\n' + (social || legal ? '  <div class="footer-foot">' + social + (legal ? '<p>' + txt(legal).split("{year}").join(String(new Date().getFullYear())) + '</p>' : "") + '</div>\n' : "") + '</footer>';
      var noindex = SITE.indexed !== true ? '<meta name="robots" content="noindex, nofollow">\n' : "";
      var html = '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + noindex +
        '<title>' + esc(title) + '</title>\n<meta name="description" content="' + esc(desc) + '">\n<link rel="canonical" href="' + esc(SITE_URL + urlPath) + '">\n' +
        '<meta property="og:type" content="website">\n<meta property="og:site_name" content="' + name + '">\n' +
        '<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n<meta property="og:url" content="' + esc(SITE_URL + urlPath) + '">\n' + share + icons +
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
        '<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..500&family=Schibsted+Grotesk:wght@400..700&display=swap" rel="stylesheet">\n' +
        (o.head || "") + (iconOk() ? '<link rel="icon" href="' + r + opts.favicon + '">\n' : "") +
        '<link rel="stylesheet" href="' + r + 'assets/site.css?v=20261127b">\n' + (THEME || "") + secCssTag() + wordsTag() +
        '</head>\n<body>\n<a class="skip" href="#main">' + W("menu.skip", "Skip to the stories") + '</a>\n' + (o.top ? String(o.top).split("@@").join(r) + "\n" : "") + nav + '\n<main id="main">\n' + main + '\n</main>\n' + foot + '\n' +
        '<script src="' + r + 'assets/analytics.js" defer></script>\n<script src="' + r + 'assets/site.js?v=20261127b" defer></script>\n</body>\n</html>\n';
      return { path: o.file || path, url: urlPath, html: html, lastmod: o.lastmod || "" };
    }

    // ----- sections -----
    var S = {};
    S.signup = function (st, ctx) {
      var id = (ctx && ctx.id) || "signup";
      return '<section class="letter" id="' + esc(id) + '" aria-labelledby="h-' + esc(id) + '">\n' +
        '    <h2 id="h-' + esc(id) + '" data-reveal>' + txt(get(st, "heading", "")) + '</h2>' + (get(st, "text", "") ? '<p class="letter-note" data-reveal>' + txt(st.text) + '</p>' : "") + '\n' +
        '    <form class="nl signup" data-signup data-email="' + esc(MAIL) + '" novalidate data-reveal><div class="field"><label for="' + esc(id) + '-e">' + W("form.email", "Your email address") + '</label><input id="' + esc(id) + '-e" name="email" type="email" required autocomplete="email"></div><button class="btn" type="submit">' + (get(st, "button", "") ? txt(get(st, "button", "")) : W("btn.join", "Sign up")) + '</button></form>\n' +
        '    <p class="mf-note" role="status">' + W("form.note-join", "There is no automatic sign-up yet. The button opens your own email app with a short note to {email}. Send it and we will add you by hand. No email app? Just write to {email}.", { email: esc(MAIL) }) + '</p>\n' +
        (get(st, "pitch", "") ? '    <p class="pitch">' + txt(st.pitch) + ' <a href="mailto:' + esc(MAIL) + '">' + esc(MAIL) + '</a></p>\n' : "") + '  </section>';
    };
    // A sign-up box that pops up once a visit; drawn hidden, and shown by the site's script.
    S["signup-popup"] = function (st, ctx) {
      var id = (ctx && ctx.id) || "popup", d = Math.max(3, Math.min(60, Number(get(st, "delay", 8)) || 8)), e = get(st, "eyebrow", ""), t = get(st, "text", "");
      return '<div class="supop" id="' + esc(id) + '" data-popup data-delay="' + d + '" role="dialog" aria-labelledby="' + esc(id) + '-h" hidden>\n  <button type="button" class="supop-x" data-pop-close>' + W("btn.close", "Close") + '</button>\n' +
        (e ? '  <p class="kicker">' + txt(e) + '</p>\n' : "") + '  <h2 id="' + esc(id) + '-h">' + txt(get(st, "heading", "")) + '</h2>\n' + (t ? '  <p class="dek">' + txt(String(t).trim()) + '</p>\n' : "") +
        '  <form class="nl" data-popform data-email="' + esc(MAIL) + '" novalidate><label class="sr" for="' + esc(id) + '-e">' + W("form.email", "Your email address") + '</label><input id="' + esc(id) + '-e" name="email" type="email" required placeholder="' + W("form.placeholder", "you@example.com") + '" autocomplete="email"><button class="btn" type="submit">' + (get(st, "button", "") ? txt(get(st, "button", "")) : W("btn.join", "Sign up")) + '</button></form>\n' +
        '  <p class="mf-note" role="status">' + W("form.note-join", "There is no automatic sign-up yet. The button opens your own email app with a short note to {email}. Send it and we will add you by hand. No email app? Just write to {email}.", { email: esc(MAIL) }) + '</p>\n</div>';
    };

    // ----- the six sections of this design -----
    function textLink(words, h) { return words && addrOk(h) ? '<p data-reveal><a class="text-link" href="' + esc(hrefOf(h)) + '"' + (/^https?:/i.test(String(h)) ? ' rel="noopener"' : "") + '>' + txt(words) + '</a></p>' : ""; }
    function storyCard(a, where) {
      var pic = a.image ? '<img class="card-pic" src="' + esc(opts.imageSrc ? opts.imageSrc(a.image) : "@@assets/images/" + a.image) + '" alt="' + esc(a.alt || "") + '"' + sizeAttr(a.image) + ' loading="lazy" decoding="async">' : "";
      return '<li' + (pic ? ' class="has-pic"' : "") + '>' + pic + '<a class="story" href="@@' + P.articles + '/' + esc(a.slug) + '/">' + txt(String(a.title || "").trim() || "[Story title]") + '</a>' + (where && String(a.kicker || "").trim() ? '<p class="where">' + txt(a.kicker) + '</p>' : "") +
        (String(a.summary || "").trim() ? '<p class="blurb">' + txt(a.summary) + '</p>' : "") + '</li>';
    }
    // The newest story that has a photograph, shown large on the front page until a lead photograph is chosen.
    function coverStory() {
      var a = ARTICLES.filter(function (x) { return x.image; })[0];
      if (!a) return "";
      var href = '@@' + P.articles + '/' + esc(a.slug) + '/';
      return '<div class="cover" data-reveal><a class="cover-pic" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(opts.imageSrc ? opts.imageSrc(a.image) : "@@assets/images/" + a.image) + '" alt=""></a>' +
        '<div class="cover-words">' + (String(a.kicker || "").trim() ? '<p class="label">' + txt(a.kicker) + '</p>' : "") + '<h2><a href="' + href + '">' + txt(a.title) + '</a></h2>' +
        (String(a.summary || "").trim() ? '<p class="cover-blurb">' + txt(a.summary) + '</p>' : "") + '<p><a class="text-link" href="' + href + '">' + W("btn.read-story", "Read the story") + '</a></p></div></div>' +
        (String(a.credit || "").trim() ? '<p class="cover-credit">' + txt(a.credit) + '</p>' : "");
    }
    // The words at the top of a page: large on the home page, smaller on the others.
    S["tac-opening"] = function (st) {
      var big = get(st, "size", "large") !== "page", e = get(st, "eyebrow", ""), h = get(st, "heading", ""), t = get(st, "text", "");
      return '<section class="' + (big ? "hero" : "page-head") + '">' + (e ? '<p class="label" data-reveal>' + txt(e) + '</p>' : "") + (h ? '<h1 data-reveal>' + txt(h) + '</h1>' : "") +
        (t ? '<p class="intro" data-reveal>' + txt(t) + '</p>' : "") + textLink(get(st, "link", ""), get(st, "href", "")) + '</section>';
    };
    // One wide photograph, with a line in handwriting under it.
    S["tac-lead"] = function (st, ctx) {
      var hand = get(st, "hand", ""), alt = get(st, "alt", "");
      if (!st.image && !opts.mark) {
        // no photograph chosen yet: the front page shows a story with its photograph, other pages show nothing
        var cover = ctx && ctx.page === "home" ? coverStory() : "";
        return cover ? '<section class="lead lead-cover">' + cover + (hand ? '<p class="hand" data-reveal>' + txt(hand) + '</p>' : "") + '</section>' : "";
      }
      var pic = st.image ? '<img src="' + esc(opts.imageSrc ? opts.imageSrc(st.image) : "@@assets/images/" + st.image) + '" alt="' + esc(alt) + '">'
        : '<div class="photo photo-lead" role="img" aria-label="' + W("sr.photo", "Photograph to come: {what}", { what: esc(alt || "Photograph") }) + '"><span>' + W("missing.photo", "Photograph to come.") + (alt ? " " + txt(alt) : "") + '</span></div>';
      return '<section class="lead"><div data-reveal>' + pic + '</div>' + (hand ? '<p class="hand" data-reveal>' + txt(hand) + '</p>' : "") + '</section>';
    };
    // The newest stories, as a numbered list or as cards; all of them, or only those with one small line.
    S["tac-latest"] = function (st, ctx) {
      var id = esc((ctx && ctx.id) || "latest"), only = String(get(st, "only", "") || "").trim().toLowerCase(), n = Math.max(1, Math.min(24, Number(get(st, "count", 6)) || 6));
      var list = ARTICLES.filter(function (a) { return !only || String(a.kicker || "").trim().toLowerCase() === only; }), shown = get(st, "every", false) === true ? list : list.slice(0, n);
      var cards = get(st, "style", "list") === "cards", h = get(st, "heading", ""), m = get(st, "more", "");
      // every story, of every kind: words above the cards show one kind at a time
      var kinds = []; if (cards && !only && shown.length > 6) shown.forEach(function (a) { var t = String(a.kicker || "").trim(); if (t && kinds.indexOf(t) < 0) kinds.push(t); });
      var body = !shown.length ? '<p class="where" data-reveal>[Stories appear here once you add them]</p>'
        : kinds.length > 1 ? filterBar(kinds) + '<ul class="feature-grid" data-stories>' + shown.map(function (a) { return storyCard(a, true).replace(/^<li/, '<li data-kind="' + esc(String(a.kicker || "").trim().toLowerCase()) + '"'); }).join("") + '</ul>'
        : cards ? '<ul class="feature-grid">' + shown.map(function (a) { return storyCard(a, !only); }).join("") + '</ul>'
        : '<ol class="contents">' + shown.map(function (a, k) {
          return '<li data-reveal><span class="num">' + (k + 1) + '</span><div><a class="story" href="@@' + P.articles + '/' + esc(a.slug) + '/">' + txt(String(a.title || "").trim() || "[Story title]") + '</a>' + (String(a.kicker || "").trim() ? '<p class="where">' + txt(a.kicker) + '</p>' : "") + (String(a.summary || "").trim() ? '<p class="blurb">' + txt(a.summary) + '</p>' : "") + '</div></li>';
        }).join("") + '</ol>';
      var more = m && list.length ? '<p class="more' + (cards ? " more--cards" : "") + '" data-reveal><a class="text-link" href="' + storiesHref() + '">' + txt(m).split("{n}").join(String(ARTICLES.length)) + '</a></p>' : "";
      return '<section class="' + (cards ? "all-features" : "issue") + '"' + (h ? ' aria-labelledby="h-' + id + '"' : "") + '>' + (h ? '<h2 class="label" id="h-' + id + '" data-reveal>' + txt(h) + '</h2>' : "") + body + more + '</section>';
    };
    function filterBar(kinds) {
      var count = function (t) { return ARTICLES.filter(function (a) { return String(a.kicker || "").trim() === t; }).length; };
      return '<div class="filter" role="group" aria-label="' + W("sr.filter", "Show stories from") + '"><button type="button" data-filter="" aria-pressed="true">' + W("btn.all", "All") + ' <span class="count">' + ARTICLES.length + '</span></button>' + kinds.map(function (t) { return '<button type="button" data-filter="' + esc(t.toLowerCase()) + '" aria-pressed="false">' + txt(t) + ' <span class="count">' + count(t) + '</span></button>'; }).join("") + '</div>';
    }
    function storyCount(x) { return ARTICLES.filter(function (a) { return subjectsOf(a).indexOf(x) >= 0; }).length; }
    // Links to the subjects the stories are filed under: every artist's page, then any links added here.
    S["tac-subjects"] = function (st, ctx) {
      var id = esc((ctx && ctx.id) || "subjects"), h = get(st, "heading", "");
      var one = function (x) { var n = storyCount(x); return '<a href="@@' + P.artists + '/' + esc(x.slug) + '/">' + txt(String(x.name || "").trim() || "[Subject]") + (n ? '<span class="count" aria-hidden="true">' + n + '</span><span class="sr">' + W(n === 1 ? "sr.one-story" : "sr.stories", n === 1 ? ", 1 story" : ", {n} stories", { n: String(n) }) + '</span>' : "") + '</a>'; };
      var on = get(st, "artists", true) !== false, themes = on ? ARTISTS.filter(function (x) { return x.kind === "theme"; }).sort(byName) : [];
      var people = on ? ARTISTS.filter(function (x) { return x.kind !== "theme"; }).sort(byName).map(one) : [];
      if (themes.length && people.length) return '<section class="topics"' + (h ? ' aria-labelledby="h-' + id + '"' : "") + '>' + (h ? '<h2 class="label" id="h-' + id + '" data-reveal>' + txt(h) + '</h2>' : "") +
        '<p class="topic-kind" data-reveal>' + W("item.artists", "Artists") + '</p><p class="topic-links" data-reveal>' + people.join("\n") + '</p>' +
        '<p class="topic-kind" data-reveal>' + W("item.themes", "Themes") + '</p><p class="topic-links" data-reveal>' + themes.map(one).concat(liveRows(get(st, "links", [])).filter(function (r) { return r.x.label && addrOk(r.x.href); }).map(function (r) { return '<a href="' + esc(hrefOf(r.x.href)) + '" data-adh-b="links.' + r.i + '">' + txt(r.x.label) + '</a>'; })).join("\n") + '</p></section>';
      var rows = liveRows(get(st, "links", [])).filter(function (r) { return r.x.label && addrOk(r.x.href); }).map(function (r) { return '<a href="' + esc(hrefOf(r.x.href)) + '" data-adh-b="links.' + r.i + '">' + txt(r.x.label) + '</a>'; });
      var all = people.concat(rows);
      return '<section class="topics"' + (h ? ' aria-labelledby="h-' + id + '"' : "") + '>' + (h ? '<h2 class="label" id="h-' + id + '" data-reveal>' + txt(h) + '</h2>' : "") +
        (all.length ? '<p class="topic-links" data-reveal>' + all.join("\n") + '</p>' : '<p class="where" data-reveal>[Subjects appear here once you add them]</p>') + '</section>';
    };
    // A band in the second colour, with a small line, a heading, a few words and a link.
    S["tac-band"] = function (st) {
      var e = get(st, "eyebrow", ""), h = get(st, "heading", ""), t = get(st, "text", "");
      return '<section class="sessions"><div class="sessions-inner">' + (e ? '<p class="label" data-reveal>' + txt(e) + '</p>' : "") + (h ? '<h2 data-reveal>' + txt(h) + '</h2>' : "") +
        (t ? '<p data-reveal>' + txt(t) + '</p>' : "") + textLink(get(st, "link", ""), get(st, "href", "")) + '</div></section>';
    };
    // Words in the reading column, as on About: a larger first paragraph, paragraphs, then parts each with a heading.
    // [words](address) in plain text becomes a link, so text pages such as Privacy can point to other pages
    function linked(t) { return txt(t).replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\.\.\/|#)[^\s)"]*)\)/g, function (m, w, h) { return '<a href="' + h + '">' + w + '</a>'; }); }
    S["tac-text"] = function (st) {
      var ps = function (t) { return String(t || "").split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<p data-reveal>' + linked(x).replace(/\n/g, "<br>") + '</p>'; }).join(""); };
      var lines = (Array.isArray(get(st, "paras", [])) ? st.paras : []).filter(function (x) { return typeof x === "string" && x.trim(); });
      var sf = String(get(st, "standfirst", "") || "").trim(), h = get(st, "heading", "");
      var parts = liveRows(get(st, "parts", [])).filter(function (r) { return r.x.heading || r.x.text; }).map(function (r) {
        return '<div class="prose-part" data-adh-b="parts.' + r.i + '">' + (r.x.heading ? '<h2 data-reveal>' + txt(r.x.heading) + '</h2>' : "") + ps(r.x.text) + '</div>';
      }).join("");
      return '<section class="prose' + (get(st, "align", "left") === "centre" ? " prose-centre" : "") + '">' + (h ? '<h2 data-reveal>' + txt(h) + '</h2>' : "") + (sf ? '<p class="standfirst" data-reveal>' + txt(sf) + '</p>' : "") +
        lines.map(function (x) { return '<p data-reveal>' + linked(x.trim()).replace(/\n/g, "<br>") + '</p>'; }).join("") + parts + textLink(get(st, "link", ""), get(st, "href", "")) + '</section>';
    };
    // A list made by hand, such as the shows in the site's reporting: each with a title, a line on where and when, and a few words.
    S["tac-entries"] = function (st, ctx) {
      var id = esc((ctx && ctx.id) || "entries"), h = get(st, "heading", ""), num = get(st, "numbered", false) === true;
      var rows = liveRows(get(st, "entries", [])).filter(function (r) { return r.x.title; }).map(function (r, k) {
        var t = addrOk(r.x.href) ? '<a class="story" href="' + esc(hrefOf(r.x.href)) + '">' + txt(r.x.title) + '</a>' : '<span class="story">' + txt(r.x.title) + '</span>';
        return '<li data-reveal data-adh-b="entries.' + r.i + '">' + (num ? '<span class="num">' + (k + 1) + '</span>' : "") + '<div>' + t + (r.x.where ? '<p class="where">' + txt(r.x.where) + '</p>' : "") + (r.x.blurb ? '<p class="blurb">' + txt(r.x.blurb) + '</p>' : "") + '</div></li>';
      }).join("");
      return '<section class="issue issue-page"' + (h ? ' aria-labelledby="h-' + id + '"' : "") + '>' + (h ? '<h2 class="label" id="h-' + id + '" data-reveal>' + txt(h) + '</h2>' : "") +
        (rows ? '<ol class="contents' + (num ? "" : " contents-plain") + '">' + rows + '</ol>' : '<p class="where" data-reveal>[Entries appear here once you add them]</p>') +
        (get(st, "note", "") ? '<p class="how" data-reveal>' + txt(st.note) + '</p>' : "") + '</section>';
    };

    // ----- sections any page can use, the same set as the other sites, drawn in this site's look -----
    function liveRows(list) { return (Array.isArray(list) ? list : []).map(function (x, i) { return { x: x, i: i }; }).filter(function (r) { return r.x && r.x.hidden !== true; }); }
    function paras(t) { t = String(t || "").trim(); return t ? "<p>" + txt(t).split(/\n\s*\n/).join("</p><p>").replace(/\n/g, "<br>") + "</p>" : ""; }
    function headBlock(st) {
      var e = get(st, "eyebrow", ""), h = get(st, "heading", "");
      if (!e && !h) return "";
      return '<div class="sec-head">' + (e ? '<p class="kicker">' + txt(e) + '</p>' : "") + (h ? '<h2>' + txt(h) + '</h2>' : "") + '</div>';
    }
    function libSec(cls, inner) { return '<section class="sec sec--lib' + (cls ? " " + cls : "") + '"><div class="wrap">' + inner + '</div></section>'; }
    // a photo, or the frame that waits for one
    function picOf(x, desc, ratio) {
      if (x && x.image) return '<img class="ph-img" src="' + esc(opts.imageSrc ? opts.imageSrc(x.image) : "@@assets/images/" + x.image) + '" alt="' + esc(x.alt || "") + '" loading="lazy"' + (ratio ? ' style="aspect-ratio:' + ratio + '"' : "") + '>';
      return photo((x && x.alt) || desc || "Photograph", ratio);
    }
    function link(words, h, cls) { return words && addrOk(h) ? '<a class="' + (cls || "tlink") + '" href="' + esc(hrefOf(h)) + '"' + (/^https?:/i.test(String(h)) ? ' rel="noopener"' : "") + '>' + txt(words) + '</a>' : ""; }
    function rep(x) { return x && x.reported ? '<span class="badge">' + W("item.reported", "Reported") + '</span> ' : ""; }
    function per(st) { return { "2": 2, "3": 3, "4": 4 }[String(get(st, "per_row", "3"))] || 3; }
    function mailTo() { return MAIL; }

    S.announcement = function (st) {
      var rows = liveRows(get(st, "messages", [])).filter(function (r) { return r.x.text || r.x.link; });
      var look = get(st, "style", "band") === "page" ? "ann--page" : "ann--band";
      var secs = Math.max(3, Math.min(30, Number(get(st, "seconds", 6)) || 6));
      var msgs = rows.map(function (r, k) { return '<p class="ann-msg' + (k ? "" : " on") + '" data-adh-b="messages.' + r.i + '"><span>' + txt(r.x.text || "") + '</span>' + link(r.x.link, r.x.href, "ann-link") + '</p>'; }).join("");
      return '<div class="ann ' + look + '" data-announce data-secs="' + secs + '"><div class="wrap ann-in"><div class="ann-msgs">' + msgs + '</div>' + (rows.length > 1 ? '<span class="ann-count" aria-hidden="true">' + W("btn.count", "{n} of {total}", { n: "1", total: String(rows.length) }) + '</span>' : "") + '</div></div>';
    };
    S.columns = function (st) {
      var num = get(st, "numbered", true) !== false;
      var cards = liveRows(get(st, "columns", [])).map(function (r, k) {
        var c = r.x;
        return '<div class="lcard" data-adh-b="columns.' + r.i + '">' + (num ? '<p class="kicker">' + (k < 9 ? "0" : "") + (k + 1) + '</p>' : "") + (c.title ? '<h3>' + txt(c.title) + '</h3>' : "") +
          (c.text ? '<div class="lcard-text">' + paras(c.text) + '</div>' : "") + link(c.link, c.href) + '</div>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="lgrid lgrid--' + per(st) + '">' + cards + '</div>');
    };
    S.space = function (st) { return '<div class="space space--' + ({ S: "s", L: "l" }[get(st, "size", "M")] || "m") + '" aria-hidden="true"></div>'; };
    S.quote = function (st) {
      var who = get(st, "who", "");
      return libSec("", '<figure class="bigq"><blockquote>' + txt(String(get(st, "text", "")).trim()).replace(/\n+/g, "<br>") + '</blockquote>' + (who ? '<figcaption>' + txt(who) + '</figcaption>' : "") + '</figure>');
    };
    S.faq = function (st) {
      var items = liveRows(get(st, "items", [])).map(function (r) {
        return '<details class="qa" data-adh-b="items.' + r.i + '"><summary><span class="qa-q">' + txt(r.x.q || "") + '</span><span class="qa-word" aria-hidden="true"></span></summary><div class="qa-a">' + paras(r.x.a) + '</div></details>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="qa-list">' + items + '</div>');
    };
    S.button = function (st) {
      var inner = (get(st, "heading", "") ? '<h2>' + txt(st.heading) + '</h2>' : "") + (get(st, "text", "") ? '<p class="dek">' + txt(st.text) + '</p>' : "") + link(get(st, "label", ""), get(st, "href", ""), "btn");
      return get(st, "panel", true) === false ? libSec("", '<div class="cta cta--plain">' + inner + '</div>') : libSec("on-band", '<div class="cta">' + inner + '</div>');
    };
    S["picture-banner"] = function (st) {
      var place = { C: "pb--c", R: "pb--r" }[get(st, "place", "L")] || "pb--l", box = get(st, "box", "band") === "page" ? "pb-box--page" : "pb-box--band";
      var e = get(st, "eyebrow", ""), h = get(st, "heading", ""), t = get(st, "text", "");
      return libSec("", '<div class="pb ' + place + (get(st, "fit", "fill") === "whole" ? " pb--whole" : "") + '"><div class="pb-pic">' + picOf(st, "Banner photograph") + '</div>' +
        '<div class="pb-box ' + box + '">' + (e ? '<p class="kicker">' + txt(e) + '</p>' : "") + (h ? '<h2>' + txt(h) + '</h2>' : "") + (t ? '<p>' + txt(t) + '</p>' : "") + link(get(st, "label", ""), get(st, "href", ""), "btn") + '</div></div>');
    };
    S.slideshow = function (st) {
      var rows = liveRows(get(st, "slides", [])), n = rows.length, secs = Math.max(3, Math.min(30, Number(get(st, "seconds", 6)) || 6));
      var slides = rows.map(function (r, k) { return '<figure class="ss-slide' + (k ? "" : " on") + '" data-adh-b="slides.' + r.i + '">' + picOf(r.x, "Slide " + (k + 1), "16/9") + (r.x.caption ? '<figcaption>' + txt(r.x.caption) + '</figcaption>' : "") + '</figure>'; }).join("");
      var nav = n > 1 ? '<div class="ss-nav"><button type="button" class="tlink" data-ss="prev">' + W("btn.previous", "Previous") + '</button><span class="ss-at" aria-live="polite">' + W("btn.count", "{n} of {total}", { n: "1", total: String(n) }) + '</span><button type="button" class="tlink" data-ss="next">' + W("btn.next", "Next") + '</button></div>' : "";
      return libSec("", headBlock(st) + '<div class="ss" data-slides data-auto="' + (get(st, "auto", true) === false ? 0 : 1) + '" data-secs="' + secs + '" aria-roledescription="slideshow">' + slides + nav + '</div>');
    };
    S.gallery = function (st) {
      var items = liveRows(get(st, "photos", [])).map(function (r, k) {
        return '<button type="button" class="gl-item" data-adh-b="photos.' + r.i + '">' + picOf(r.x, "Photograph " + (k + 1), "4/5") + (r.x.caption ? '<span class="gl-t">' + txt(r.x.caption) + '</span>' : "") + (r.x.sub ? '<span class="gl-d">' + txt(r.x.sub) + '</span>' : "") + '</button>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="lgrid lgrid--' + per(st) + ' gl" data-gallery>' + items + '</div>');
    };
    S["logo-row"] = function (st) {
      var items = liveRows(get(st, "logos", [])).filter(function (r) { return r.x.image || r.x.alt; }).map(function (r) {
        var g = r.x, inner = g.image ? '<img src="' + esc(opts.imageSrc ? opts.imageSrc(g.image) : "@@assets/images/" + g.image) + '" alt="' + esc(g.alt || "") + '">' : '<span class="lg-name">' + txt(g.alt) + '</span>';
        return addrOk(g.href) ? '<a class="lg" href="' + esc(hrefOf(g.href)) + '" data-adh-b="logos.' + r.i + '">' + inner + '</a>' : '<span class="lg" data-adh-b="logos.' + r.i + '">' + inner + '</span>';
      }).join("");
      var e = get(st, "eyebrow", "");
      return libSec("", '<div class="lgrow' + (get(st, "colour", "one") === "own" ? " lgrow--own" : "") + '">' + (e ? '<p class="kicker">' + txt(e) + '</p>' : "") + '<div class="lgs">' + items + '</div></div>');
    };
    S.picture = function (st) {
      var cap = get(st, "caption", "");
      return libSec("", '<figure class="pic' + (get(st, "size", "") === "contained" ? " pic--narrow" : "") + '">' + picOf(st, "Photograph", "16/9") + (cap ? '<figcaption>' + txt(cap) + '</figcaption>' : "") + '</figure>');
    };
    S["text-picture"] = function (st) {
      var cap = get(st, "caption", "");
      return libSec("", '<div class="tp' + (get(st, "side", "right") === "left" ? " tp--flip" : "") + '"><div class="tp-words">' + headBlock(st) + '<div class="tp-body">' + paras(get(st, "body", "")) + '</div>' + link(get(st, "link", ""), get(st, "href", "")) + '</div>' +
        '<figure class="tp-pic">' + picOf(st, "Photograph", "4/5") + (cap ? '<figcaption>' + txt(cap) + '</figcaption>' : "") + '</figure></div>');
    };
    S.artworks = function (st) {
      var items = liveRows(get(st, "artworks", [])).map(function (r, k) {
        var w = r.x, tag = addrOk(w.href) ? "a" : "div", line = [w.year, w.medium].filter(Boolean).join(", ");
        return '<' + tag + ' class="aw"' + (tag === "a" ? ' href="' + esc(hrefOf(w.href)) + '"' : "") + ' data-adh-b="artworks.' + r.i + '">' + picOf(w, w.title || "Artwork " + (k + 1), "4/5") +
          '<h3>' + (w.title ? txt(w.title) : '<span class="tbc">' + W("missing.title", "Title to confirm") + '</span>') + '</h3>' + (line ? '<p class="aw-d">' + txt(line) + '</p>' : "") + (w.size ? '<p class="aw-d">' + txt(w.size) + '</p>' : "") + (w.note ? '<p class="aw-n">' + txt(w.note) + '</p>' : "") + '</' + tag + '>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="lgrid lgrid--' + per(st) + '">' + items + '</div>');
    };
    S.exhibitions = function (st) {
      var cards = liveRows(get(st, "shows", [])).map(function (r) {
        var x = r.x;
        return '<li class="ecard" data-adh-b="shows.' + r.i + '">' + (x.place ? '<p class="kicker">' + txt(x.place) + '</p>' : "") + '<h3>' + rep(x) + txt(x.title || "") + '</h3><dl><div><dt>' + W("item.dates", "Dates:") + ' </dt><dd>' + (x.dates ? txt(x.dates) : W("missing.tbc", "To confirm")) + '</dd></div></dl>' +
          (x.kind ? '<span class="badge">' + txt(x.kind) + '</span>' : "") + (x.href && addrOk(x.href) ? ' <a class="tlink ecard-src" href="' + esc(hrefOf(x.href)) + '" rel="noopener">' + W("btn.source", "Source") + '</a>' : "") + '</li>';
      }).join("");
      return libSec("", headBlock(st) + '<ul class="egrid">' + cards + '</ul>');
    };
    S.career = function (st) {
      var rows = liveRows(get(st, "events", [])).map(function (r) {
        var x = r.x;
        return '<li class="car-row" data-adh-b="events.' + r.i + '"><span class="car-when">' + (x.when ? txt(x.when) : '<span class="tbc">' + W("missing.tbc", "To confirm") + '</span>') + '</span><span class="car-what">' + rep(x) + txt(x.what || "") +
          (x.href && addrOk(x.href) ? ' <a class="tlink" href="' + esc(hrefOf(x.href)) + '" rel="noopener">' + W("btn.source", "Source") + '</a>' : "") + '</span></li>';
      }).join("");
      return libSec("", headBlock(st) + '<ol class="car">' + rows + '</ol>');
    };
    S.press = function (st) {
      var items = liveRows(get(st, "quotes", [])).filter(function (r) { return r.x.quote; }).map(function (r) {
        var x = r.x, by = [x.who, x.publication, x.date].filter(Boolean).map(txt).join(", ");
        return '<figure class="lcard pq" data-adh-b="quotes.' + r.i + '"><blockquote>“' + txt(String(x.quote).trim()) + '”</blockquote>' + (by ? '<figcaption>' + by + '</figcaption>' : "") + (x.href && addrOk(x.href) ? '<a class="tlink" href="' + esc(hrefOf(x.href)) + '" rel="noopener">' + W("btn.read-source", "Read it at the source") + '</a>' : "") + '</figure>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="lgrid lgrid--2">' + items + '</div>');
    };
    S.visit = function (st) {
      var mw = get(st, "map_words", ""), m = String(get(st, "map", "") || ""), map = mw && /^https:\/\//i.test(m) ? '<a class="tlink" href="' + esc(m) + '" target="_blank" rel="noopener">' + txt(mw) + '</a>' : "";
      var cards = liveRows(get(st, "details", [])).map(function (r, k) {
        return '<div class="lcard vis" data-adh-b="details.' + r.i + '"><p class="kicker">' + txt(r.x.title || "") + '</p><p class="vis-words">' + (r.x.text ? txt(String(r.x.text).trim()).replace(/\n/g, "<br>") : '<span class="tbc">' + W("missing.to-add", "To add") + '</span>') + '</p>' + (k === 0 ? map : "") + '</div>';
      }).join("");
      return libSec("", headBlock(st) + '<div class="lgrid lgrid--3">' + cards + '</div>' + (cards ? "" : map));
    };
    S["contact-form"] = function (st) {
      var topics = (Array.isArray(get(st, "topics", [])) ? st.topics : []).map(function (t, i) { return { t: t, i: i }; }).filter(function (x) { return typeof x.t === "string" && x.t.trim(); });
      var t = get(st, "text", "");
      return libSec("", '<div class="mform"><div>' + headBlock(st) + (t ? '<p class="dek">' + txt(String(t).trim()) + '</p>' : "") + '</div>' +
        '<form class="mf" data-mailform="contact" data-email="' + esc(mailTo()) + '" novalidate><div class="mf-row"><div class="field"><label for="cf-name">' + W("form.name", "Your name") + '</label><input id="cf-name" name="name" type="text" autocomplete="name" required maxlength="120"></div><div class="field"><label for="cf-email">' + W("form.your-email", "Your email address") + '</label><input id="cf-email" name="email" type="email" autocomplete="email" required maxlength="254"></div></div>' +
        (topics.length ? '<div class="field"><label for="cf-topic">' + W("form.topic", "What it is about") + '</label><select id="cf-topic" name="topic">' + topics.map(function (x) { return '<option data-adh-b="topics.' + x.i + '">' + txt(x.t.trim()) + '</option>'; }).join("") + '</select></div>' : "") +
        '<div class="field"><label for="cf-message">' + W("form.message", "Your message") + '</label><textarea id="cf-message" name="message" rows="6" required maxlength="5000"></textarea></div>' +
        '<div class="hp" aria-hidden="true" inert><label>Leave this box empty<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div><div><button class="btn" type="submit">' + (get(st, "button", "") ? txt(get(st, "button", "")) : W("btn.send", "Send message")) + '</button><p class="mf-note" role="status">' + W("form.note-contact", "", { email: esc(mailTo()) }) + '</p></div></form></div>');
    };

    // In the editor each section is marked, so a click on the page can find it.
    var SEC_CSS;
    // A section's own CSS (set in the editor), kept inside that section: every rule is limited to it.
    function scopeCss(css, scope) {
      var s = String(css || "").replace(/[<>\\]/g, "").replace(/url\s*\(/gi, "none("), out = "", i = 0;
      while (i < s.length) {
        var open = s.indexOf("{", i); if (open < 0) break;
        var sel = s.slice(i, open).replace(/[;}]/g, " ").trim(), depth = 1, j = open + 1;
        while (j < s.length && depth) { if (s[j] === "{") depth++; else if (s[j] === "}") depth--; j++; }
        var body = s.slice(open + 1, depth ? j : j - 1);
        if (/^@(media|supports|container)\b/i.test(sel)) out += sel + "{" + scopeCss(body, scope) + "}\n";
        else if (/^@(-webkit-)?keyframes\b/i.test(sel)) out += sel + "{" + body + "}\n";
        else if (sel && sel.charAt(0) !== "@") out += sel.split(",").map(function (x) { x = x.trim(); return /^:scope\b/.test(x) ? scope + x.slice(6) : /^&/.test(x) ? scope + x.slice(1) : scope + " " + x; }).join(", ") + " {" + body + "}\n";
        i = j;
      }
      return out;
    }
    function cssMark(html, sec) {
      if (!sec || !sec.css || !String(sec.css).trim()) return html;
      (SEC_CSS = SEC_CSS || []).push(scopeCss(sec.css, '[data-css="' + sec.id + '"]'));
      return html.replace(/^(\s*<[a-z]+)/, '$1 data-css="' + sec.id + '"');
    }
    function secCssTag() { var t = SEC_CSS && SEC_CSS.length ? '<style data-sec-css>\n' + SEC_CSS.join("") + '</style>\n' : ""; SEC_CSS = []; return t; }
    function mark(html, id) { return opts.mark ? html.replace(/^(\s*<[a-z]+)/, '$1 data-adh="' + id + '"') : html; }
    // A second copy of a section gets its own names for anything already used
    // higher up the page, so its filters, form and links work on their own.
    function own(html, sid, seen) {
      var clash = {};
      html.replace(/ id="([^"]+)"/g, function (m, x) { if (seen[x]) clash[x] = 1; return m; });
      var names = Object.keys(clash);
      if (names.length) {
        var pre = String(sid).replace(/[^a-z0-9-]/gi, "-") + "--";
        html = html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"/g, function (m, a, x) { return clash[x] ? " " + a + '="' + pre + x + '"' : m; })
          .replace(/ href="#([^"]+)"/g, function (m, x) { return clash[x] ? ' href="#' + pre + x + '"' : m; });
      }
      html.replace(/ id="([^"]+)"/g, function (m, x) { seen[x] = 1; return m; });
      return html;
    }
    function sectionsPage(key) {
      var pg = PAGES.pages[key], parts = [], top = [], lead = true, seen = {};
      (pg.sections || []).forEach(function (sec) {
        if (!sec || sec.visible === false || !S[sec.type]) return;
        var html = mark(cssMark(own(S[sec.type](sec.settings || {}, { id: sec.id, page: key }), sec.id, seen), sec), sec.id);
        if (lead && sec.type === "announcement") top.push(html); else { lead = false; parts.push(html); }
      });
      if (!parts.length && opts.mark) parts.push('<section class="sec sec--lib sec--empty"><div class="wrap"><p class="dek">This page has no sections yet. Add one from the list on the left.</p></div></section>');
      return page(pg.path, (pg.title || NAME()), pg.description || "", (pg.own ? top.concat(parts) : parts).join("\n  "), { top: pg.own ? "" : top.join("\n"), own: !!pg.own });
    }
    // ----- an article, an artist, and the two list pages -----
    function M(h, id) { return opts.mark ? h.replace(/^(\s*<[a-z]+)/, '$1 data-adh="' + id + '"') : h; }
    function tplOf(kind, slug) {
      var all = ((PAGES.templates || {})[kind]) || {}, o = opts.tpl;
      var id = o && o.kind === kind && all[o.id] ? o.id : ((((PAGES.assign || {})[kind]) || {})[slug] || "default");
      return all[id] || all["default"] || null;
    }
    // A setting in a template can take its value from the page it is drawn on ("connect stored data").
    function pageFill(v, kind, it) {
      if (!it) return v;
      if (Array.isArray(v)) return v.map(function (x) { return pageFill(x, kind, it); });
      if (v && typeof v === "object") { var o = {}; Object.keys(v).forEach(function (k) { o[k] = pageFill(v[k], kind, it); }); return o; }
      if (typeof v !== "string" || v.indexOf("{page.") < 0) return v;
      if (v === "{page.artist}") return kind === "artist" ? it.slug : (it.artist || "");
      if (v === "{page.article}") return kind === "article" ? it.slug : "";
      var plain = function (x) { return String(x == null ? "" : x).replace(/<[^>]*>/g, "").replace(/[<>]/g, ""); };
      return v.split("{page.title}").join(plain(kind === "artist" ? it.name : it.title)).split("{page.summary}").join(plain(kind === "artist" ? it.line : it.summary));
    }
    function tplWrap(kind, slug, inner) {
      var t = tplOf(kind, slug); if (!t || !Array.isArray(t.sections)) return inner;
      var item = kind === "article" ? articleOf(slug) : artistOf(slug), placed = false, seen = {};
      inner.replace(/ id="([^"]+)"/g, function (m, x) { seen[x] = 1; return m; });
      var out = t.sections.map(function (sec) {
        if (sec && sec.type === "main") { placed = true; return inner; }
        if (!sec || sec.visible === false || !S[sec.type]) return "";
        return mark(cssMark(own(S[sec.type](pageFill(sec.settings || {}, kind, item), { id: sec.id, page: "tpl" }), sec.id, seen), sec), sec.id);
      });
      if (!placed) out.unshift(inner);
      return out.filter(Boolean).join("\n");
    }
    function or(v, words) { v = String(v == null ? "" : v).trim(); return v || words; }
    function figure(x, desc) {
      if (!x.image && !opts.mark) return "";
      var z = x.image ? sizeOf(x.image) : null, small = z && (z.w < 1100 || z.h > z.w * 0.8);
      return '<figure class="story-pic' + (small ? ' story-pic--own' : "") + '"' + (small ? ' style="--own:' + Math.min(z.w, Math.round(z.w * 520 / z.h)) + 'px"' : "") + '>' + (small ? '<img class="ph-img" src="' + esc(opts.imageSrc ? opts.imageSrc(x.image) : "@@assets/images/" + x.image) + '" alt="' + esc(x.alt || "") + '"' + sizeAttr(x.image) + '>' : picOf(x, desc, "16/9")) + (String(x.credit || "").trim() ? '<figcaption>' + txt(x.credit) + '</figcaption>' : (opts.mark ? '<figcaption>[Credit]</figcaption>' : "")) + '</figure>';
    }
    function sourceList(list) {
      var rows = (list || []).filter(function (x) { return x && String(x.title || "").trim(); });
      if (!rows.length) return opts.mark ? '<p class="label" data-reveal>' + W("item.sources", "Sources") + '</p><p class="how">[Add the sources this page rests on]</p>' : "";
      return '<p class="label" data-reveal>' + W("item.sources", "Sources") + '</p><ul class="sources" data-reveal>' + rows.map(function (x, i) {
        var t = txt(x.title) + [x.publisher, x.date].filter(function (y) { return String(y || "").trim(); }).map(function (y) { return ", " + txt(y); }).join("");
        return '<li data-adh-b="sources.' + i + '">' + (/^https?:\/\//i.test(String(x.href || "")) ? '<a href="' + esc(x.href) + '" rel="noopener">' + t + '</a>' : t) + '</li>';
      }).join("") + '</ul>';
    }
    // The subjects a story is filed under, in the order chosen; an older story may name one artist instead.
    function subjectsOf(a) {
      var list = Array.isArray(a.subjects) ? a.subjects : a.artist ? [a.artist] : [];
      return list.map(function (x) { return artistOf(String(x)); }).filter(function (x, i, all) { return x && (opts.mark || x.hidden !== true) && all.indexOf(x) === i; });
    }
    // The page of the console that lists one section's stories, so a story's label leads there.
    function sectionHref(kick) {
      var k = String(kick || "").trim().toLowerCase(), hit = "";
      if (k) Object.keys(PAGES.pages || {}).forEach(function (key) {
        var pg = PAGES.pages[key];
        if (!hit && (pg.sections || []).some(function (x) { return x && x.visible !== false && x.type === "tac-latest" && String((x.settings || {}).only || "").trim().toLowerCase() === k; })) hit = "@@" + String(pg.path || "").replace(/index\.html$/, "");
      });
      return hit || (k ? storiesHref() : "");
    }
    // Related reading, worked out from the subjects each story is filed under.
    function relatedStories(a, n, skip) {
      var mine = subjectsOf(a), live = ARTICLES.filter(function (b) { return b !== a && b.hidden !== true && (skip || []).indexOf(b) < 0; });
      return live.map(function (b, i) { return [b, subjectsOf(b).filter(function (x) { return mine.indexOf(x) >= 0; }).length, i]; })
        .filter(function (r) { return r[1] > 0; }).sort(function (x, y) { return y[1] - x[1] || x[2] - y[2]; }).slice(0, n).map(function (r) { return r[0]; });
    }
    function relSection(id, heading, inner) {
      return inner ? '\n    <section class="all-features related" aria-labelledby="' + id + '"><p class="label" id="' + id + '" data-reveal>' + heading + '</p>' + inner + '</section>' : "";
    }
    // The story's own headings, each given an address, and a list of them to jump between.
    function storyContents(body) {
      var used = {}, items = [];
      var out = body.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, function (m, attrs, inner) {
        if (/\sid=/.test(attrs)) return m;
        var t = inner.replace(/<[^>]*>/g, "").trim(), id = "s-" + (slug(t) || "part").slice(0, 60), k = id, n = 2;
        while (used[k]) k = id + "-" + n++;
        used[k] = 1; items.push([k, t]);
        return '<h2' + attrs + ' id="' + k + '">' + inner + '</h2>';
      });
      var html = items.length >= 3 && !opts.mark ? '<nav class="story-toc" aria-labelledby="toc-h"><p class="label" id="toc-h">' + W("item.contents", "In this story") + '</p><ol>' + items.map(function (x) { return '<li><a href="#' + x[0] + '">' + txt(x[1]) + '</a></li>'; }).join("") + '</ol></nav>' : "";
      return { body: out, html: html };
    }
    function articlePage(a) {
      var subs = subjectsOf(a), i = ARTICLES.indexOf(a), chosen = a.next ? articleOf(a.next) : null;
      var nxt = chosen && chosen !== a && chosen.hidden !== true ? chosen : ARTICLES.length > 1 ? ARTICLES[(i + 1) % ARTICLES.length] : null;
      if (nxt === a) nxt = null;
      var kick = String(a.kicker || "").trim(), date = String(a.date || "").trim(), how = String(a.how || "").trim(), when = Date.parse(date + " 12:00 UTC");
      var label = kick ? '<a href="' + sectionHref(kick) + '">' + txt(kick) + '</a>' : "";
      var toc = storyContents(String(a.body || ""));
      // the column beside the story on wide screens: what it is filed under, what to read next, and more like it
      var railRel = opts.mark ? [] : relatedStories(a, 4, nxt ? [nxt] : []);
      var rail = opts.mark ? "" : '<aside class="story-rail" aria-label="' + W("sr.rail", "About this story") + '">' +
        (subs.length ? '<div class="rail-part"><p class="label">' + W("item.filed", "Filed under") + '</p><p class="rail-links">' + subs.map(function (x) { return '<a href="@@' + P.artists + '/' + esc(x.slug) + '/">' + txt(or(x.name, "[Subject]")) + '</a>'; }).join("") + '</p></div>' : "") +
        (nxt ? '<div class="rail-part"><p class="label">' + W("btn.read-next", "Read next") + '</p><a class="rail-story" href="@@' + P.articles + '/' + esc(nxt.slug) + '/">' + (nxt.image ? '<img src="@@assets/images/' + esc(nxt.image) + '" alt=""' + sizeAttr(nxt.image) + ' loading="lazy" decoding="async">' : "") + '<span>' + txt(or(nxt.title, "[Story title]")) + '</span></a></div>' : "") +
        (railRel.length ? '<div class="rail-part"><p class="label">' + (subs.length === 1 ? W("rel.more-subject", "More on {name}", { name: txt(subs[0].name) }) : W("rel.more", "More like this")) + '</p><ul class="rail-list">' + railRel.map(function (b) { return '<li><a href="@@' + P.articles + '/' + esc(b.slug) + '/">' + txt(b.title) + '</a></li>'; }).join("") + '</ul></div>' : "") + '</aside>';
      var main = '<article class="article">\n    ' + M('<header class="article-head">' + (label ? '<p class="label" data-reveal>' + label + '</p>' : "") + '<h1 data-reveal>' + txt(or(a.title, "[Story title]")) + '</h1>' +
        '<p class="byline" data-reveal>' + W("item.byline", "By {site}.", { site: txt(NAME()) }) + '</p></header>', "words") + '\n    ' +
        M(figure(a, or(a.alt, "[What the photograph shows]")), "picture") + '\n    ' +
        '<div class="story-layout">' + toc.html + '<div class="story-main">' +
        M('<div class="prose"><p class="standfirst" data-reveal>' + txt(or(a.summary, "[One or two sentences that sum up the story]")) + '</p>' + (String(a.body || "").replace(/<[^>]*>/g, "").trim() ? toc.body : "<p>[Write the story here]</p>") + '</div>', "body") +
        (nxt ? '\n    <aside class="next" aria-labelledby="next-title"><p class="label" id="next-title" data-reveal>' + W("btn.read-next", "Read next") + '</p><p data-reveal><a class="story" href="@@' + P.articles + '/' + esc(nxt.slug) + '/">' + txt(or(nxt.title, "[Story title]")) + '</a></p>' + (String(nxt.kicker || "").trim() ? '<p class="where" data-reveal>' + txt(nxt.kicker) + '</p>' : "") + '</aside>' : "") + '\n    ' +
        M('<footer class="filed">' + (how ? '<p class="how" data-reveal>' + txt(how) + '</p>' : (opts.mark ? '<p class="how">[A line on how the story was reported]</p>' : "")) + sourceList(a.sources) +
          (subs.length ? '<p class="label" data-reveal>' + W("item.filed", "Filed under") + '</p><p class="topic-links" data-reveal>' + subs.map(function (x) { return '<a href="@@' + P.artists + '/' + esc(x.slug) + '/">' + txt(or(x.name, "[Subject]")) + '</a>'; }).join("\n") + '</p>' : "") + '</footer>', "sources") + '</div>' + rail + '</div>' +
        (opts.mark ? "" : (function () {
          var rel = relatedStories(a, 3, nxt ? [nxt] : []);
          var same = rel.length < 3 && String(a.kicker || "").trim() ? ARTICLES.filter(function (b) { return b !== a && b !== nxt && b.hidden !== true && rel.indexOf(b) < 0 && String(b.kicker || "").trim() === String(a.kicker || "").trim(); }).slice(0, 3 - rel.length) : [];
          return relSection("more-like-this", rel.length && subs.length === 1 ? W("rel.more-subject", "More on {name}", { name: txt(subs[0].name) }) : W("rel.more", "More like this"), rel.concat(same).length ? '<ul class="feature-grid">' + rel.concat(same).map(function (b) { return storyCard(b, true); }).join("") + '</ul>' : "");
        })()) + '\n  </article>';
      main = tplWrap("article", a.slug, main); AO_KIND = "article";
      var aDesc = String(a.description || "").trim() || String(a.summary || "");
      return page(P.articles + "/" + a.slug + "/index.html", or(a.title, "[Story title]") + " | " + NAME(), aDesc, main,
        { head: articleLd("Article", P.articles + "/" + a.slug + "/", a.title, aDesc, a.date, a.image, subs), image: a.image, lastmod: isoDate(a.date) });
    }
    // A subject page: its name and introduction, then every story filed under it.
    function artistPage(x) {
      var about = ARTICLES.filter(function (a) { return subjectsOf(a).indexOf(x) >= 0; });
      var rows = (x.details || []).filter(function (d) { return Array.isArray(d) && String(d[0] || "").trim(); });
      var dl = rows.length ? '<dl class="details">' + rows.map(function (d, i) { return '<div data-adh-b="details.' + i + '"><dt>' + txt(d[0]) + '</dt><dd>' + txt(d[1] || "") + '</dd></div>'; }).join("") + '</dl>' : (opts.mark ? '<dl class="details"><div><dt>[Detail, such as Based in]</dt><dd>[What it is]</dd></div></dl>' : "");
      var hasAbout = String(x.about || "").replace(/<[^>]*>/g, "").trim(), srcs = sourceList(x.sources);
      var main = '<article class="subject">\n    ' + M('<section class="page-head"><p class="label" data-reveal>' + W("item.subject", "Read by subject") + '</p><h1 data-reveal>' + txt(or(x.name, "[Subject]")) + '</h1><p class="intro" data-reveal>' + txt(or(x.line, "[A line about what is filed here]")) + '</p></section>', "words") + '\n    ' +
        M(figure(x, "Picture for " + or(x.name, "the subject")), "picture") +
        '<div class="subject-body' + (dl && (hasAbout || opts.mark) ? " has-details" : "") + '">' +
        (hasAbout || opts.mark ? '\n    ' + M('<div class="prose">' + (hasAbout ? x.about : "<p>[More about the subject, if it needs it]</p>") + '</div>', "about") : "") +
        (dl ? '\n    ' + M('<div class="prose prose-details">' + dl + '</div>', "details") : "") + '</div>' +
        '\n    <section class="all-features" aria-label="' + W("item.stories-about", "Stories filed under {name}", { name: esc(or(x.name, "the subject")) }) + '">' + (about.length ? '<ul class="feature-grid">' + about.map(function (a) { return storyCard(a, true); }).join("") + '</ul>' : '<p class="where">[Stories filed under this subject appear here]</p>') + '</section>' +
        (srcs ? '\n    ' + M('<footer class="filed">' + srcs + '</footer>', "sources") : "") +
        (opts.mark ? "" : (function () {
          // the subjects most often filed beside this one
          var tally = [];
          about.forEach(function (a) { subjectsOf(a).forEach(function (y) { if (y === x) return; var t = tally.filter(function (r) { return r[0] === y; })[0]; if (t) t[1]++; else tally.push([y, 1]); }); });
          tally.sort(function (p, q) { return q[1] - p[1]; });
          var near = tally.slice(0, 8).map(function (r) { return '<a href="@@' + P.artists + '/' + esc(r[0].slug) + '/">' + txt(r[0].name) + '</a>'; });
          return near.length ? '\n    <footer class="filed related"><p class="label" data-reveal>' + W("rel.alongside", "Often filed alongside") + '</p><p class="topic-links" data-reveal>' + near.join("\n") + '</p></footer>' : "";
        })()) + '\n  </article>';
      main = tplWrap("artist", x.slug, main); AO_KIND = "artist";
      return page(P.artists + "/" + x.slug + "/index.html", or(x.name, "[Subject]") + " | " + NAME(), String(x.line || ""), main, { head: listLd(P.artists + "/" + x.slug + "/", x.name, x.line, aboutLd(x)), image: x.image });
    }
    // All the stories as cards, with a word for each small line to show only those; or every artist.
    function listPage(k) {
      var w = listWords(k), items = k === "articles" ? ARTICLES : ARTISTS.slice().sort(byName);
      var head = M('<section class="page-head">' + (String(w.eyebrow || "").trim() ? '<p class="label" data-reveal>' + txt(w.eyebrow) + '</p>' : "") + '<h1 data-reveal>' + w.heading.map(txt).join("<br>") + '</h1>' + (String(w.intro || "").trim() ? '<p class="intro" data-reveal>' + txt(w.intro) + '</p>' : "") + '</section>', "listhead");
      var grid;
      if (!items.length) grid = '<p class="where">' + (k === "articles" ? "[No stories yet]" : "[No subjects yet]") + '</p>';
      else if (k === "articles") {
        var kinds = []; items.forEach(function (a) { var t = String(a.kicker || "").trim(); if (t && kinds.indexOf(t) < 0) kinds.push(t); });
        var filter = kinds.length > 1 ? filterBar(kinds) : "";
        grid = filter + '<ul class="feature-grid" data-stories>' + items.map(function (a) { return storyCard(a, true).replace("<li>", '<li data-kind="' + esc(String(a.kicker || "").trim().toLowerCase()) + '">'); }).join("") + '</ul>';
      } else grid = '<ul class="feature-grid">' + items.map(function (x) { return '<li><a class="story" href="@@' + P.artists + '/' + esc(x.slug) + '/">' + txt(or(x.name, "[Subject]")) + '</a>' + (String(x.line || "").trim() ? '<p class="blurb">' + txt(x.line) + '</p>' : "") + '</li>'; }).join("") + '</ul>';
      return page(P[k] + "/index.html", w.name + " | " + NAME(), String(w.intro || ""), head + '\n  <section class="all-features">' + grid + '</section>', { head: listLd(P[k] + "/", w.name, w.intro) });
    }
    // Search: a page with a search box, and a list of every story and subject for it to look through.
    function searchOn() { return !Object.keys(PAGES.pages || {}).some(function (x) { return PAGES.pages[x].path === "search/index.html"; }); }
    function searchPage() {
      var main = '<section class="page-head search-head"><p class="label">' + W("search.eyebrow", "Search") + '</p><h1>' + W("search.title", "Find a story or an artist") + '</h1>' +
        '<form class="search-form" role="search" action="./" method="get" data-search="index.json"><label class="sr" for="search-q">' + W("search.label", "Search stories and artists") + '</label><input id="search-q" name="q" type="search" placeholder="' + W("search.hint", "Try Kahlo, murals or auction") + '" autocomplete="off" enterkeyhint="search"><button class="btn" type="submit">' + W("search.button", "Search") + '</button></form></section>\n' +
        '  <section class="search-results" aria-labelledby="search-said"><p class="search-said" id="search-said" role="status" aria-live="polite">' + W("search.start", "Type a name, a place or an idea, and every story and subject that mentions it will be listed here.") + '</p><div data-search-out></div>' +
        '<noscript><p class="search-said">' + W("search.noscript", "Search needs JavaScript, which is switched off in this browser. You can still browse") + ' <a href="../' + P.articles + '/">' + W("menu.articles", "All stories") + '</a>.</p></noscript></section>';
      return page("search/index.html", W("search.eyebrow", "Search") + " | " + NAME(), W("search.desc", "Search every story and subject in The Art Correspondent."), main, {});
    }
    function searchIndex() {
      var plain = function (h) { return plainText(String(h || "").replace(/<\/(h2|h3)>/gi, ". ").replace(/<\/(p|li|blockquote)>/gi, " ")); };
      return {
        stories: ARTICLES.map(function (a) { return { u: P.articles + "/" + a.slug + "/", t: plainText(a.title), k: plainText(a.kicker), s: plainText(a.summary), n: subjectsOf(a).map(function (x) { return plainText(x.name); }), b: plain(a.body) }; }),
        subjects: ARTISTS.slice().sort(byName).map(function (x) { return { u: P.artists + "/" + x.slug + "/", t: plainText(x.name), k: x.kind === "theme" ? "Theme" : "Artist", s: plainText(x.line), c: storyCount(x), b: plain(x.about) }; })
      };
    }
    function notFound() {
      var main = '<section class="page-head page-head-tall"><p class="label">' + W("nf.eyebrow", "Page not found") + '</p><h1>' + W("nf.title", "This page has wandered off.") + '</h1><p class="intro">' + W("nf.lede", "The address may have changed, or the story may not be published yet.") + '</p><p><a class="text-link" href="/">' + W("nf.home", "Back to the front page") + '</a></p></section>';
      var pg = page("", "Page not found | " + NAME(), "This page could not be found.", main, { file: "404.html", root: "/" });
      // A missing page should never be indexed or point search engines at another address.
      pg.html = pg.html.replace(/<link rel="canonical"[^>]*>\n/, "").replace(/<meta property="og:url"[^>]*>\n/, "");
      if (!/<meta name="robots"/.test(pg.html)) pg.html = pg.html.replace("<head>\n", "<head>\n<meta name=\"robots\" content=\"noindex\">\n");
      return pg;
    }
    // Every published page: the pages from the page list, then the page for a wrong address.
    function all() {
      var out = [], done = {};
      function p(k) { if (PAGES.pages[k] && !done[k]) { done[k] = 1; out.push(sectionsPage(k)); } }
      p("home"); Object.keys(PAGES.pages || {}).forEach(p);
      // a list page is published once it has something in it, or the menu already leads to it
      ["articles", "artists"].forEach(function (k) {
        var linked = (get(hd(), "links", []) || []).some(function (l) { return Array.isArray(l) && String(l[1] || "").replace(/^\.?\//, "") === P[k] + "/"; });
        if (listOn(k) && ((k === "articles" ? ARTICLES : ARTISTS).length || linked)) out.push(listPage(k));
      });
      ARTICLES.forEach(function (a) { out.push(articlePage(a)); });
      ARTISTS.forEach(function (x) { out.push(artistPage(x)); });
      if (searchOn()) out.push(searchPage());
      out.push(notFound());
      return out;
    }
    // A page at each of the site's old addresses that sends the visitor on to the new one.
    function forwards() {
      var all = D.forward || {}, made = {};
      return Object.keys(all).filter(function (from) { return /^[a-z0-9-]+\.html$/.test(from) && from !== "index.html" && from !== "404.html" && /^([a-z0-9-]+\/)*$/.test(String(all[from])); }).map(function (from) {
        var to = SITE_URL + all[from];
        made[from] = 1;
        return { path: from, html: '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<title>' + txt(NAME()) + '</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="' + esc(to) + '">\n<meta http-equiv="refresh" content="0; url=' + esc(to) + '">\n</head>\n<body>\n<p><a href="' + esc(to) + '">' + W("nf.moved", "This page has moved. Continue to the new address.") + '</a></p>\n</body>\n</html>\n' };
      });
    }
    return {
      all: all, forwards: forwards, searchIndex: searchIndex, sectionsPage: sectionsPage, notFound: notFound, address: SITE_URL, paths: P,
      // in the editor a hidden article or artist can still be opened; on the site it has no page
      articlePage: function (s) { var a = articleOf(s); return a && (opts.mark || a.hidden !== true) ? articlePage(a) : null; },
      featurePage: function (s) { var a = articleOf(s); return a && (opts.mark || a.hidden !== true) ? articlePage(a) : null; },
      artistPage: function (s) { var x = artistOf(s); return x && (opts.mark || x.hidden !== true) ? artistPage(x) : null; },
      listPage: function (k) { return (k === "articles" || k === "artists") && listOn(k) ? listPage(k) : null; },
      // Which page a web address inside the site leads to.
      which: function (path) {
        path = String(path || "").replace(/^\/+/, "").replace(/index\.html$/, "").split("#")[0].split("?")[0];
        var k = Object.keys(PAGES.pages || {}).find(function (x) { return PAGES.pages[x].path === path + (path && !/\/$/.test(path) ? "/" : "") + "index.html"; });
        if (k) return { kind: "page", key: k };
        var m = /^(stories|subjects)\/?$/.exec(path), lk = m && (m[1] === P.articles ? "articles" : "artists"); if (m && listOn(lk)) return { kind: "list", key: lk };
        if ((m = /^stories\/([a-z0-9-]+)\/?$/.exec(path)) && articleOf(m[1])) return { kind: "article", key: m[1] };
        if ((m = /^subjects\/([a-z0-9-]+)\/?$/.exec(path)) && artistOf(m[1])) return { kind: "artist", key: m[1] };
        return null;
      },
    };
  }

  var TAC = { fromFiles: fromFiles, Site: Site, slug: slug, addressOf: addressOf };
  if (typeof module !== "undefined" && module.exports) module.exports = TAC; else root.TAC = TAC;
})(typeof window !== "undefined" ? window : this);
