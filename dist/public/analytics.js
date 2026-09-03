/**
 * UNO ERP — Tracking de conversao via dataLayer (GTM)
 *
 * Helper publico: window.unoTrack(event, params)
 *   ex: unoTrack('generate_lead', { form_id: 'whatsapp-widget', value: 1 })
 *
 * Eventos disparados automaticamente:
 *   - whatsapp_click       click em links wa.me ou *whatsapp*
 *   - app_download         click em Google Play / App Store
 *   - video_play           click em youtube.com/* ou youtu.be
 *   - outbound_link        click em qualquer href externo (diferente do dominio)
 *   - phone_click          click em tel:
 *   - email_click          click em mailto:
 *   - scroll_50            usuario passou de 50% da pagina
 *   - scroll_90            usuario passou de 90% da pagina
 *
 * Eventos disparados manualmente via unoTrack():
 *   - form_start           form do whatsapp aberto
 *   - form_submit_attempt  usuario clicou em enviar
 *   - generate_lead           lead de FORMULARIO salvo com sucesso no backend
 *   - generate_lead_whatsapp  lead do WIDGET DO WHATSAPP salvo com sucesso
 *                             (nome separado de proposito: permite distinguir
 *                              as duas origens de conversao no GA4/Google Ads)
 *   - trabalhe_conosco_apply  candidatura enviada com sucesso
 *   - cta_click            click em CTA principal (uso opcional)
 */
(function () {
  "use strict";

  // Garante o dataLayer
  window.dataLayer = window.dataLayer || [];

  // Helper publico
  window.unoTrack = function (event, params) {
    try {
      window.dataLayer.push(Object.assign({ event: event }, params || {}));
    } catch (e) {
      // silencioso — nunca quebra o site por erro de analytics
    }
  };

  // ───────────────────────────────────────────────────────────────────────
  // Helpers internos
  // ───────────────────────────────────────────────────────────────────────
  function getCurrentHost() {
    return window.location.hostname.replace(/^www\./, "");
  }

  function isInternal(url) {
    try {
      var u = new URL(url, window.location.href);
      var h = u.hostname.replace(/^www\./, "");
      return h === "" || h === getCurrentHost();
    } catch (e) {
      return true;
    }
  }

  function getLocationContext(el) {
    // Tenta achar a section pai ou o id mais proximo, pra dar contexto ao evento
    var section = el.closest("section");
    if (section && section.id) return section.id;
    var withId = el.closest("[id]");
    if (withId && withId.id) return withId.id;
    return window.location.pathname;
  }

  function textOf(el) {
    return (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 80);
  }

  // ───────────────────────────────────────────────────────────────────────
  // Event delegation no document para clicks
  // ───────────────────────────────────────────────────────────────────────
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a, button");
    if (!a) return;

    var href = a.getAttribute("href") || "";
    var hrefLower = href.toLowerCase();
    var label = textOf(a);
    var location_ = getLocationContext(a);

    // WhatsApp
    if (hrefLower.indexOf("wa.me") !== -1 || hrefLower.indexOf("api.whatsapp.com") !== -1 || hrefLower.indexOf("whatsapp.com/send") !== -1) {
      window.unoTrack("whatsapp_click", { link_url: href, link_text: label, link_location: location_ });
      return;
    }

    // Stores
    if (hrefLower.indexOf("play.google.com") !== -1) {
      window.unoTrack("app_download", { store: "google_play", link_url: href, link_location: location_ });
      return;
    }
    if (hrefLower.indexOf("apps.apple.com") !== -1) {
      window.unoTrack("app_download", { store: "app_store", link_url: href, link_location: location_ });
      return;
    }

    // YouTube
    if (hrefLower.indexOf("youtube.com/watch") !== -1 || hrefLower.indexOf("youtu.be/") !== -1) {
      window.unoTrack("video_play", { video_url: href, link_location: location_ });
      return;
    }

    // tel:
    if (hrefLower.indexOf("tel:") === 0) {
      window.unoTrack("phone_click", { link_url: href, link_location: location_ });
      return;
    }

    // mailto:
    if (hrefLower.indexOf("mailto:") === 0) {
      window.unoTrack("email_click", { link_url: href, link_location: location_ });
      return;
    }

    // Outbound (link http(s) que sai do dominio)
    if (href && (hrefLower.indexOf("http://") === 0 || hrefLower.indexOf("https://") === 0) && !isInternal(href)) {
      window.unoTrack("outbound_link", { link_url: href, link_text: label, link_location: location_ });
      return;
    }
  }, true);

  // ───────────────────────────────────────────────────────────────────────
  // Scroll depth (50% e 90%) — dispara uma unica vez por pageview
  // ───────────────────────────────────────────────────────────────────────
  var hit50 = false;
  var hit90 = false;
  var scrollTicking = false;

  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      var doc = document.documentElement;
      var max = (doc.scrollHeight - doc.clientHeight) || 1;
      var pct = (window.scrollY / max) * 100;
      if (!hit50 && pct >= 50) {
        hit50 = true;
        window.unoTrack("scroll_50", { percent: 50 });
      }
      if (!hit90 && pct >= 90) {
        hit90 = true;
        window.unoTrack("scroll_90", { percent: 90 });
      }
      scrollTicking = false;
      if (hit50 && hit90) {
        window.removeEventListener("scroll", onScroll);
      }
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
})();
