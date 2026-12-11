(() => {
  const menuSection = document.querySelector("#menu .wrap");
  const menuContent = document.getElementById("menucontent");
  if (!menuSection || !menuContent || !window.BOLETOrderIdsByGroup) return;

  const catalog = new Map();
  const cart = new Map();
  const money = (cents) => new Intl.NumberFormat(document.documentElement.lang === "tr" ? "tr-TR" : "de-AT", { style: "currency", currency: "EUR" }).format(cents / 100);
  let latestTranslation = null;
  const t = (turkish, german) => {
    latestTranslation = { tr: turkish, de: german };
    return document.documentElement.lang === "tr" ? turkish : german;
  };
  const saved = (() => { try { return JSON.parse(localStorage.getItem("bolet-cart-v1") || "[]"); } catch { return []; } })();
  let ordersEnabled = false;
  let orderKey = (() => { try { return localStorage.getItem("bolet-order-key-v1") || ""; } catch { return ""; } })();
  let placing = false;
  let uncertain = (() => { try { return localStorage.getItem("bolet-order-pending-v1") === "1"; } catch { return false; } })();
  let pendingPayload = (() => { try { const value = sessionStorage.getItem("bolet-order-payload-v1"); return value ? JSON.parse(value) : null; } catch { return null; } })();

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function localCatalog() {
    const groups = window.BOLET_MENU_GROUPS || [];
    groups.forEach((group) => group.items.forEach((item, index) => {
      const ids = window.BOLETOrderIdsByGroup[group.id]?.[index];
      if (!ids) return;
      const name = item[1];
      const german = item[0];
      if (Array.isArray(ids)) {
        catalog.set(ids[0], { id: ids[0], name: `${name} · 33 cm`, german: `${german} · 33 cm`, priceCents: Math.round(item[2] * 100) });
        catalog.set(ids[1], { id: ids[1], name: `${name} · 50 cm`, german: `${german} · 50 cm`, priceCents: Math.round(item[3] * 100) });
      } else catalog.set(ids, { id: ids, name, german, priceCents: Math.round(item[2] * 100) });
    }));
  }

  function persist() {
    try {
      localStorage.setItem("bolet-cart-v1", JSON.stringify([...cart.values()]));
      if (orderKey) localStorage.setItem("bolet-order-key-v1", orderKey);
      else localStorage.removeItem("bolet-order-key-v1");
      if (uncertain) localStorage.setItem("bolet-order-pending-v1", "1");
      else localStorage.removeItem("bolet-order-pending-v1");
      if (uncertain && pendingPayload) sessionStorage.setItem("bolet-order-payload-v1", JSON.stringify(pendingPayload));
      else sessionStorage.removeItem("bolet-order-payload-v1");
    } catch {}
  }

  function add(productId, quantity = 1, notes = "") {
    if (uncertain || !catalog.has(productId)) return;
    const prior = cart.get(productId);
    cart.set(productId, { productId, quantity: Math.min(20, (prior?.quantity || 0) + quantity), notes: prior?.notes || notes });
    orderKey = "";
    persist();
    renderCart();
    setTab("cart");
  }

  function setTab(tab) {
    const isCart = tab === "cart";
    document.getElementById("filters").hidden = isCart;
    menuContent.hidden = isCart;
    const footnote = document.querySelector("#menu .footnote");
    if (footnote) footnote.hidden = isCart;
    document.getElementById("customerCartPanel").hidden = !isCart;
    document.getElementById("menuTab").classList.toggle("selected", !isCart);
    document.getElementById("cartTab").classList.toggle("selected", isCart);
    document.getElementById("menuTab").setAttribute("aria-pressed", String(!isCart));
    document.getElementById("cartTab").setAttribute("aria-pressed", String(isCart));
    if (isCart) document.getElementById("customerCartPanel").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function mount() {
    const style = document.createElement("style");
    style.textContent = `
      .customer-order-tabs{display:inline-flex;gap:5px;margin:8px 0 22px;padding:5px;border:1px solid #e1d8ca;border-radius:999px;background:#f5f0e7;box-shadow:inset 0 1px 2px #3a28130c}
      .customer-order-tab{min-height:40px;border:1px solid transparent;border-radius:999px;background:transparent;color:#6d6256;padding:0 17px;font:750 11px var(--sans);cursor:pointer;transition:background .2s,color .2s,box-shadow .2s}
      .customer-order-tab:hover{color:#a91018}.customer-order-tab:focus-visible,.menu-order-add:focus-visible,.customer-cart-controls button:focus-visible{outline:3px solid #d9ad6d;outline-offset:2px}
      .customer-order-tab.selected{background:#211a15;border-color:#211a15;color:#fffaf2;box-shadow:0 4px 12px #211a152e}
      .customer-order-tab em{display:inline-grid;place-items:center;min-width:21px;height:21px;margin-left:7px;border-radius:50%;background:#ed101b;color:white;font-style:normal;font-size:10px}
      .menu-order-add{display:block;min-height:36px;margin-top:5px;border:0;border-radius:999px;background:#1b1712;color:#fff8ee;padding:6px 10px;font:700 9px var(--sans);cursor:pointer;white-space:nowrap}
      .menu-order-add:hover{background:#a91018}
      .customer-cart-panel{position:relative;overflow:hidden;margin-top:16px;padding:clamp(20px,4vw,34px);border:1px solid #d8c49d;border-radius:24px;background:radial-gradient(ellipse at 100% 0%,#f4ead733 0,transparent 42%),linear-gradient(145deg,#fffdf9,#f7f1e8);box-shadow:0 24px 65px rgba(43,29,17,.11),0 2px 8px rgba(43,29,17,.05);color:#211b15}
      .customer-cart-panel[hidden]{display:none}
      .customer-cart-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:20px;padding-bottom:19px;border-bottom:1px solid #e7dece}
      .customer-cart-kicker,.customer-checkout-kicker{display:block;margin-bottom:7px;color:#a3131a;font-size:9px;font-weight:850;letter-spacing:.2em;text-transform:uppercase}
      .customer-cart-heading h3{font:400 clamp(30px,4vw,38px)/1.02 var(--serif);margin:0;color:#201912}
      .customer-cart-heading p{color:#74695e;font-size:11px;line-height:1.55;margin:8px 0 0}
      .customer-cart-heading #cartCall{flex:none;border-color:#d7c8ae;color:#44382b;background:#fffcf6}
      .customer-cart-lines{display:grid;gap:11px}
      .customer-cart-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:13px 16px;padding:17px;border:1px solid #e8e0d4;border-radius:16px;background:#fffefa;box-shadow:0 4px 14px #38230b08;transition:border-color .2s,transform .2s,box-shadow .2s}
      .customer-cart-line:hover{border-color:#d9c49b;box-shadow:0 9px 22px #38230b0e;transform:translateY(-1px)}
      .customer-cart-item-info{min-width:0;align-self:center}
      .customer-cart-line h4{font:500 16px/1.25 var(--serif);margin:0 0 5px;color:#241b14}
      .customer-cart-line small{color:#786d61;font-size:10px}
      .customer-cart-line-total{display:block;margin-top:7px;color:#8f151c;font-size:12px;font-weight:800}
      .customer-cart-controls{display:flex;align-items:center;gap:7px;justify-content:flex-end;align-self:center;padding:4px;border:1px solid #e8e0d5;border-radius:999px;background:#f8f4ec}
      .customer-cart-controls button{display:grid;place-items:center;width:31px;height:31px;border:1px solid #ded4c6;border-radius:50%;background:#fffefa;color:#211b15;cursor:pointer;font-size:16px;transition:background .15s,color .15s,border .15s}
      .customer-cart-controls button:hover:not(:disabled){border-color:#c51b22;background:#c51b22;color:white}
      .customer-cart-controls strong{min-width:20px;text-align:center;font-size:12px}
      .customer-cart-controls .remove{width:auto;height:29px;padding:0 8px;border:0;background:transparent;color:#8e2929;font-size:10px;font-weight:700;text-decoration:none}
      .customer-note-wrap{grid-column:1/-1;display:grid;gap:6px;margin-top:1px}
      .customer-note-label{color:#8c7c6b;font-size:8px;font-weight:850;letter-spacing:.16em;text-transform:uppercase}
      .customer-cart-note{width:100%;min-height:49px;resize:vertical;border:1px solid #e1d8ca;border-radius:10px;padding:10px 12px;background:#fbf9f4;color:#211b15;font:11px/1.5 var(--sans);transition:border-color .2s,box-shadow .2s}
      .customer-cart-note:focus,.customer-checkout input:focus{outline:none;border-color:#b99052;box-shadow:0 0 0 3px #d9ad6d2b}
      .customer-cart-total{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:17px 0 10px;padding:17px 20px;border:1px solid #3a3026;border-radius:15px;background:linear-gradient(115deg,#211a15,#30251b);color:#fff9ef;font:16px var(--serif);box-shadow:0 9px 22px #211a1520}
      .customer-cart-total strong{color:#f1cc89;font:700 23px/1 var(--serif);font-variant-numeric:tabular-nums}
      .customer-order-hint{margin:12px 0 20px;padding:11px 13px;border:1px solid #eadcc2;border-left:3px solid #bd1b22;border-radius:8px;background:#fbf5e9;color:#665a4d;font-size:10px;line-height:1.55}
      .customer-checkout-heading{margin:21px 0 11px}
      .customer-checkout-heading h4{margin:0;color:#241b14;font:400 23px/1.1 var(--serif)}
      .customer-checkout{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:18px;border:1px solid #e6ddcf;border-radius:17px;background:#fffefa}
      .customer-checkout label{display:grid;gap:7px;font-size:10px;font-weight:750;color:#51483e}
      .customer-checkout input:not([type="checkbox"]){width:100%;min-height:44px;border:1px solid #ded5c8;border-radius:10px;padding:0 12px;background:#fbf9f5;color:#211b15;font:12px var(--sans);transition:border-color .2s,box-shadow .2s}
      .customer-checkout .wide{grid-column:1/-1}
      .customer-checkout .confirm-row{display:flex;align-items:flex-start;gap:10px;padding:11px 12px;border-radius:10px;background:#f8f3e9;font-weight:500;line-height:1.55}
      .customer-checkout .confirm-row input{flex:none;width:17px;min-height:17px;margin:1px 0 0;accent-color:#b8151d}
      .customer-order-submit{grid-column:1/-1;min-height:52px;border:0;border-radius:999px;background:linear-gradient(110deg,#e31821,#b60e18);color:white;font:850 12px var(--sans);letter-spacing:.04em;cursor:pointer;box-shadow:0 9px 22px #c2151d35;transition:transform .18s,box-shadow .18s,filter .18s}
      .customer-order-submit:hover:not(:disabled){filter:brightness(1.06);transform:translateY(-1px);box-shadow:0 13px 25px #c2151d40}
      .customer-order-submit:disabled{opacity:.46;cursor:not-allowed;box-shadow:none}
      .customer-order-state{min-height:20px;margin:13px 2px 0;color:#544b41;font-size:11px;line-height:1.55}
      .customer-order-state[data-kind="error"]{color:#a31219}.customer-order-state[data-kind="success"]{color:#26703b}
      .customer-cart-empty{display:grid;justify-items:center;gap:8px;padding:33px 20px;border:1px dashed #d9cbb4;border-radius:15px;background:#fbf8f1;color:#766d62;font-size:12px;text-align:center}
      .customer-cart-empty-mark{display:grid;place-items:center;width:38px;height:38px;border:1px solid #d8bf8e;border-radius:50%;color:#b3171e;font:700 17px var(--serif)}
      @media(max-width:650px){.customer-cart-panel{padding:18px 15px;border-radius:20px}.customer-order-tabs{display:flex;width:max-content;max-width:100%}.customer-order-tab{padding:0 12px;font-size:10px}.customer-cart-heading{align-items:flex-start;flex-wrap:wrap}.customer-cart-heading>div{flex:1 1 180px;min-width:0}.customer-cart-heading h3{font-size:29px}.customer-cart-heading p{max-width:25ch}.customer-cart-heading #cartCall{margin-left:auto;padding:10px 12px;min-height:40px;font-size:9px}.customer-cart-line{grid-template-columns:minmax(0,1fr) auto;gap:12px 8px;padding:14px 12px}.customer-cart-line h4{font-size:15px}.customer-cart-controls{gap:4px}.customer-cart-controls button{width:29px;height:29px}.customer-cart-controls .remove{padding:0 5px}.customer-cart-total{padding:15px 16px}.customer-checkout{grid-template-columns:1fr;padding:14px}.customer-checkout .wide,.customer-order-submit{grid-column:auto}.customer-checkout-heading h4{font-size:21px}}
    `;
    document.head.append(style);
    const tabs = document.createElement("div");
    tabs.className = "customer-order-tabs";
    tabs.innerHTML = '<button class="customer-order-tab selected" id="menuTab" type="button" aria-pressed="true"></button><button class="customer-order-tab" id="cartTab" type="button" aria-pressed="false"></button>';
    const heading = document.querySelector("#menu .sectionhead");
    heading.after(tabs);
    const panel = document.createElement("div");
    panel.id = "customerCartPanel";
    panel.className = "customer-cart-panel";
    panel.hidden = true;
    panel.innerHTML = `
      <div class="customer-cart-heading"><div><span class="customer-cart-kicker" id="cartEyebrow"></span><h3 id="cartHeading"></h3><p id="cartIntro"></p></div><a class="btn outline" href="tel:+436606980025" id="cartCall"></a></div>
      <div id="customerCartLines" class="customer-cart-lines"></div>
      <div class="customer-cart-total"><span id="cartTotalLabel"></span><strong id="customerCartTotal">0,00 €</strong></div>
      <p class="customer-order-hint" id="extraPriceHint"></p>
      <div class="customer-checkout-heading"><span class="customer-checkout-kicker" id="checkoutEyebrow"></span><h4 id="checkoutHeading"></h4></div>
      <form id="customerCheckout" class="customer-checkout">
        <label class="wide"><span id="pickupLabel"></span><input id="pickupRequested" name="pickupRequested" required maxlength="100" autocomplete="off"></label>
        <label><span id="customerNameLabel"></span><input name="customerName" maxlength="80" autocomplete="name"></label>
        <label><span id="customerPhoneLabel"></span><input name="customerPhone" maxlength="30" autocomplete="tel" inputmode="tel"></label>
        <label class="confirm-row wide"><input type="checkbox" id="orderConfirmation" required><span id="orderConfirmationLabel"></span></label>
        <button class="customer-order-submit" id="placeOrder" type="submit"></button>
      </form>
      <p class="customer-order-state" id="customerOrderState" role="status" aria-live="polite"></p>`;
    const footnote = document.querySelector("#menu .footnote");
    footnote.after(panel);
    document.getElementById("menuTab").addEventListener("click", () => setTab("menu"));
    document.getElementById("cartTab").addEventListener("click", () => setTab("cart"));
    document.getElementById("customerCheckout").addEventListener("submit", submitOrder);
    updateCopy();
  }

  function updateCopy() {
    const tr = document.documentElement.lang === "tr";
    document.getElementById("menuTab").textContent = tr ? "Menüden seç" : "Aus der Karte wählen";
    document.getElementById("cartTab").innerHTML = `${tr ? "Sepet" : "Warenkorb"}<em id="cartCount">0</em>`;
    document.getElementById("cartEyebrow").textContent = tr ? "BOLET · VİYANA" : "BOLET · WIEN";
    document.getElementById("cartHeading").textContent = tr ? "Sipariş sepetin" : "Dein Warenkorb";
    document.getElementById("cartIntro").textContent = tr ? "Ürünleri, miktarları ve özel isteklerini gözden geçir." : "Prüfe Produkte, Mengen und Sonderwünsche.";
    document.getElementById("cartCall").textContent = tr ? "Telefonla ara" : "BOLET anrufen";
    document.getElementById("cartTotalLabel").textContent = tr ? "Menü toplamı" : "Zwischensumme";
    document.getElementById("pickupLabel").textContent = tr ? "Gel-al saati (zorunlu)" : "Gewünschte Abholzeit (Pflicht)";
    document.getElementById("pickupRequested").placeholder = tr ? "Örn. 18:30 veya 20 dakika sonra" : "z. B. 18:30 oder in 20 Minuten";
    document.getElementById("customerNameLabel").textContent = tr ? "İsim (isteğe bağlı)" : "Name (optional)";
    document.getElementById("customerPhoneLabel").textContent = tr ? "Telefon (isteğe bağlı)" : "Telefon (optional)";
    document.getElementById("checkoutEyebrow").textContent = tr ? "SON ADIM" : "LETZTER SCHRITT";
    document.getElementById("checkoutHeading").textContent = tr ? "Gel-al bilgileri" : "Abholung & Kontakt";
    document.getElementById("orderConfirmationLabel").textContent = tr ? "Ürünleri ve menü toplamını kontrol ettim. Siparişimi yalnızca gel-al için BOLET'e gönderiyorum; istenen saat işletme tarafından teyit edilir." : "Ich habe Produkte und Zwischensumme geprüft. Ich sende die Bestellung zur Selbstabholung an BOLET; die gewünschte Zeit muss vom Geschäft bestätigt werden.";
    document.getElementById("placeOrder").textContent = tr ? "Jetzt bestellen · BOLET'e gönder" : "Jetzt bestellen · an BOLET senden";
    document.getElementById("extraPriceHint").textContent = tr ? "Özel istekler fiyata dahil değildir. Ek malzeme veya değişiklik ücreti varsa BOLET teyit eder. Teslimat yoktur; yalnızca gel-al." : "Sonderwünsche sind nicht eingepreist. BOLET bestätigt mögliche Aufpreise für Extras oder Änderungen. Keine Lieferung, nur Selbstabholung.";
    const state = document.getElementById("customerOrderState");
    if (state?.dataset.tr && state?.dataset.de) state.textContent = tr ? state.dataset.tr : state.dataset.de;
    renderCart();
  }

  function createMenuButton(productId) {
    const button = document.createElement("button");
    button.className = "menu-order-add";
    button.type = "button";
    button.dataset.orderAdd = productId;
    button.textContent = t("+ Sepete ekle", "+ Hinzufügen");
    return button;
  }

  function enhanceMenu() {
    const groups = window.BOLET_MENU_GROUPS || [];
    menuContent.querySelectorAll(".group").forEach((groupElement) => {
      const heading = groupElement.querySelector(".gtitle")?.textContent.trim();
      const group = groups.find((entry) => entry.de === heading || entry.tr === heading);
      if (!group) return;
      groupElement.querySelectorAll(".item").forEach((itemElement, index) => {
        if (itemElement.dataset.orderEnhanced) return;
        const ids = window.BOLETOrderIdsByGroup[group.id]?.[index];
        if (!ids) return;
        itemElement.dataset.orderEnhanced = "true";
        if (Array.isArray(ids)) {
          const sizeRows = itemElement.querySelectorAll(".sizes > span");
          ids.forEach((id, sizeIndex) => sizeRows[sizeIndex]?.append(createMenuButton(id)));
        } else itemElement.querySelector(".price")?.append(createMenuButton(ids));
      });
    });
  }

  function updateState(message, kind = "") {
    const state = document.getElementById("customerOrderState");
    const text = String(message);
    const language = document.documentElement.lang === "tr" ? "tr" : "de";
    if (latestTranslation && text === latestTranslation[language]) {
      state.dataset.tr = latestTranslation.tr;
      state.dataset.de = latestTranslation.de;
    } else {
      delete state.dataset.tr;
      delete state.dataset.de;
    }
    state.textContent = text;
    state.dataset.kind = kind;
  }

  function unavailableOrderMessage() {
    if (location.protocol === "file:") {
      return t(
        "Bu, bilgisayarındaki yerel dosya önizlemesi; sipariş buradan BOLET'e gönderilemez. Yayımlanmış HTTPS müşteri sitesini aç veya +43 660 698 0025'i ara.",
        "Dies ist eine lokale Dateivorschau auf deinem Computer. Von hier kann keine Bestellung an BOLET gesendet werden. Öffne die veröffentlichte HTTPS-Kundenseite oder ruf +43 660 698 0025 an."
      );
    }
    return t(
      "Çevrimiçi sipariş şu anda etkin değil; sipariş kaydedilmedi. Lütfen BOLET'i +43 660 698 0025'ten ara.",
      "Online-Bestellungen sind derzeit nicht freigeschaltet; die Bestellung wurde nicht gespeichert. Bitte ruf BOLET unter +43 660 698 0025 an."
    );
  }

  function knownOrderErrorMessage(status, message = "") {
    if (status === 503 && /nicht aktiviert/i.test(message)) {
      return t(
        "Çevrimiçi sipariş şu anda etkin değil; sipariş gönderilmedi. Lütfen BOLET'i +43 660 698 0025'ten ara.",
        "Online-Bestellungen sind derzeit nicht freigeschaltet; es wurde nichts gesendet. Bitte ruf BOLET unter +43 660 698 0025 an."
      );
    }
    if (status === 403) {
      return t(
        "Sipariş bağlantısı güvenlik kontrolünden geçmedi; sipariş gönderilmedi. Lütfen BOLET'i telefonla ara.",
        "Die Bestellverbindung hat die Sicherheitsprüfung nicht bestanden; es wurde nichts gesendet. Bitte ruf BOLET an."
      );
    }
    return t(
      "Sipariş bilgileri kabul edilmedi; sipariş gönderilmedi. Bilgileri kontrol et veya BOLET'i ara.",
      "Die Bestellangaben wurden nicht akzeptiert; es wurde nichts gesendet. Bitte prüfe die Angaben oder ruf BOLET an."
    );
  }

  function renderCart() {
    if (!document.getElementById("customerCartLines")) return;
    const list = document.getElementById("customerCartLines");
    list.replaceChildren();
    let total = 0;
    for (const line of cart.values()) {
      const product = catalog.get(line.productId);
      if (!product) continue;
      total += product.priceCents * line.quantity;
      const article = document.createElement("article");
      article.className = "customer-cart-line";
      const info = document.createElement("div");
      info.className = "customer-cart-item-info";
      const title = document.createElement("h4");
      title.textContent = document.documentElement.lang === "tr" ? product.name : product.german;
      const amount = document.createElement("small");
      amount.textContent = `${money(product.priceCents)} ${t(" / adet", "pro Stück")}`;
      const lineTotal = document.createElement("strong");
      lineTotal.className = "customer-cart-line-total";
      lineTotal.textContent = `${line.quantity} × ${money(product.priceCents)} = ${money(product.priceCents * line.quantity)}`;
      info.append(title, amount, lineTotal);
      const controls = document.createElement("div");
      controls.className = "customer-cart-controls";
      const minus = document.createElement("button"); minus.type = "button"; minus.textContent = "−"; minus.setAttribute("aria-label", t("Miktarı azalt", "Menge verringern"));
      const qty = document.createElement("strong"); qty.textContent = String(line.quantity);
      const plus = document.createElement("button"); plus.type = "button"; plus.textContent = "+"; plus.setAttribute("aria-label", t("Miktarı artır", "Menge erhöhen"));
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "remove"; remove.textContent = t("Kaldır", "Entfernen");
      minus.disabled = plus.disabled = remove.disabled = uncertain;
      minus.addEventListener("click", () => changeQuantity(line.productId, -1));
      plus.addEventListener("click", () => changeQuantity(line.productId, 1));
      remove.addEventListener("click", () => { if (!uncertain) { cart.delete(line.productId); orderKey = ""; persist(); renderCart(); } });
      controls.append(minus, qty, plus, remove);
      const noteWrap = document.createElement("label");
      noteWrap.className = "customer-note-wrap";
      const noteLabel = document.createElement("span");
      noteLabel.className = "customer-note-label";
      noteLabel.textContent = t("Mutfak notu · isteğe bağlı", "Hinweis für die Küche · optional");
      const note = document.createElement("textarea");
      note.className = "customer-cart-note";
      note.maxLength = 240;
      note.setAttribute("aria-label", noteLabel.textContent);
      note.placeholder = t("Özel istek (isteğe bağlı), örn. Pizza: bol mısır", "Sonderwunsch (optional), z. B. Pizza: extra Mais");
      note.value = line.notes || "";
      note.disabled = uncertain;
      note.addEventListener("input", () => { line.notes = note.value; orderKey = ""; persist(); });
      noteWrap.append(noteLabel, note);
      article.append(info, controls, noteWrap);
      list.append(article);
    }
    if (!cart.size) {
      const empty = document.createElement("div"); empty.className = "customer-cart-empty";
      const mark = document.createElement("span"); mark.className = "customer-cart-empty-mark"; mark.textContent = "B";
      const message = document.createElement("span"); message.textContent = t("Sepetin boş. Menünden ürün seçip ekle.", "Dein Warenkorb ist leer. Wähle Produkte aus der Karte.");
      empty.append(mark, message); list.append(empty);
    }
    document.getElementById("customerCartTotal").textContent = money(total);
    const count = [...cart.values()].reduce((sum, line) => sum + line.quantity, 0);
    document.getElementById("cartCount").textContent = String(count);
    document.getElementById("placeOrder").disabled = placing;
    const checkout = document.getElementById("customerCheckout");
    if (checkout) Array.from(checkout.elements).forEach((field) => {
      if (field.id !== "placeOrder") field.disabled = Boolean(uncertain && pendingPayload);
    });
    if (placing) {
      // Keep the in-progress status visible while the request is being sent.
    } else if (uncertain) {
      updateState(pendingPayload
        ? t("Önceki gönderimin sonucu belirsiz. Aynı sipariş güvenli şekilde yeniden gönderilebilir; ürünler ve bilgiler sabit tutuldu.", "Der Status der letzten Übermittlung ist unklar. Dieselbe Bestellung kann sicher erneut gesendet werden; Produkte und Angaben bleiben unverändert.")
        : t("Önceki gönderimin sonucu belirsiz. Abholzeitini ve onay kutusunu doldurup tekrar gönder; aynı sipariş anahtarı kullanılır.", "Der Status der letzten Übermittlung ist unklar. Trage Abholzeit und Bestätigung ein und sende erneut; derselbe Bestellschlüssel wird verwendet."), "error");
    } else if (!ordersEnabled && !document.getElementById("customerOrderState").textContent) {
      updateState(unavailableOrderMessage());
    }
  }

  function changeQuantity(productId, delta) {
    if (uncertain) return;
    const line = cart.get(productId);
    if (!line) return;
    line.quantity = Math.max(0, Math.min(20, line.quantity + delta));
    if (!line.quantity) cart.delete(productId);
    orderKey = "";
    persist();
    renderCart();
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (placing) return;
    if (!cart.size) {
      updateState(t("Sepetin boş. Önce menüden ürün ekle.", "Dein Warenkorb ist leer. Wähle zuerst Produkte aus der Karte."), "error");
      setTab("menu");
      document.getElementById("menucontent").scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    if (!ordersEnabled && !uncertain) {
      updateState(unavailableOrderMessage(), "error");
      document.getElementById("customerOrderState").scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    const form = event.currentTarget;
    let payload = uncertain && pendingPayload ? pendingPayload : null;
    if (!payload) {
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const items = [...cart.values()].map((line) => ({ productId: line.productId, quantity: line.quantity, ...(line.notes.trim() ? { notes: line.notes.trim() } : {}) }));
      orderKey ||= uuid();
      payload = { items, pickupRequested: String(data.get("pickupRequested") || "").trim(), customerName: String(data.get("customerName") || "").trim(), customerPhone: String(data.get("customerPhone") || "").trim(), confirmationText: document.documentElement.lang === "tr" ? "evet" : "ja", idempotencyKey: orderKey };
    } else orderKey = payload.idempotencyKey;
    pendingPayload = payload;
    uncertain = true;
    persist();
    placing = true;
    document.getElementById("placeOrder").disabled = true;
    updateState(t("Sipariş güvenli şekilde kaydediliyor…", "Bestellung wird sicher gespeichert …"));
    renderCart();
    const orderController = new AbortController();
    const orderTimeout = window.setTimeout(() => orderController.abort(), 20000);
    try {
      const response = await fetch(new URL("./api/orders", location.href), { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload), signal: orderController.signal });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.saved !== true) {
        const activationDisabled = response.status === 503 && /nicht aktiviert/i.test(String(result.error || ""));
        const known = (response.status >= 400 && response.status < 500) || activationDisabled;
        const message = known
          ? knownOrderErrorMessage(response.status, String(result.error || ""))
          : result.error || t("Sipariş kaydedilemedi.", "Bestellung konnte nicht gespeichert werden.");
        throw Object.assign(new Error(message), { known });
      }
      const number = result.order?.orderNumber || "";
      const notification = result.order?.notificationStatus;
      cart.clear(); orderKey = ""; uncertain = false; pendingPayload = null; persist(); renderCart();
      form.reset();
      updateState(notification === "accepted_by_telegram"
        ? t(`Sipariş #${number} kaydedildi. BOLET çalışan ekranına gönderildi ve bildirim Telegram tarafından kabul edildi. Gel-al saati işletme teyidi bekliyor.`, `Bestellung #${number} gespeichert und im BOLET-Mitarbeiterbereich sichtbar. Telegram hat die Benachrichtigung angenommen. Die Abholzeit muss das Geschäft bestätigen.`)
        : t(`Sipariş #${number} kaydedildi ve çalışan ekranında görünüyor. Telegram bildirimi henüz onaylanmadı; gel-al saatini BOLET teyit edecek.`, `Bestellung #${number} gespeichert und im Mitarbeiterbereich sichtbar. Die Telegram-Benachrichtigung ist noch nicht bestätigt; BOLET muss die Abholzeit bestätigen.`), "success");
      setTab("cart");
    } catch (error) {
      if (error.known) { uncertain = false; pendingPayload = null; persist(); updateState(error.message, "error"); }
      else { uncertain = true; persist(); updateState(t("Bağlantı koptu; siparişin kaydedilip kaydedilmediği belirsiz. Aynı sepeti değiştirmeden tekrar göndererek aynı sipariş numarasını kontrol et.", "Verbindung unterbrochen; der Speicherstatus ist unklar. Sende denselben Warenkorb unverändert erneut, um dieselbe Bestellnummer abzurufen."), "error"); }
    } finally {
      window.clearTimeout(orderTimeout);
      placing = false;
      renderCart();
    }
  }

  window.BOLETOrderCart = {
    merge(items, pickupRequested = "") {
      if (!Array.isArray(items) || items.some((item) => !catalog.has(item.productId))) return false;
      items.forEach((item) => {
        const current = cart.get(item.productId);
        cart.set(item.productId, { productId: item.productId, quantity: Math.min(20, (current?.quantity || 0) + item.quantity), notes: current?.notes || "" });
      });
      if (pickupRequested) document.getElementById("pickupRequested").value = pickupRequested;
      orderKey = ""; persist(); renderCart(); setTab("cart");
      return true;
    },
    open() { setTab("cart"); },
    isEnabled() { return ordersEnabled; }
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-order-add]");
    if (button) add(button.dataset.orderAdd);
  });
  const observer = new MutationObserver(enhanceMenu);
  observer.observe(menuContent, { childList: true, subtree: true });
  document.getElementById("language")?.addEventListener("click", () => window.setTimeout(updateCopy, 0));

  localCatalog();
  saved.filter((line) => line && catalog.has(line.productId) && Number.isInteger(line.quantity) && line.quantity > 0).forEach((line) => cart.set(line.productId, { productId: line.productId, quantity: Math.min(20, line.quantity), notes: typeof line.notes === "string" ? line.notes.slice(0, 240) : "" }));
  mount();
  enhanceMenu();
  renderCart();

  if (location.protocol !== "file:") {
    const menuController = new AbortController();
    const menuTimeout = window.setTimeout(() => menuController.abort(), 8000);
    fetch(new URL("./api/menu", location.href), { cache: "no-store", headers: { Accept: "application/json" }, signal: menuController.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("order settings unavailable")))
      .then((data) => {
        if (Array.isArray(data.orderableProducts)) {
          catalog.clear();
          data.orderableProducts.forEach((product) => catalog.set(product.id, product));
        }
        ordersEnabled = data.websiteOrdersEnabled === true;
        const state = document.getElementById("customerOrderState");
        if (ordersEnabled) updateState(t("Sipariş sistemi açık. Yalnızca gel-al; sipariş, ‘Jetzt bestellen’ ile açık onayından sonra çalışan ekranına gönderilir.", "Online-Bestellung aktiv. Nur Selbstabholung; mit ‘Jetzt bestellen’ wird die bestätigte Bestellung an den Mitarbeiterbereich gesendet."));
        else updateState(t("Çevrimiçi sipariş henüz etkin değil. Sepetini hazırlayabilirsin; gerçek siparişler sistem etkinleştirildikten sonra BOLET'e gönderilir. Şimdilik telefon: +43 660 698 0025.", "Online-Bestellungen sind noch nicht freigeschaltet. Du kannst den Warenkorb vorbereiten; echte Bestellungen werden an BOLET gesendet, sobald das System aktiviert ist. Bis dahin telefonisch: +43 660 698 0025."));
        renderCart();
      })
      .catch(() => {
        ordersEnabled = false;
        updateState(t("Sipariş bağlantısı şu anda kullanılamıyor; sipariş gönderilmedi. Lütfen BOLET'i +43 660 698 0025'ten ara.", "Die Bestellverbindung ist derzeit nicht erreichbar; es wurde keine Bestellung gesendet. Bitte ruf BOLET unter +43 660 698 0025 an."), "error");
        renderCart();
      })
      .finally(() => window.clearTimeout(menuTimeout));
  }

  document.addEventListener("languagechange", updateCopy);
})();
