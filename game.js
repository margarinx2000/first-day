/* First Day — client. All secrets live server-side in /.netlify/functions/game */
(function () {
  "use strict";
  var seed = (Date.now() % 2147483647) >>> 0;
  var cast = [], questions = [], budget = 8, asked = 0, over = false;
  var history = [];
  var $ = function (id) { return document.getElementById(id); };

  function clockText() {
    var mins = 9 * 60 + asked * 60; // each question costs one hour
    var h = Math.floor(mins / 60), m = mins % 60;
    var suffix = h >= 12 ? "PM" : "AM";
    var h12 = h > 12 ? h - 12 : h;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
  }

  function renderClock() {
    $("clockTime").textContent = clockText();
    document.querySelector(".clock").classList.toggle("late", asked >= 6);
    var left = budget - asked;
    $("budget").textContent = over ? "" :
      left > 0 ? "❓ " + left + " question" + (left === 1 ? "" : "s") + " left before 5 PM. Each question costs one hour."
               : "⏰ It is 5 PM. Accuse someone now.";
    document.querySelectorAll(".chip").forEach(function (c) { c.disabled = over || left <= 0; });
    $("freeText").disabled = over || left <= 0;
  }

  function addMsg(from, text, me, system) {
    var row = document.createElement("div");
    row.className = "msg" + (me ? " me" : "") + (system ? " system" : "");
    if (!me && !system && cast[from]) {
      var av = document.createElement("div");
      av.className = "avatar"; av.textContent = cast[from].emoji;
      av.style.borderColor = cast[from].color;
      row.appendChild(av);
    }
    var bubble = document.createElement("div"); bubble.className = "bubble";
    if (!me && !system && cast[from]) {
      var who = document.createElement("div"); who.className = "who";
      who.textContent = cast[from].name + " · " + cast[from].role;
      who.style.color = cast[from].color;
      bubble.appendChild(who);
    }
    var t = document.createElement("div"); t.className = "text"; t.textContent = text;
    bubble.appendChild(t);
    row.appendChild(bubble);
    $("chat").appendChild(row);
    $("chat").scrollTop = $("chat").scrollHeight;
    history.push({ me: !!me, text: (cast[from] ? cast[from].name + ": " : "") + text });
    return row;
  }

  function call(body) {
    body.seed = seed;
    return fetch("/.netlify/functions/game", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (r) { return r.json(); });
  }

  function selectPerson(id) {
    $("whoSelect").value = String(id);
    document.querySelectorAll(".person").forEach(function (el, i) {
      el.classList.toggle("selected", i === id);
    });
  }

  function ask(qid, label) {
    if (over || asked >= budget) return;
    var who = parseInt($("whoSelect").value, 10);
    addMsg(null, "👉 " + cast[who].name + ", " + label, true);
    asked += 1;
    renderClock();
    var typing = addMsg(who, cast[who].name + " is typing…");
    typing.classList.add("typing");
    call({ action: "ask", who: who, qid: qid, text: label, asked: asked, history: history.slice(-8) })
      .then(function (res) {
        typing.remove();
        addMsg(res.from, res.text);
        if (res.pressure) setTimeout(function () { addMsg(res.pressure.from, res.pressure.text); }, 900);
        if (asked >= budget) addMsg(null, "⏰ 5:00 PM. The day is over. Who was the impostor?", false, true);
      })
      .catch(function () {
        typing.remove();
        addMsg(who, "Sorry, connection hiccup. Ask me again?");
        asked -= 1; renderClock();
      });
  }

  function accuse(who) {
    if (over) return;
    over = true;
    $("accusePanel").hidden = true;
    $("controls").style.display = "none";
    addMsg(null, "🚨 You point at " + cast[who].name + ". The chat goes silent…", false, true);
    call({ action: "accuse", who: who }).then(function (res) {
      document.querySelectorAll(".person").forEach(function (el, i) {
        el.classList.add(i === res.impostor ? "guilty" : "innocent");
      });
      var left = budget - asked;
      var score = res.correct ? 500 + left * 75 + (asked <= 4 ? 200 : 0) : 0;
      var verdict = res.correct
        ? (asked <= 4 ? "🏆 Sharp eyes. Security wants you on their team." : "✅ Caught them. The money stays safe.")
        : "💸 Wrong person. The real impostor slipped away with the money.";
      var html = "<h2>" + (res.correct ? "You caught the impostor!" : "The impostor got away…") + "</h2>" +
        "<p>" + verdict + "</p>" +
        "<p>It was <strong>" + cast[res.impostor].emoji + " " + res.impostorName + "</strong> — or rather, someone pretending to be " +
        res.impostorName + ", trying to get you to " + res.scamAsk + ".</p>" +
        "<p class='score'>Score: " + score + "</p>" +
        "<h3>Red flags in that chat</h3><ul>" +
        res.flags.map(function (f) { return "<li>" + f + "</li>"; }).join("") + "</ul>" +
        "<button id='againBtn' type='button'>▶ Play another first day</button>";
      $("reveal").innerHTML = html;
      $("reveal").hidden = false;
      $("reveal").scrollIntoView({ behavior: "smooth" });
      $("againBtn").addEventListener("click", function () { location.reload(); });
    });
  }

  function start() {
    call({ action: "start" }).then(function (res) {
      cast = res.cast; questions = res.questions; budget = res.budget;
      var castEl = $("cast"), sel = $("whoSelect"), list = $("accuseList");
      cast.forEach(function (p) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "person";
        b.innerHTML = "<span class='face'>" + p.emoji + "</span><span class='name'>" + p.name +
          "</span><span class='role'>" + p.role + "</span>";
        b.addEventListener("click", function () { selectPerson(p.id); });
        castEl.appendChild(b);
        var opt = document.createElement("option");
        opt.value = p.id; opt.textContent = p.emoji + " " + p.name + " (" + p.role + ")";
        sel.appendChild(opt);
        var ab = document.createElement("button");
        ab.type = "button";
        ab.textContent = p.emoji + "  " + p.name + " — " + p.role;
        ab.addEventListener("click", function () { accuse(p.id); });
        list.appendChild(ab);
      });
      sel.addEventListener("change", function () { selectPerson(parseInt(sel.value, 10)); });
      selectPerson(0);

      var chips = $("chips");
      questions.forEach(function (q) {
        var c = document.createElement("button");
        c.type = "button"; c.className = "chip"; c.textContent = q.label;
        c.addEventListener("click", function () { ask(q.id, q.label); });
        chips.appendChild(c);
      });

      addMsg(null, "☀️ Monday, 9:00 AM. Your first day. The team group chat lights up:", false, true);
      res.intros.forEach(function (m, i) {
        setTimeout(function () { addMsg(m.from, m.text); }, 500 * (i + 1));
      });
      setTimeout(function () {
        addMsg(null, "— a little later, a private message —", false, true);
        addMsg(res.scam.from, res.scam.text);
        addMsg(null, "🤔 One of these five is not who they claim to be. You have " + budget +
          " questions before 5 PM. Check their stories, then accuse.", false, true);
        renderClock();
      }, 500 * (res.intros.length + 1));
      renderClock();
    }).catch(function () {
      addMsg(null, "Could not reach the team chat. Refresh to try again.", false, true);
    });
  }

  $("freeForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("freeText").value.trim();
    if (!text) return;
    $("freeText").value = "";
    ask("free", text);
  });
  $("accuseBtn").addEventListener("click", function () {
    $("accusePanel").hidden = false;
    $("accusePanel").scrollIntoView({ behavior: "smooth" });
  });
  $("accuseCancel").addEventListener("click", function () { $("accusePanel").hidden = true; });

  start();
})();
