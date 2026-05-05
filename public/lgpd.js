(function () {
  var STORAGE_KEY = "uno_lgpd_consent";

  if (localStorage.getItem(STORAGE_KEY)) return;

  var css = `
    #uno-lgpd {
      position: fixed;
      bottom: 0; left: 0; right: 0;
      z-index: 99999;
      background: #141414;
      border-top: 1px solid rgba(255,95,0,.25);
      box-shadow: 0 -8px 40px rgba(0,0,0,.35);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      animation: lgpdSlideUp .4s cubic-bezier(.16,1,.3,1) both;
    }
    @keyframes lgpdSlideUp {
      from { transform: translateY(100%); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
    #uno-lgpd .lgpd-inner {
      max-width: 1240px;
      margin: 0 auto;
      padding: 18px 32px;
      display: flex;
      align-items: center;
      gap: 24px;
      flex-wrap: wrap;
    }
    #uno-lgpd .lgpd-icon {
      width: 40px; height: 40px;
      border-radius: 10px;
      background: rgba(255,95,0,.12);
      border: 1.5px solid rgba(255,95,0,.25);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    #uno-lgpd .lgpd-icon svg {
      display: block;
    }
    #uno-lgpd .lgpd-text {
      flex: 1;
      min-width: 240px;
    }
    #uno-lgpd .lgpd-title {
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
      margin: 0 0 3px;
      letter-spacing: -.2px;
    }
    #uno-lgpd .lgpd-desc {
      font-size: 12.5px;
      color: rgba(255,255,255,.45);
      line-height: 1.55;
      margin: 0;
    }
    #uno-lgpd .lgpd-desc a {
      color: #FF5F00;
      text-decoration: none;
    }
    #uno-lgpd .lgpd-desc a:hover {
      text-decoration: underline;
    }
    #uno-lgpd .lgpd-actions {
      display: flex;
      gap: 10px;
      flex-shrink: 0;
      flex-wrap: wrap;
    }
    #uno-lgpd .lgpd-btn {
      padding: 10px 22px;
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      border: none;
      transition: all .2s;
      white-space: nowrap;
    }
    #uno-lgpd .lgpd-btn-accept {
      background: #FF5F00;
      color: #fff;
      box-shadow: 0 4px 16px rgba(255,95,0,.35);
    }
    #uno-lgpd .lgpd-btn-accept:hover {
      background: #E85500;
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(255,95,0,.45);
    }
    #uno-lgpd .lgpd-btn-essential {
      background: rgba(255,255,255,.07);
      color: rgba(255,255,255,.65);
      border: 1px solid rgba(255,255,255,.12);
    }
    #uno-lgpd .lgpd-btn-essential:hover {
      background: rgba(255,255,255,.11);
      color: #fff;
      border-color: rgba(255,255,255,.25);
    }
    @media (max-width: 640px) {
      #uno-lgpd .lgpd-inner {
        padding: 16px 20px;
        gap: 16px;
      }
      #uno-lgpd .lgpd-icon { display: none; }
      #uno-lgpd .lgpd-actions {
        width: 100%;
      }
      #uno-lgpd .lgpd-btn {
        flex: 1;
        text-align: center;
        padding: 11px 12px;
      }
    }
  `;

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var banner = document.createElement("div");
  banner.id = "uno-lgpd";
  banner.setAttribute("role", "dialog");
  banner.setAttribute("aria-label", "Aviso de cookies e privacidade");
  banner.innerHTML = `
    <div class="lgpd-inner">
      <div class="lgpd-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF5F00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
      </div>
      <div class="lgpd-text">
        <p class="lgpd-title">Sua privacidade é importante para nós</p>
        <p class="lgpd-desc">
          Utilizamos cookies para melhorar sua experiência, personalizar conteúdo e analisar o tráfego do site,
          em conformidade com a <strong style="color:rgba(255,255,255,.65)">Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)</strong>.
          Ao continuar, você concorda com nossa
          <a href="/politica-de-privacidade.html">Política de Privacidade</a>.
        </p>
      </div>
      <div class="lgpd-actions">
        <button class="lgpd-btn lgpd-btn-essential" id="uno-lgpd-essential">Apenas essenciais</button>
        <button class="lgpd-btn lgpd-btn-accept"    id="uno-lgpd-accept">Aceitar todos</button>
      </div>
    </div>
  `;

  function dismiss(value) {
    localStorage.setItem(STORAGE_KEY, value);
    banner.style.transition = "transform .3s ease, opacity .3s ease";
    banner.style.transform  = "translateY(100%)";
    banner.style.opacity    = "0";
    setTimeout(function () { banner.remove(); }, 320);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.body.appendChild(banner);
    document.getElementById("uno-lgpd-accept").addEventListener("click",    function () { dismiss("all"); });
    document.getElementById("uno-lgpd-essential").addEventListener("click", function () { dismiss("essential"); });
  });

  // fallback se DOMContentLoaded já disparou
  if (document.readyState !== "loading") {
    document.body.appendChild(banner);
    document.getElementById("uno-lgpd-accept").addEventListener("click",    function () { dismiss("all"); });
    document.getElementById("uno-lgpd-essential").addEventListener("click", function () { dismiss("essential"); });
  }
})();
