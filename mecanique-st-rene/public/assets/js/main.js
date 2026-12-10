/* Mécanique St-René — petits plus facultatifs. Le site fonctionne sans ce script. */
(function () {
  var lang = (document.documentElement.lang || "fr").slice(0, 2);
  var T = {
    fr: {
      open: function (h) { return "Ouvert maintenant, ferme à " + h; },
      closed: function (d, h) { return "Fermé, ouvre " + d + " à " + h; },
      days: { today: "aujourd’hui", tomorrow: "demain", 1: "lundi", 2: "mardi", 3: "mercredi", 4: "jeudi", 5: "vendredi" },
      lunch: function (h) { return "Fermé pour le dîner, rouvre à " + h; },
      fmt: function (m) { var h = Math.floor(m / 60), mm = m % 60; return h + " h" + (mm ? " " + (mm < 10 ? "0" : "") + mm : ""); }
    },
    en: {
      open: function (h) { return "Open now, closes at " + h; },
      closed: function (d, h) { return "Closed, opens " + d + " at " + h; },
      days: { today: "today", tomorrow: "tomorrow", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday" },
      lunch: function (h) { return "Closed for lunch, reopens at " + h; },
      fmt: function (m) { var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? "p.m." : "a.m."; h = h % 12 || 12; return h + (mm ? ":" + (mm < 10 ? "0" : "") + mm : "") + " " + ap; }
    }
  }[lang] || null;
  if (!T) return;
  var NOBOOK = {
    fr: "Le calendrier n’a pas pu s’ouvrir. Appelez-nous au 819\u00a0663-4422.",
    en: "The booking calendar could not open. Please call us at 819\u00a0663-4422."
  };

  // Heures : lundi au vendredi, 8 h à 12 h et 13 h à 17 h (heure de l'Est). À ajuster ici si les heures changent.
  var SEG = [[8 * 60, 12 * 60], [13 * 60, 17 * 60]], WEEKDAYS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

  function now() {
    var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" })
      .formatToParts(new Date()).reduce(function (o, x) { o[x.type] = x.value; return o; }, {});
    return { day: WEEKDAYS[p.weekday], min: parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10) };
  }

  var el = document.querySelector("[data-status]");
  if (el && window.Intl) {
    try {
      var n = now(), weekday = n.day <= 5, isOpen = false, text, seg = null;
      if (weekday) { for (var i = 0; i < SEG.length; i++) { if (n.min >= SEG[i][0] && n.min < SEG[i][1]) { seg = SEG[i]; } } }
      if (seg) { isOpen = true; text = T.open(T.fmt(seg[1])); }
      else if (weekday && n.min < SEG[0][0]) { text = T.closed(T.days.today, T.fmt(SEG[0][0])); }
      else if (weekday && n.min < SEG[1][0]) { text = T.lunch(T.fmt(SEG[1][0])); }
      else { text = T.closed(n.day <= 4 ? T.days.tomorrow : T.days[1], T.fmt(SEG[0][0])); }
      el.textContent = text;
      el.setAttribute("data-open", String(isOpen));
    } catch (e) { /* on garde le texte statique */ }
  }

  // Prise de rendez-vous : ouvre le calendrier ShopMonkey (script placé dans le <head> de chaque page).
  // Sans le calendrier (script bloqué, hors ligne), les liens mènent à la page de rendez-vous, qui affiche le téléphone.
  if (!window.__bookBound) {
    window.__bookBound = true;
    var BOOK = 'a[href="/rendez-vous/"],a[href="/en/book/"],[data-book]';
    document.addEventListener("click", function (ev) {
      if (ev.defaultPrevented || ev.button > 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      var t = ev.target && ev.target.closest ? ev.target.closest(BOOK) : null;
      if (!t || t.hasAttribute("hreflang") || t.classList.contains("lang")) return;
      var isBtn = t.hasAttribute("data-book"), opened = false;
      if (typeof window.sm_w_scheduler_open === "function") {
        try { window.sm_w_scheduler_open(); opened = true; } catch (e) { /* repli ci-dessous */ }
      }
      if (opened) { ev.preventDefault(); return; }
      if (isBtn) {
        ev.preventDefault();
        var st = document.querySelector("[data-book-status]");
        if (st) st.textContent = NOBOOK[(document.documentElement.lang || "fr").slice(0, 2)] || NOBOOK.fr;
      }
    });
  }
})();
