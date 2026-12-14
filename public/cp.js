/*! CartPing snippet · https://cartping.pages.dev
 * <script src="https://cartping.pages.dev/cp.js" data-store="cp_xxx" data-currency="USD" defer></script>
 * WooCommerce: works on its own (checkout + thank-you page).
 * Any other shop: call CartPing.checkout({...}) when the shopper types their phone, and CartPing.order({...}) after payment.
 */
(function () {
  var me = document.currentScript || document.querySelector("script[data-store][src*='cp.js']");
  if (!me) return;
  var STORE = me.getAttribute("data-store");
  var CURRENCY = me.getAttribute("data-currency") || "USD";
  var API = new URL(me.src).origin + "/api/collect";
  if (!STORE) return;

  function id() {
    try {
      var k = "cartping_id", v = localStorage.getItem(k);
      if (!v) { v = "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return null; }
  }
  function send(body) {
    body.store = STORE;
    var data = JSON.stringify(body);
    // text/plain = no CORS preflight; keepalive so it survives page changes
    try { fetch(API, { method: "POST", body: data, keepalive: true, headers: { "content-type": "text/plain" } }); }
    catch (e) { if (navigator.sendBeacon) navigator.sendBeacon(API, data); }
  }
  function val(sel) { var e = document.querySelector(sel); return e ? (e.value || e.textContent || "").trim() : ""; }
  function num(t) { var m = String(t || "").replace(/[^\d.,]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."); return parseFloat(m) || 0; }

  window.CartPing = {
    checkout: function (c) { c.type = "checkout"; c.ext_id = c.ext_id || id(); c.currency = c.currency || CURRENCY; c.locale = c.locale || navigator.language; send(c); },
    order: function (o) { o.type = "order"; o.ext_id = o.ext_id || id(); send(o); try { localStorage.removeItem("cartping_id"); } catch (e) {} },
  };

  /* ---- WooCommerce ---- */
  var body = document.body;
  if (!body) return;

  if (body.classList.contains("woocommerce-order-received")) {
    window.CartPing.order({
      phone: val(".woocommerce-customer-details--phone"),
      email: val(".woocommerce-customer-details--email"),
      total: num(val(".woocommerce-order-overview__total .amount")),
    });
    return;
  }

  if (!document.querySelector("form.checkout #billing_phone")) return;
  var timer = null, last = "";
  function capture() {
    var phone = val("#billing_phone");
    if (phone.replace(/\D/g, "").length < 7) return;
    var items = Array.prototype.map.call(document.querySelectorAll(".woocommerce-checkout-review-order-table .cart_item .product-name"), function (e) {
      return e.textContent.replace(/\s+/g, " ").trim();
    }).join(", ").slice(0, 300);
    var c = {
      name: val("#billing_first_name"),
      phone: phone,
      email: val("#billing_email"),
      country: val("#billing_country"),
      items: items,
      total: num(val(".order-total .amount")),
      cart_url: location.origin + location.pathname,
    };
    var key = JSON.stringify(c);
    if (key === last) return;
    last = key;
    window.CartPing.checkout(c);
  }
  document.addEventListener("input", function (e) {
    if (!e.target || !e.target.id || e.target.id.indexOf("billing_") !== 0) return;
    clearTimeout(timer);
    timer = setTimeout(capture, 1500);
  }, true);
  document.addEventListener("change", function () { clearTimeout(timer); timer = setTimeout(capture, 800); }, true);
})();
