/* Consentimento para o Google Analytics (Consent Mode v2). Por defeito, sem cookies de análise. */
(function () {
  var KEY = 'pc_consent';
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
    if (window.gtag) gtag('consent', 'update', { analytics_storage: v === 'yes' ? 'granted' : 'denied' });
    var b = document.getElementById('pc-consent'); if (b) b.remove();
  }
  function show() {
    if (document.getElementById('pc-consent')) return;
    var d = document.createElement('div');
    d.id = 'pc-consent';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookies de análise');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:760px;margin:0 auto;background:#FBF7EE;border:2px solid #1C1A17;padding:14px 16px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;font-family:Libre Baskerville,Georgia,serif;font-size:14px;line-height:1.5;color:#1C1A17;box-shadow:4px 4px 0 #1C1A17';
    d.innerHTML = '<span style="flex:1 1 320px">Usamos o Google Analytics para saber quantas pessoas visitam o site. Só ativamos estes cookies se aceitar. <a href="/privacidade" style="color:#9B1C1C">Saber mais</a></span>' +
      '<span style="display:flex;gap:8px"><button type="button" data-v="no" style="font:700 13px Courier Prime,monospace;text-transform:uppercase;letter-spacing:.06em;padding:10px 14px;border:1px solid #1C1A17;background:#E8DFCC;color:#1C1A17;cursor:pointer">Recusar</button>' +
      '<button type="button" data-v="yes" style="font:700 13px Courier Prime,monospace;text-transform:uppercase;letter-spacing:.06em;padding:10px 14px;border:1px solid #1C1A17;background:#1C1A17;color:#F3ECDD;cursor:pointer">Aceitar</button></span>';
    d.addEventListener('click', function (e) { var v = e.target.getAttribute && e.target.getAttribute('data-v'); if (v) set(v); });
    document.body.appendChild(d);
  }
  window.pcConsentShow = show;
  if (!get()) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show(); }
})();
