/* BestKorea 가져오기 버튼(북마클릿). Reddit·YouTube·X 는 페이지 구조를 알고 바로 읽고,
   그 밖의 사이트(중국 사이트 등)는 운영자가 본문과 댓글 하나를 클릭해 고르면 같은 모양의 댓글을 모두 읽는다.
   줄바꿈을 지워 한 줄로 만들므로 // 주석은 쓰지 않는다. */
(function () {
  var O = {{ origin|tojson }};
  var N = {{ cfg.COMMENTS_PER_ITEM|int }};
  var VERSION = 5; /* 버튼 코드 버전: 바뀌면 즐겨찾기 버튼을 다시 등록해야 함 */
  var h = location.hostname, site = null;
  if (/(^|\.)reddit\.com$/.test(h)) { site = "reddit"; }
  else if (/(^|\.)youtube\.com$/.test(h)) { site = "youtube"; }
  else if (/(^|\.)(x|twitter)\.com$/.test(h)) { site = "x"; }
  if (!site) { site = "web"; } /* 그 밖의 사이트: 클릭해서 고르기 */
  if (window.__bestkoreaBusy) { alert("BestKorea: 이미 가져오는 중입니다."); return; }

  /* Reddit 은 바로 읽으므로 새 탭을 먼저 연다. YouTube·X 는 화면을 내리며 읽어야 하는데,
     새 탭이 먼저 열려 이 탭이 가려지면 브라우저가 화면 갱신을 멈춰 댓글이 더 불러와지지 않는다.
     그래서 다 읽은 뒤 운영자가 '수집함으로 보내기'를 누를 때 새 탭을 연다. */
  function openImport() { return window.open(O + "/desk/import?from=bookmarklet", "bestkorea_import"); }
  var w = site === "reddit" ? openImport() : null;
  var payload = null, ready = false, sent = false, box = null, wasHidden = document.hidden;
  document.addEventListener("visibilitychange", function () { if (document.hidden) { wasHidden = true; } });
  window.__bestkoreaBusy = true;

  function status(text, copyText, action) {
    if (!box) {
      box = document.createElement("div");
      box.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;max-width:340px;padding:14px 16px;" +
        "background:#1f4fd8;color:#fff;font:14px/1.5 -apple-system,sans-serif;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.3)";
      document.body.appendChild(box);
    }
    box.textContent = "BestKorea: " + text;
    if (copyText) {
      var b = document.createElement("button");
      b.textContent = "데이터 복사";
      b.style.cssText = "display:block;margin-top:10px;padding:6px 12px;border:0;border-radius:6px;background:#fff;color:#1f4fd8;font-weight:700;cursor:pointer";
      b.onclick = function () {
        navigator.clipboard.writeText(copyText).then(function () { b.textContent = "복사됨 - BestKorea 가져오기 칸에 붙여넣으세요"; });
      };
      box.appendChild(b);
    }
    if (action) {
      var a = document.createElement("button");
      a.textContent = action.label;
      a.style.cssText = "display:block;margin-top:10px;padding:8px 14px;border:0;border-radius:6px;background:#fff;color:#1f4fd8;font-weight:700;font-size:15px;cursor:pointer";
      a.onclick = action.run;
      box.appendChild(a);
    }
  }
  function finish() { window.__bestkoreaBusy = false; setTimeout(function () { if (box) { box.remove(); box = null; } }, 4000); }
  function fail(msg) { window.__bestkoreaBusy = false; if (box) { box.remove(); box = null; } alert("BestKorea: " + msg); if (w) { try { w.close(); } catch (e) {} } }
  function go() {
    if (payload && ready && !sent && w) {
      sent = true;
      w.postMessage({ type: "bestkorea-import", site: site, json: payload }, O);
      status("수집함으로 보냈습니다.");
      finish();
    }
  }
  function deliver(obj, summary) {
    payload = typeof obj === "string" ? obj : JSON.stringify(obj);
    if (w) { go(); waitOrCopy(); return; }
    status((summary || "다 읽었습니다.") + " 아래 버튼을 누르면 BestKorea 수집함으로 보냅니다.", null, {
      label: "수집함으로 보내기",
      run: function () { w = openImport(); go(); waitOrCopy(); status("보내는 중…"); }
    });
  }
  function waitOrCopy() {
    setTimeout(function () {
      if (!sent) {
        status("가져오기 창과 연결되지 않았습니다. 아래 버튼으로 복사한 뒤 BestKorea 가져오기 페이지에 붙여넣으세요.",
               JSON.stringify({ site: site, json: payload }));
        window.__bestkoreaBusy = false;
      }
    }, 6000);
  }
  window.addEventListener("message", function (e) {
    if (e.origin === O && e.data === "bestkorea-ready") { ready = true; go(); }
  });

  function num(s) {
    if (!s) { return 0; }
    var m = String(s).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([KMBW천만억千万亿]?)/i);
    if (!m) { return 0; }
    var mul = { K: 1e3, M: 1e6, B: 1e9, W: 1e4, "천": 1e3, "만": 1e4, "억": 1e8, "千": 1e3, "万": 1e4, "亿": 1e8 }[(m[2] || "").toUpperCase()] || 1;
    return Math.round(parseFloat(m[1]) * mul);
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function text(el) { return el ? (el.innerText || el.textContent || "").trim() : ""; }

  /* ---------------- Reddit: 게시글 주소 + .json ---------------- */
  function grabReddit() {
    var m = location.pathname.match(/^\/r\/[^\/]+\/comments\/[a-z0-9]+/i);
    if (!m) { fail("Reddit 게시글 페이지에서 눌러 주세요."); return; }
    status("Reddit 글과 댓글을 읽는 중…");
    fetch(m[0] + "/.json?limit=100&depth=1&sort=top&raw_json=1", { credentials: "include" })
      .then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.text(); })
      .then(deliver)
      .catch(function (e) { fail("Reddit 데이터를 가져오지 못했습니다 (" + e.message + ")"); });
  }

  /* ---------------- YouTube: 영상 정보 + 화면에 불러온 댓글 ---------------- */
  async function grabYouTube() {
    var vid = location.pathname === "/watch" ? new URLSearchParams(location.search).get("v") : null;
    if (!vid) { fail("YouTube 영상 페이지(youtube.com/watch?v=...)에서 눌러 주세요. 쇼츠는 지원하지 않습니다."); return; }
    var pr = null, player = document.getElementById("movie_player");
    try { if (player && player.getPlayerResponse) { pr = player.getPlayerResponse(); } } catch (e) {}
    if (!pr || !pr.videoDetails || pr.videoDetails.videoId !== vid) { pr = window.ytInitialPlayerResponse; }
    var vd = pr && pr.videoDetails && pr.videoDetails.videoId === vid ? pr.videoDetails : {};
    var mf = (pr && pr.microformat && pr.microformat.playerMicroformatRenderer) || {};
    var y0 = window.scrollY;
    status("댓글을 불러오는 중… (화면이 자동으로 내려갑니다)");
    var section = document.querySelector("ytd-comments#comments") || document.querySelector("ytd-comments");
    if (section) { section.scrollIntoView(); }
    var count = 0, t0 = Date.now(), last = -1, still = 0, stop = "timeout";
    while (Date.now() - t0 < 45000) {
      await sleep(700);
      count = num(text(document.querySelector("ytd-comments-header-renderer #count")));
      var n = document.querySelectorAll("ytd-comment-thread-renderer").length;
      if (n >= N) { stop = "limit"; break; }
      if (n === last) { still += 1; if (still >= 8 && (n > 0 || Date.now() - t0 > 12000)) { stop = "idle"; break; } } else { still = 0; }
      last = n;
      status("댓글 " + n + "개 읽는 중… (화면이 자동으로 내려갑니다)");
      window.scrollTo(0, document.documentElement.scrollHeight);
    }
    var comments = [];
    document.querySelectorAll("ytd-comment-thread-renderer").forEach(function (t) {
      if (comments.length >= N) { return; }
      var body = text(t.querySelector("#content-text"));
      if (body) {
        comments.push({ author: text(t.querySelector("#author-text")), body: body,
                        score: num(text(t.querySelector("#vote-count-middle"))) });
      }
    });
    window.scrollTo(0, y0);
    deliver({
      id: vid,
      title: vd.title || text(document.querySelector("ytd-watch-metadata h1")) || document.title.replace(/ - YouTube$/, ""),
      text: vd.shortDescription || text(document.querySelector("#description-inline-expander")),
      author: vd.author || text(document.querySelector("ytd-channel-name a")),
      published: mf.publishDate || mf.uploadDate || "",
      num_comments: count, comments: comments, debug: { v: VERSION, stop: stop, read: comments.length, hidden: wasHidden }
    }, "댓글 " + comments.length + "개를 읽었습니다.");
  }

  /* ---------------- X: 게시물 + 화면에 불러온 답글 ---------------- */
  async function grabX() {
    var m = location.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/);
    if (!m) { fail("X 게시물 페이지(x.com/아이디/status/숫자)에서 눌러 주세요."); return; }
    var id = m[2];
    function idOf(a) {
      var link = a.querySelector("a[href*='/status/'] time");
      var href = link && link.parentElement ? link.parentElement.getAttribute("href") || "" : "";
      var mm = href.match(/\/status\/(\d+)/);
      return mm ? mm[1] : null;
    }
    function handleOf(a) { var mm = text(a.querySelector("[data-testid='User-Name']")).match(/@([A-Za-z0-9_]{1,15})/); return mm ? mm[1] : ""; }
    function metric(a, testid) {
      var el = a.querySelector("[data-testid='" + testid + "']") || a.querySelector("[data-testid='un" + testid + "']");
      return num(el ? el.getAttribute("aria-label") || text(el) : "");
    }
    status("게시물과 답글을 불러오는 중… (화면이 자동으로 내려갑니다)");
    var main = null, t0 = Date.now();
    while (!main && Date.now() - t0 < 8000) {
      document.querySelectorAll("article[data-testid='tweet']").forEach(function (a) { if (!main && idOf(a) === id) { main = a; } });
      if (!main) { await sleep(500); }
    }
    if (!main) { fail("게시물을 찾지 못했습니다. 페이지가 다 열린 뒤 다시 눌러 주세요."); return; }
    var textEl = main.querySelector("[data-testid='tweetText']");
    var img = main.querySelector("[data-testid='tweetPhoto'] img");
    var userText = text(main.querySelector("[data-testid='User-Name']"));
    var at = userText.indexOf("@" + (handleOf(main) || m[1]));
    var nameLine = (at > 0 ? userText.slice(0, at) : userText.split("\n")[0]).replace(/\s+/g, " ").trim();
    var time = main.querySelector("time");
    var data = {
      id: id, handle: handleOf(main) || m[1], name: nameLine, text: text(textEl),
      lang: textEl ? textEl.getAttribute("lang") || "" : "", image: img ? img.src : "",
      published: time ? time.getAttribute("datetime") : "", num_comments: metric(main, "reply"), comments: []
    };
    /* X 는 스크롤하면 화면 밖 게시물을 지우므로, 문서 안의 절대 위치로 '본문 아래'인지 판단한다 */
    function yOf(el) { return el.getBoundingClientRect().top + window.scrollY; }
    /* '답글 더 보기' 버튼과 '더 찾아보기' 같은 다른 섹션 제목 (X 화면 언어별) */
    var MORE = /(show (more|additional) repl|more replies|show replies|답글 더 보기|답글 더보기|더 많은 답글|추가 답글|답글 보기|답글 표시|返信をさらに表示|さらに返信|显示更多回复|顯示更多回覆|mostrar más respuestas|mostrar mais respostas|weitere antworten|afficher plus de réponses)/i;
    var DISCOVER = /(discover more|더 찾아보기|더 많은 게시물 보기|もっと見つける|发现更多|探索更多|descubre más|descubra mais|mehr entdecken|découvrir plus|en découvrir plus)/i;
    var mainY = yOf(main), endY = Infinity;
    var seen = {}, y0 = window.scrollY, last = 0, still = 0, clicked = 0, stop = "timeout";
    seen[id] = true;
    var notes = [], articles = 0, noText = 0;
    function note(t) { t = (t || "").replace(/\s+/g, " ").trim().slice(0, 60); if (t && notes.indexOf(t) < 0 && notes.length < 12) { notes.push(t); } }
    function collect() {
      document.querySelectorAll("div[data-testid='cellInnerDiv']").forEach(function (cell) {
        var y = yOf(cell);
        if (y <= mainY || y >= endY) { return; }
        var a = cell.querySelector("article[data-testid='tweet']");
        if (!a) {
          var h = cell.querySelector("h2");
          note(text(cell)); /* 진단용: 글이 아닌 칸(버튼·제목)의 문구 */
          if (h && DISCOVER.test(text(h))) { endY = y; } /* 다른 섹션이 시작되면 거기까지만 */
          return;
        }
        var rid = idOf(a);
        if (!rid) { note("[ID 없는 게시물] " + text(a)); return; }
        if (seen[rid]) { return; }
        seen[rid] = true;
        articles += 1;
        if (!a.querySelector("[data-testid='tweetText']")) { noText += 1; }
        var body = text(a.querySelector("[data-testid='tweetText']"));
        if (body) { data.comments.push({ author: "@" + handleOf(a), body: body, score: metric(a, "like"), y: y }); }
      });
      data.comments = data.comments.filter(function (c) { return c.y < endY; });
    }
    function clickMore() {
      var n = 0;
      document.querySelectorAll("div[data-testid='cellInnerDiv'] [role='button'], div[data-testid='cellInnerDiv'] button").forEach(function (btn) {
        if (btn.__bestkorea || btn.closest("article")) { return; }
        var y = yOf(btn);
        if (y > mainY && y < endY && MORE.test(text(btn))) { btn.__bestkorea = true; btn.click(); n += 1; }
      });
      return n;
    }
    t0 = Date.now();
    while (true) {
      collect();
      if (data.comments.length >= N * 2) { stop = "limit"; break; }
      if (Date.now() - t0 > 45000) { stop = "timeout"; break; }
      var pressed = clickMore();
      clicked += pressed;
      var atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 10;
      var pastEnd = endY !== Infinity && window.scrollY + window.innerHeight >= endY;
      if (data.comments.length > last || pressed) { still = 0; }
      else if (atBottom || pastEnd) {
        still += 1;
        if (still >= 10) { stop = endY !== Infinity ? "section" : "idle"; break; }
        if (!pastEnd && still % 3 === 0) { window.scrollBy(0, -window.innerHeight); await sleep(400); } /* 위로 조금 올렸다 내려 X 가 다음 답글을 불러오게 함 */
      }
      last = data.comments.length;
      status("답글 " + data.comments.length + "개 읽는 중… (화면이 자동으로 내려갑니다)");
      if (!pastEnd) { window.scrollBy(0, window.innerHeight * 0.8); }
      await sleep(pressed ? 1500 : 700);
    }
    window.scrollTo(0, y0);
    data.comments.forEach(function (c) { delete c.y; });
    data.debug = { v: VERSION, stop: stop, clicked: clicked, read: data.comments.length, articles: articles, hidden: wasHidden,
                   no_text: noText, notes: notes, logged_in: !!(document.querySelector("[data-testid='SideNav_AccountSwitcher_Button']") ||
                                 /(^|; )twid=/.test(document.cookie)) };
    deliver(data, "답글 " + data.comments.length + "개를 읽었습니다.");
  }

  /* ---------------- 그 밖의 사이트: 클릭해서 고르기 ---------------- */
  function pick(prompt) {
    return new Promise(function (resolve, reject) {
      var last = null;
      status(prompt + " (취소: Esc)");
      function clear() { if (last) { last.style.outline = last.__bkOutline || ""; last = null; } }
      function over(e) {
        if (box && box.contains(e.target)) { return; }
        clear(); last = e.target; last.__bkOutline = last.style.outline; last.style.outline = "3px solid #CD2E3A";
      }
      function click(e) {
        if (box && box.contains(e.target)) { return; }
        e.preventDefault(); e.stopPropagation(); var el = e.target; done(); resolve(el);
      }
      function key(e) { if (e.key === "Escape") { done(); reject(new Error("취소했습니다")); } }
      function done() {
        clear();
        document.removeEventListener("mouseover", over, true);
        document.removeEventListener("click", click, true);
        document.removeEventListener("keydown", key, true);
      }
      document.addEventListener("mouseover", over, true);
      document.addEventListener("click", click, true);
      document.addEventListener("keydown", key, true);
    });
  }
  var NOISE_CLASS = /^(active|hover|selected|current|first|last|odd|even|show|open|on|focus)$/i;
  function classes(el) {
    return Array.prototype.filter.call(el.classList || [], function (c) { return !NOISE_CLASS.test(c) && !/\d{3,}/.test(c); }).sort();
  }
  function sig(el) { return el.tagName + "|" + classes(el).join("."); }
  /* 클릭한 곳에서 위로 올라가며, 같은 모양의 형제가 있는 요소(= 댓글 한 개)를 찾는다 */
  function commentItem(el) {
    for (var node = el, i = 0; node && node.parentElement && node !== document.body && i < 12; i++, node = node.parentElement) {
      var s = sig(node);
      var same = Array.prototype.filter.call(node.parentElement.children, function (c) { return c !== node && sig(c) === s; });
      if (same.length && text(node).length > 0) { return node; }
    }
    return null;
  }
  function similar(item) {
    var cls = classes(item), s = sig(item), list;
    if (cls.length) {
      list = document.querySelectorAll(item.tagName.toLowerCase() + cls.map(function (c) { return "." + CSS.escape(c); }).join(""));
    } else {
      list = item.parentElement.children;
    }
    var found = Array.prototype.filter.call(list, function (c) { return sig(c) === s; });
    /* 답글 안의 답글처럼 겹친 것은 바깥 것만 */
    return found.filter(function (c) { return !found.some(function (o) { return o !== c && o.contains(c); }); });
  }
  var META_LINE = /^((\d+\s*(秒|分钟|小时|天|周|个月|年)前)|刚刚|昨天.*|前天.*|\d{1,4}[-/.年]\d{1,2}([-/.月]\d{1,2}日?)?(\s+\d{1,2}:\d{2})?|\d{1,2}:\d{2}|回复|赞|点赞|踩|举报|分享|展开|收起|删除|翻译|查看翻译|IP属地.*|来自.*|[\d.,]+\s*[万千wWkK]?)$/;
  function parseComment(el) {
    var lines = (el.innerText || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) { return null; }
    var author = "";
    var cand = Array.prototype.find.call(el.querySelectorAll("a, [class*=name], [class*=user], [class*=author], [class*=nick]"), function (a) {
      var t = text(a); return t && t.length <= 30 && t.indexOf("\n") < 0;
    });
    if (cand) { author = text(cand); }
    var likeEl = el.querySelector("[class*=like], [class*=zan], [class*=digg], [class*=vote], [class*=agree], [class*=praise], [class*=thumb]");
    /* 본문: 작성자·좋아요를 품지 않은 하위 요소 중 글자가 가장 긴 것 (시간·답글 같은 꼬리표가 섞이지 않게) */
    var best = "";
    Array.prototype.forEach.call(el.querySelectorAll("*"), function (d) {
      if ((cand && d.contains(cand)) || (likeEl && d.contains(likeEl))) { return; }
      var t = text(d);
      if (t.length > best.length && t !== author && !META_LINE.test(t)) { best = t; }
    });
    var body = best.length >= 2 ? best : lines.filter(function (l) { return l !== author && !META_LINE.test(l); }).join("\n");
    return body ? { author: author || "익명", body: body, score: likeEl ? num(text(likeEl)) : 0 } : null;
  }
  function scroller(el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var st = getComputedStyle(n);
      if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 20) { return n; }
    }
    return null;
  }
  var MORE_WEB = /^(加载更多|查看更多评论|展开更多评论|更多评论|点击加载更多|查看全部\d*条?评论|展开\d*条回复|load more|show more comments)/i;
  async function grabWeb() {
    var bodyEl = await pick("① 게시물 제목이나 본문을 클릭하세요");
    for (var i = 0; i < 4 && text(bodyEl).length < 30 && bodyEl.parentElement; i++) { bodyEl = bodyEl.parentElement; }
    var clicked = await pick("② 댓글 하나를 클릭하세요 (같은 모양의 댓글을 모두 찾습니다)");
    var item = commentItem(clicked);
    if (!item) { fail("댓글 목록을 찾지 못했습니다. 댓글 글자 부분을 정확히 클릭해 다시 시도해 주세요."); return; }
    var h1 = document.querySelector("h1");
    var ogImg = document.querySelector("meta[property='og:image']");
    var img = ogImg ? ogImg.getAttribute("content") : "";
    if (!img) {
      var big = Array.prototype.find.call(bodyEl.querySelectorAll("img"), function (im) { return im.naturalWidth >= 200; });
      img = big ? big.src : "";
    }
    var data = {
      url: location.href, title: text(h1) || document.title, text: text(bodyEl), image: img,
      lang: document.documentElement.lang || "", comments: [], num_comments: 0
    };
    var seen = {}, box2 = scroller(item), y0 = window.scrollY, last = 0, still = 0, stop = "timeout", t0 = Date.now(), clicks = 0;
    function collect() {
      similar(item).forEach(function (c) {
        var k = text(c).slice(0, 200);
        if (!k || seen[k]) { return; }
        seen[k] = true;
        var parsed = parseComment(c);
        if (parsed) { data.comments.push(parsed); }
      });
    }
    while (true) {
      collect();
      if (data.comments.length >= N * 2) { stop = "limit"; break; }
      if (Date.now() - t0 > 45000) { stop = "timeout"; break; }
      var pressed = 0;
      Array.prototype.forEach.call(document.querySelectorAll("button, a, span, div[role=button]"), function (b) {
        if ((b.__bestkorea && Date.now() - b.__bestkorea < 2500) || pressed > 2 || b.children.length > 2) { return; }
        var href = b.getAttribute && b.getAttribute("href");
        if (href && !/^(#|javascript:)/.test(href)) { return; } /* 다른 페이지로 이동하는 링크는 누르지 않음 */
        if (MORE_WEB.test(text(b))) { b.__bestkorea = Date.now(); b.click(); pressed += 1; clicks += 1; }
      });
      if (data.comments.length > last || pressed) { still = 0; } else { still += 1; if (still >= 8) { stop = "idle"; break; } }
      last = data.comments.length;
      status("댓글 " + data.comments.length + "개 읽는 중… (자동으로 내려갑니다)");
      if (box2) { box2.scrollTop += box2.clientHeight * 0.8; } else { window.scrollBy(0, window.innerHeight * 0.8); }
      await sleep(pressed ? 1500 : 700);
    }
    window.scrollTo(0, y0);
    data.num_comments = data.comments.length;
    data.debug = { v: VERSION, stop: stop, clicked: clicks, read: data.comments.length, hidden: wasHidden };
    deliver(data, "댓글 " + data.comments.length + "개를 읽었습니다.");
  }

  var run = { reddit: grabReddit, youtube: grabYouTube, x: grabX, web: grabWeb }[site];
  Promise.resolve(run()).catch(function (e) { fail("가져오는 중 오류가 났습니다 (" + e.message + ")"); });
})();
