/* ReviewFlow — Google review & reputation manager. Pure JavaScript, no dependencies. */
(function () {
  "use strict";
  var D = window.ReviewFlowData;
  var STORE_KEY = "reviewflow-demo-v1";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function stars(r) {
    var full = Math.round(r), out = "";
    for (var i = 1; i <= 5; i++) out += i <= full ? "★" : "☆";
    return out;
  }
  function firstName(name) { return String(name || "").trim().split(/\s+/)[0] || "there"; }
  function daysLabel(d) {
    if (d <= 0) return "today";
    if (d === 1) return "yesterday";
    if (d < 30) return d + " days ago";
    var m = Math.round(d / 30);
    return m === 1 ? "1 month ago" : m + " months ago";
  }

  function defaultState() {
    return {
      businessId: D.BUSINESSES[0].id,
      overrides: {},
      reviews: D.seedReviews(),
      queue: D.seedQueue(),
      feedback: [
        { id: "f1", businessId: "bright-smile", category: "Waiting time", text: "Waited 25 minutes past my appointment time with no update.", contact: "Private — callback requested", daysAgo: 2, resolved: false }
      ],
      funnelRating: 0,
      highlights: [],
      goalTarget: 4.8
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.reviews) || !parsed.businessId) return defaultState();
      return parsed;
    } catch (e) { return defaultState(); }
  }

  var state = loadState();

  function save() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable: demo still works in memory */ }
  }

  function baseBusiness() {
    for (var i = 0; i < D.BUSINESSES.length; i++) {
      if (D.BUSINESSES[i].id === state.businessId) return D.BUSINESSES[i];
    }
    return D.BUSINESSES[0];
  }
  function business() {
    var b = baseBusiness(), o = state.overrides[b.id] || {};
    return {
      id: b.id, industry: b.industry, city: b.city, owner: b.owner, services: b.services,
      name: o.name || b.name, link: o.link || b.link,
      monthlyCustomers: o.monthlyCustomers || b.monthlyCustomers,
      askRate: o.askRate || b.askRate, accent: o.accent || b.accent
    };
  }
  function reviews() { return state.reviews.filter(function (r) { return r.businessId === state.businessId; }); }
  function queue() { return state.queue.filter(function (q) { return q.businessId === state.businessId; }); }

  function stats(list) {
    var total = list.length;
    var sum = list.reduce(function (a, r) { return a + r.rating; }, 0);
    var five = list.filter(function (r) { return r.rating === 5; }).length;
    var replied = list.filter(function (r) { return r.replied; }).length;
    var recent = list.filter(function (r) { return r.daysAgo <= 30; }).length;
    var avg = total ? sum / total : 0;
    var responseRate = total ? replied / total : 0;
    var fiveShare = total ? five / total : 0;
    /* Transparent reputation score: rating 50 + response rate 20 + five-star share 15 + recent volume 15. */
    var score = Math.round((avg / 5) * 50 + responseRate * 20 + fiveShare * 15 + Math.min(recent / 8, 1) * 15);
    return { total: total, sum: sum, avg: avg, five: five, fiveShare: fiveShare, replied: replied, responseRate: responseRate, recent: recent, score: score };
  }

  /* Smallest n of new 5-star reviews so (sum + 5n) / (total + n) >= target. */
  function neededFiveStars(sum, total, target) {
    if (total === 0) return target <= 5 ? 1 : Infinity;
    if (sum / total >= target) return 0;
    if (target >= 5) return Infinity;
    return Math.max(0, Math.ceil((target * total - sum) / (5 - target) - 1e-9));
  }

  function expectedReviewsPerMonth(biz) {
    return biz.monthlyCustomers * (biz.askRate / 100) * 0.35;
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.className = "toast show";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = "toast"; }, 2600);
  }

  function copyText(text, doneMsg) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); toast(doneMsg); }
      catch (e) { toast("Copy failed — select the text and copy it manually."); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(doneMsg); }, fallback);
    } else { fallback(); }
  }

  /* ---------- rendering ---------- */

  function renderBusinessOptions() {
    $("businessSelect").innerHTML = D.BUSINESSES.map(function (b) {
      return '<option value="' + b.id + '"' + (b.id === state.businessId ? " selected" : "") + ">" + esc(b.name) + " — " + esc(b.industry) + "</option>";
    }).join("");
  }

  function renderServiceOptions() {
    var opts = business().services.map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("");
    $("reqService").innerHTML = opts;
    $("newService").innerHTML = opts;
  }

  function renderDashboard() {
    var biz = business(), s = stats(reviews());
    document.documentElement.style.setProperty("--accent", biz.accent);
    $("heroBizName").textContent = biz.name;
    $("heroBizMeta").textContent = biz.industry + " · " + biz.city + " · Owner: " + biz.owner;
    $("heroRating").textContent = s.avg.toFixed(1);
    $("heroStars").textContent = stars(s.avg);
    $("scoreValue").textContent = s.score;
    $("scoreRing").style.strokeDashoffset = String(326.7 * (1 - s.score / 100));
    $("scoreNote").textContent = "Rating " + Math.round((s.avg / 5) * 50) + "/50 · Replies " + Math.round(s.responseRate * 20) +
      "/20 · Five-star " + Math.round(s.fiveShare * 15) + "/15 · Recent volume " + Math.round(Math.min(s.recent / 8, 1) * 15) + "/15";
    $("statRating").textContent = s.avg.toFixed(2) + " ★";
    $("statRatingNote").textContent = "Across Google, Facebook and Trustpilot";
    $("statTotal").textContent = s.total;
    $("statRecent").textContent = s.recent + " in the last 30 days";
    $("statFive").textContent = Math.round(s.fiveShare * 100) + "%";
    $("statFiveNote").textContent = s.five + " five-star reviews";
    $("statResponse").textContent = Math.round(s.responseRate * 100) + "%";
    $("statResponseNote").textContent = (s.total - s.replied) + " still need a reply";

    var dist = [5, 4, 3, 2, 1].map(function (r) {
      var n = reviews().filter(function (x) { return x.rating === r; }).length;
      var pct = s.total ? Math.round((n / s.total) * 100) : 0;
      return '<div class="dist-row"><span>' + r + ' star</span><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + n + " (" + pct + "%)</span></div>";
    }).join("");
    $("distribution").innerHTML = dist;
    drawTrend();
    renderGoal();
  }

  function monthlyBuckets() {
    var buckets = [];
    for (var m = 5; m >= 0; m--) {
      var list = reviews().filter(function (r) { return Math.floor(r.daysAgo / 30) === m; });
      var avg = list.length ? list.reduce(function (a, r) { return a + r.rating; }, 0) / list.length : 0;
      buckets.push({ label: m === 0 ? "Now" : "-" + m + "m", count: list.length, avg: avg });
    }
    return buckets;
  }

  function drawTrend() {
    var canvas = $("trendChart");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var W = canvas.width, H = canvas.height, pad = 34;
    var buckets = monthlyBuckets();
    var maxCount = Math.max.apply(null, buckets.map(function (b) { return b.count; }).concat([1]));
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#dce6e6"; ctx.fillStyle = "#5b6b76"; ctx.font = "13px system-ui, sans-serif"; ctx.lineWidth = 1;
    for (var g = 0; g <= 3; g++) {
      var y = pad + ((H - pad * 2) / 3) * g;
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - 10, y); ctx.stroke();
    }
    var step = (W - pad - 20) / buckets.length;
    var accent = business().accent;
    buckets.forEach(function (b, i) {
      var x = pad + step * i + step * 0.22, w = step * 0.56;
      var h = ((H - pad * 2) * b.count) / maxCount;
      ctx.fillStyle = accent; ctx.globalAlpha = 0.28;
      ctx.fillRect(x, H - pad - h, w, h);
      ctx.globalAlpha = 1; ctx.fillStyle = "#12212b";
      ctx.fillText(String(b.count), x + w / 2 - 4, H - pad - h - 6);
      ctx.fillStyle = "#5b6b76";
      ctx.fillText(b.label, x + w / 2 - 12, H - 12);
    });
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 3; ctx.beginPath();
    var started = false;
    buckets.forEach(function (b, i) {
      if (!b.count) return;
      var x = pad + step * i + step / 2;
      var y = pad + (H - pad * 2) * (1 - (b.avg - 3) / 2);
      if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
    });
    ctx.stroke();
    buckets.forEach(function (b, i) {
      if (!b.count) return;
      var x = pad + step * i + step / 2;
      var y = pad + (H - pad * 2) * (1 - (b.avg - 3) / 2);
      ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    });
  }

  function renderGoal() {
    var biz = business(), s = stats(reviews());
    var target = parseFloat(state.goalTarget) || 4.8;
    $("goalTarget").value = target;
    $("goalTargetLabel").textContent = target.toFixed(1);
    var n = neededFiveStars(s.sum, s.total, target);
    var pace = expectedReviewsPerMonth(biz);
    var html;
    if (n === 0) {
      html = "You are already at <strong>" + s.avg.toFixed(2) + "</strong> — above your " + target.toFixed(1) + " goal. Keep asking so it stays there.";
    } else if (!isFinite(n)) {
      html = "A perfect <strong>5.0</strong> average is not reachable while lower reviews exist — every new five-star review still moves you closer. Try 4.9.";
    } else {
      var months = pace > 0 ? Math.ceil(n / pace) : 0;
      html = "You need <strong>" + n + "</strong> new five-star review" + (n === 1 ? "" : "s") + " to reach " + target.toFixed(1) +
        ". At your current pace that is roughly <strong>" + months + " month" + (months === 1 ? "" : "s") + "</strong>.";
    }
    $("goalResult").innerHTML = html;
    var threeMonth = pace * 3;
    var projected = (s.sum + threeMonth * 4.8) / (s.total + threeMonth);
    $("projection").innerHTML = "Asking " + biz.askRate + "% of " + biz.monthlyCustomers + " monthly customers should bring about <strong>" +
      Math.round(pace) + " reviews a month</strong>. If they average 4.8 stars, your rating could be about <strong>" +
      projected.toFixed(2) + "</strong> in three months (estimate, not a guarantee).";
  }

  function renderFunnel() {
    var biz = business();
    $("funnelBiz").textContent = biz.name + " · " + biz.city;
    $("starPicker").innerHTML = [1, 2, 3, 4, 5].map(function (r) {
      return '<button type="button" class="star-btn' + (r <= state.funnelRating ? " on" : "") + '" data-rating="' + r +
        '" role="radio" aria-checked="' + (r === state.funnelRating) + '" aria-label="' + r + ' star' + (r === 1 ? "" : "s") + '">★</button>';
    }).join("");
    var picker = $("starPicker");
    if (picker.querySelectorAll) {
      picker.querySelectorAll(".star-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.funnelRating = parseInt(btn.getAttribute("data-rating"), 10);
          save(); renderFunnel();
        });
      });
    }
    var body = $("funnelBody");
    if (!state.funnelRating) {
      body.innerHTML = '<p class="muted">Tap a star to see the right next step for that customer.</p>';
      return;
    }
    if (state.funnelRating >= 4) {
      var chips = D.HIGHLIGHTS.map(function (h) {
        return '<button type="button" class="chip' + (state.highlights.indexOf(h) >= 0 ? " on" : "") + '" data-highlight="' + esc(h) + '">' + esc(h) + "</button>";
      }).join("");
      body.innerHTML =
        "<h3>Thank you! Would you share that publicly?</h3>" +
        '<p class="muted">Pick what stood out and we will draft a review you can edit — your words, your choice.</p>' +
        '<label>Service you received<select id="funnelService">' +
        biz.services.map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("") + "</select></label>" +
        '<div class="chips">' + chips + "</div>" +
        '<textarea id="draftText" rows="4" aria-label="Draft review"></textarea>' +
        '<div class="row-actions" style="justify-content:center;margin-top:12px">' +
        '<button type="button" class="btn btn-soft" id="copyDraftBtn">Copy draft</button>' +
        '<a class="btn btn-primary" href="' + esc(biz.link) + '" target="_blank" rel="noopener">Post it on Google</a></div>';
      body.querySelectorAll(".chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
          var h = chip.getAttribute("data-highlight");
          var i = state.highlights.indexOf(h);
          if (i >= 0) state.highlights.splice(i, 1); else state.highlights.push(h);
          save(); renderFunnel();
        });
      });
      var svc = $("funnelService");
      function draft() {
        var bits = state.highlights.map(function (h) { return h.toLowerCase(); });
        var text = "Really happy with the " + svc.value.toLowerCase() + " at " + biz.name + ".";
        if (bits.length) text += " Highlights for me: " + bits.join(", ") + ".";
        text += " I would happily recommend them.";
        $("draftText").value = text;
      }
      svc.addEventListener("change", draft);
      draft();
      $("copyDraftBtn").addEventListener("click", function () { copyText($("draftText").value, "Draft copied — paste it into Google."); });
    } else {
      body.innerHTML =
        "<h3>Sorry we missed the mark</h3>" +
        '<p class="muted">Tell us what went wrong and we will put it right. You are also always free to post a public review — the link is below either way.</p>' +
        '<label>What went wrong?<select id="fbCategory"><option>Waiting time</option><option>Price / quote</option><option>Quality of work</option><option>Staff attitude</option><option>Booking problem</option><option>Something else</option></select></label>' +
        '<label class="mt-label">Details<textarea id="fbText" rows="3" placeholder="What happened?"></textarea></label>' +
        '<label class="mt-label">How can we reach you? (optional)<input id="fbContact" type="text" placeholder="Phone or email"></label>' +
        '<div class="row-actions" style="justify-content:center;margin-top:12px">' +
        '<button type="button" class="btn btn-primary" id="submitFeedbackBtn">Send private feedback</button>' +
        '<a class="btn btn-soft" href="' + esc(biz.link) + '" target="_blank" rel="noopener">Post a public review instead</a></div>' +
        '<p class="muted small" id="fbHint"></p>';
      $("submitFeedbackBtn").addEventListener("click", function () {
        var text = $("fbText").value.trim();
        if (text.length < 5) { $("fbHint").textContent = "Please add a few details so the team can fix it."; return; }
        state.feedback.unshift({
          id: "f" + Date.now(), businessId: state.businessId, category: $("fbCategory").value,
          text: text, contact: $("fbContact").value.trim() || "No contact left", daysAgo: 0, resolved: false
        });
        save(); renderFeedback();
        $("fbHint").textContent = "Thank you — your feedback is with the owner now.";
        $("fbText").value = ""; $("fbContact").value = "";
        toast("Private feedback saved to the inbox.");
      });
    }
  }

  function renderFeedback() {
    var list = state.feedback.filter(function (f) { return f.businessId === state.businessId; });
    if (!list.length) {
      $("feedbackList").innerHTML = '<div class="empty">No private feedback yet. Low ratings in the funnel land here.</div>';
      return;
    }
    $("feedbackList").innerHTML = list.map(function (f) {
      return '<article class="feedback-item"><div class="item-head"><strong>' + esc(f.category) + '</strong>' +
        '<span class="badge ' + (f.resolved ? "" : "warn") + '">' + (f.resolved ? "Resolved" : "Needs action") + "</span></div>" +
        "<p>" + esc(f.text) + '</p><p class="muted small">' + daysLabel(f.daysAgo) + " · " + esc(f.contact) + "</p>" +
        (f.resolved ? "" : '<button type="button" class="btn btn-soft btn-small" data-resolve="' + f.id + '">Mark resolved</button>') + "</article>";
    }).join("");
    $("feedbackList").querySelectorAll("[data-resolve]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.feedback.forEach(function (f) { if (f.id === btn.getAttribute("data-resolve")) f.resolved = true; });
        save(); renderFeedback(); toast("Feedback marked resolved.");
      });
    });
  }

  function requestMessage(name, service, channel, tone) {
    var biz = business();
    var who = firstName(name);
    if (tone === "short") {
      return "Hi " + who + ", thanks for choosing " + biz.name + " for your " + service.toLowerCase() +
        ". If you were happy, a quick Google review would mean a lot: " + biz.link;
    }
    if (tone === "formal") {
      return "Dear " + who + ",\n\nThank you for choosing " + biz.name + " for your " + service.toLowerCase() +
        ". We would be grateful if you could share your experience in a Google review — it helps other local customers choose with confidence.\n\n" +
        biz.link + "\n\nWith thanks,\n" + biz.owner + ", " + biz.name;
    }
    var opener = channel === "Email" ? "Hi " + who + "," : "Hi " + who + " 👋";
    return opener + "\n\nThanks so much for coming to " + biz.name + " for your " + service.toLowerCase() +
      ". If you were happy with everything, would you mind leaving us a quick Google review? It takes under a minute and really helps a small local business like ours.\n\n" +
      biz.link + "\n\nThank you!\n— " + biz.owner;
  }

  function renderRequestMessage() {
    $("reqMessage").value = requestMessage($("reqName").value, $("reqService").value || business().services[0], $("reqChannel").value, $("reqTone").value);
  }

  function renderQueue() {
    var list = queue();
    if (!list.length) {
      $("queueList").innerHTML = '<div class="empty">Queue is empty. Add a customer from the message builder.</div>';
      return;
    }
    $("queueList").innerHTML = list.map(function (q) {
      var followUp = q.status === "Sent" && q.daysAgo >= 3;
      var badge = q.status === "Reviewed" ? '<span class="badge gold">Reviewed ★</span>'
        : followUp ? '<span class="badge warn">Follow up now</span>'
        : '<span class="badge">' + esc(q.status) + "</span>";
      return '<article class="queue-item"><div class="item-head"><strong>' + esc(q.name) + "</strong>" + badge + "</div>" +
        '<p class="muted small">' + esc(q.service) + " · " + esc(q.channel) + " · added " + daysLabel(q.daysAgo) + "</p>" +
        '<div class="row-actions">' +
        '<button type="button" class="btn btn-soft btn-small" data-qcopy="' + q.id + '">Copy message</button>' +
        (q.status === "Ready" ? '<button type="button" class="btn btn-primary btn-small" data-qstatus="' + q.id + ':Sent">Mark sent</button>' : "") +
        (q.status === "Sent" ? '<button type="button" class="btn btn-primary btn-small" data-qstatus="' + q.id + ':Reviewed">Mark reviewed</button>' : "") +
        '<button type="button" class="btn btn-ghost btn-small" data-qremove="' + q.id + '">Remove</button></div></article>';
    }).join("");
    $("queueList").querySelectorAll("[data-qcopy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var q = state.queue.filter(function (x) { return x.id === btn.getAttribute("data-qcopy"); })[0];
        if (q) copyText(requestMessage(q.name, q.service, q.channel, "warm"), "Message for " + firstName(q.name) + " copied.");
      });
    });
    $("queueList").querySelectorAll("[data-qstatus]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-qstatus").split(":");
        state.queue.forEach(function (q) { if (q.id === parts[0]) { q.status = parts[1]; q.daysAgo = 0; } });
        save(); renderQueue(); toast("Queue updated.");
      });
    });
    $("queueList").querySelectorAll("[data-qremove]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.queue = state.queue.filter(function (q) { return q.id !== btn.getAttribute("data-qremove"); });
        save(); renderQueue();
      });
    });
  }

  function filteredReviews() {
    var q = ($("filterSearch").value || "").toLowerCase();
    var rating = $("filterRating").value, source = $("filterSource").value, status = $("filterStatus").value;
    var list = reviews().filter(function (r) {
      if (rating === "low" && r.rating > 3) return false;
      if (rating !== "all" && rating !== "low" && r.rating !== parseInt(rating, 10)) return false;
      if (source !== "all" && r.source !== source) return false;
      if (status === "unreplied" && r.replied) return false;
      if (status === "replied" && !r.replied) return false;
      if (q && (r.name + " " + r.service + " " + r.text).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var sort = $("sortReviews").value;
    list.sort(function (a, b) {
      if (sort === "lowest") return a.rating - b.rating || a.daysAgo - b.daysAgo;
      if (sort === "highest") return b.rating - a.rating || a.daysAgo - b.daysAgo;
      if (sort === "unreplied") return (a.replied === b.replied ? a.daysAgo - b.daysAgo : a.replied ? 1 : -1);
      return a.daysAgo - b.daysAgo;
    });
    return list;
  }

  function renderReviews() {
    var list = filteredReviews();
    $("reviewCount").textContent = "Showing " + list.length + " of " + reviews().length + " reviews for " + business().name + ".";
    if (!list.length) {
      $("reviewList").innerHTML = '<div class="empty">No reviews match those filters.</div>';
    } else {
      $("reviewList").innerHTML = list.slice(0, 12).map(function (r) {
        return '<article class="review-item"><div class="item-head"><strong>' + esc(r.name) +
          ' <span class="stars">' + stars(r.rating) + "</span></strong>" +
          '<span class="badge ' + (r.replied ? "" : "warn") + '">' + (r.replied ? "Replied" : "Needs reply") + "</span></div>" +
          '<p class="muted small">' + esc(r.source) + " · " + esc(r.service) + " · " + daysLabel(r.daysAgo) + "</p>" +
          "<p>" + esc(r.text) + "</p>" +
          (r.replied && r.reply ? '<div class="reply-box"><strong>Your reply:</strong> ' + esc(r.reply) + "</div>" : "") +
          "</article>";
      }).join("") + (list.length > 12 ? '<p class="muted small">Showing the first 12 — use search and filters to narrow down, or export the CSV for everything.</p>' : "");
    }
    renderReplyOptions();
  }

  function renderReplyOptions() {
    var current = $("replySelect").value;
    var sorted = reviews().slice().sort(function (a, b) {
      return (a.replied === b.replied ? a.daysAgo - b.daysAgo : a.replied ? 1 : -1);
    });
    $("replySelect").innerHTML = sorted.map(function (r) {
      return '<option value="' + r.id + '">' + (r.replied ? "✓ " : "● ") + esc(r.name) + " — " + r.rating + "★ · " + esc(r.service) + "</option>";
    }).join("");
    if (current && sorted.some(function (r) { return r.id === current; })) $("replySelect").value = current;
    renderReplyDraft();
  }

  function replyDraft(r, tone) {
    var biz = business(), who = firstName(r.name);
    if (r.rating <= 3 || tone === "apologetic") {
      return "Hi " + who + ", thank you for telling us honestly — and I am sorry your " + r.service.toLowerCase() +
        " was not up to the standard we aim for at " + biz.name + ". That is not the experience we want anyone to have. " +
        "Please contact us directly and ask for " + biz.owner + ", and we will put it right. — " + biz.owner + ", " + biz.name;
    }
    if (tone === "professional") {
      return "Dear " + who + ", thank you for your " + r.rating + "-star review of your " + r.service.toLowerCase() +
        ". We appreciate your feedback and look forward to welcoming you back to " + biz.name + ". Kind regards, " + biz.owner + ".";
    }
    return "Hi " + who + ", thank you so much for the " + r.rating + " stars! We are delighted you were happy with your " +
      r.service.toLowerCase() + " — the whole team at " + biz.name + " will be pleased to hear it. Hope to see you again soon! — " + biz.owner;
  }

  function selectedReview() {
    var id = $("replySelect").value;
    return reviews().filter(function (r) { return r.id === id; })[0] || reviews()[0];
  }

  function renderReplyDraft() {
    var r = selectedReview();
    if (r) $("replyText").value = replyDraft(r, $("replyTone").value);
  }

  function themeCounts() {
    return D.THEMES.map(function (theme) {
      var positive = 0, negative = 0;
      reviews().forEach(function (r) {
        var text = r.text.toLowerCase();
        var hit = theme.words.some(function (w) { return text.indexOf(w) >= 0; });
        if (!hit) return;
        if (r.rating >= 4) positive++; else negative++;
      });
      return { label: theme.label, positive: positive, negative: negative };
    });
  }

  function renderInsights() {
    var themes = themeCounts();
    var max = Math.max.apply(null, themes.map(function (t) { return t.positive + t.negative; }).concat([1]));
    $("themeList").innerHTML = themes.map(function (t) {
      return '<div class="theme-row"><span>' + esc(t.label) + '</span><div class="theme-bars">' +
        '<div class="bar green"><i style="width:' + Math.round((t.positive / max) * 100) + '%"></i></div>' +
        '<div class="bar red"><i style="width:' + Math.round((t.negative / max) * 100) + '%"></i></div></div>' +
        "<span>" + t.positive + " good · " + t.negative + " bad</span></div>";
    }).join("");

    var s = stats(reviews());
    var worst = themes.slice().sort(function (a, b) { return b.negative - a.negative; })[0];
    var best = themes.slice().sort(function (a, b) { return b.positive - a.positive; })[0];
    var recs = [];
    if (s.total - s.replied > 0) {
      recs.push("<b>Reply to " + (s.total - s.replied) + " waiting reviews.</b> Owners who reply look trustworthy to the next customer reading — start with the lowest ratings.");
    }
    if (worst && worst.negative > 0) {
      recs.push("<b>Fix “" + esc(worst.label.toLowerCase()) + "” first.</b> It appears in " + worst.negative + " low review" + (worst.negative === 1 ? "" : "s") + " — the fastest route to a higher average is removing the repeat complaint.");
    }
    if (best && best.positive > 0) {
      recs.push("<b>Lead with your strength: " + esc(best.label.toLowerCase()) + ".</b> " + best.positive + " happy customers mentioned it — put that line on your website and Google profile.");
    }
    var pace = expectedReviewsPerMonth(business());
    recs.push("<b>Ask every week, not in bursts.</b> A steady ~" + Math.round(pace) + " reviews a month looks natural to Google and keeps the average climbing.");
    if (s.avg < 4.6) {
      recs.push("<b>Use the private feedback funnel.</b> Catch unhappy customers before they post publicly, fix the problem, then invite them to review the recovery.");
    }
    $("recommendations").innerHTML = recs.map(function (r, i) {
      return '<div class="rec"><span class="badge">' + (i + 1) + "</span><div>" + r + "</div></div>";
    }).join("");
  }

  function renderSettings() {
    var biz = business();
    $("setName").value = biz.name;
    $("setLink").value = biz.link;
    $("setMonthly").value = biz.monthlyCustomers;
    $("setAskRate").value = biz.askRate;
    $("setAccent").value = biz.accent;
  }

  function renderAll() {
    renderBusinessOptions();
    renderServiceOptions();
    renderDashboard();
    renderFunnel();
    renderFeedback();
    renderRequestMessage();
    renderQueue();
    renderReviews();
    renderInsights();
    renderSettings();
  }

  function exportCsv() {
    var rows = [["Name", "Rating", "Source", "Service", "Days ago", "Replied", "Review", "Reply"]];
    reviews().forEach(function (r) {
      rows.push([r.name, r.rating, r.source, r.service, r.daysAgo, r.replied ? "yes" : "no", r.text, r.reply || ""]);
    });
    var csv = rows.map(function (row) {
      return row.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = business().name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-reviews.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Reviews exported as CSV.");
  }

  function bindEvents() {
    $("businessSelect").addEventListener("change", function () {
      state.businessId = this.value;
      state.funnelRating = 0;
      state.highlights = [];
      save(); renderAll();
      toast("Now viewing " + business().name + ".");
    });
    $("resetBtn").addEventListener("click", function () {
      state = defaultState();
      save(); renderAll();
      toast("Demo reset to the original fictional data.");
    });
    $("goalTarget").addEventListener("input", function () {
      state.goalTarget = parseFloat(this.value);
      save(); renderGoal();
    });
    ["reqName", "reqService", "reqChannel", "reqTone"].forEach(function (id) {
      $(id).addEventListener("input", renderRequestMessage);
      $(id).addEventListener("change", renderRequestMessage);
    });
    $("copyRequestBtn").addEventListener("click", function () {
      copyText($("reqMessage").value, "Review request copied — paste it into " + $("reqChannel").value + ".");
    });
    $("addQueueBtn").addEventListener("click", function () {
      var name = $("reqName").value.trim();
      if (name.length < 2) { $("requestHint").textContent = "Add the customer's name first, then add them to the queue."; return; }
      state.queue.unshift({
        id: "q" + Date.now(), businessId: state.businessId, name: name,
        service: $("reqService").value, channel: $("reqChannel").value, status: "Ready", daysAgo: 0
      });
      save(); renderQueue();
      $("requestHint").textContent = name + " added to the queue below.";
      toast(name + " added to the request queue.");
    });
    ["filterSearch", "filterRating", "filterSource", "filterStatus", "sortReviews"].forEach(function (id) {
      $(id).addEventListener("input", renderReviews);
      $(id).addEventListener("change", renderReviews);
    });
    $("replySelect").addEventListener("change", renderReplyDraft);
    $("replyTone").addEventListener("change", renderReplyDraft);
    $("regenReplyBtn").addEventListener("click", renderReplyDraft);
    $("copyReplyBtn").addEventListener("click", function () {
      copyText($("replyText").value, "Reply copied — paste it into Google.");
    });
    $("markRepliedBtn").addEventListener("click", function () {
      var r = selectedReview();
      if (!r) return;
      state.reviews.forEach(function (x) {
        if (x.id === r.id) { x.replied = true; x.reply = $("replyText").value.trim(); }
      });
      save(); renderDashboard(); renderReviews(); renderInsights();
      toast("Marked as replied. Response rate updated.");
    });
    $("addReviewBtn").addEventListener("click", function () {
      var name = $("newName").value.trim(), text = $("newText").value.trim();
      if (name.length < 2 || text.length < 5) {
        $("addReviewHint").textContent = "Add the customer's name and a few words of review text.";
        return;
      }
      state.reviews.unshift({
        id: "r" + Date.now(), businessId: state.businessId, name: name,
        rating: parseInt($("newRating").value, 10), source: $("newSource").value,
        service: $("newService").value, daysAgo: 0, text: text, replied: false, reply: ""
      });
      save(); renderDashboard(); renderReviews(); renderInsights();
      $("newName").value = ""; $("newText").value = "";
      $("addReviewHint").textContent = "Review added — dashboard, goal and insights updated.";
      toast("Review added.");
    });
    $("saveSettingsBtn").addEventListener("click", function () {
      var monthly = Math.min(5000, Math.max(1, parseInt($("setMonthly").value, 10) || business().monthlyCustomers));
      var askRate = Math.min(100, Math.max(1, parseInt($("setAskRate").value, 10) || business().askRate));
      state.overrides[state.businessId] = {
        name: $("setName").value.trim() || baseBusiness().name,
        link: $("setLink").value.trim() || baseBusiness().link,
        monthlyCustomers: monthly, askRate: askRate, accent: $("setAccent").value
      };
      save(); renderAll();
      toast("Settings saved for " + business().name + ".");
    });
    $("exportBtn").addEventListener("click", exportCsv);
    $("printBtn").addEventListener("click", function () { window.print(); });
  }

  bindEvents();
  renderAll();

  /* Exposed for verification tests; not used by the page itself. */
  window.ReviewFlow = {
    stats: stats,
    neededFiveStars: neededFiveStars,
    expectedReviewsPerMonth: expectedReviewsPerMonth,
    requestMessage: requestMessage,
    replyDraft: replyDraft,
    themeCounts: themeCounts,
    getState: function () { return state; }
  };
})();
