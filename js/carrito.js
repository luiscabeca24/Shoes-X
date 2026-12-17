const categoryIcons = {
    "Básquetbol": "🏀",
    "Skateboarding": "🛹",
    "Lifestyle": "👟",
    "Ediciones especiales": "💎"
};


/* ========================================
   SHOES X - CARRITO
   VERSION DE PRUEBA VISUAL
======================================== */

const cartMoney = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

const SHIPPING_COST = 300;
let cartLoadVersion = 0;



function cartFinalPrice(product) {
    const discount = Number(product.descuento) || 0;

    return Math.round(
        Number(product.precio) * (100 - discount)
    ) / 100;
}

function cartElement(tag, className, content) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;

    return element;
}

function createCartItem(product, item, cartItems, rerender) {

    const card = cartElement("article", "cart-item");

    const imageLink = cartElement("a", "cart-item-image");
    imageLink.href = `producto.html?id=${product.id}`;

    const image = document.createElement("img");
    image.src = product.imagen;
    image.alt = product.nombre;
    imageLink.append(image);

    const details = cartElement("div", "cart-item-details");

    const brand = cartElement(
        "span", "cart-item-brand", product.marca
    );

    const name = cartElement(
        "a", "cart-item-name", product.nombre
    );

    name.href = imageLink.href;

    const colors = Array.isArray(product.colores)
        ? product.colores.join(", ")
        : product.colores;

    const meta = cartElement(
        "p",
        "cart-item-meta",
        `Talla: ${item.size} MX | Color: ${colors}`
    );

    const sizeEditor = cartElement("div", "cart-size-editor");

    const sizeLabel = cartElement("label", "", "Cambiar talla:");

    const sizeSelect = cartElement("select", "cart-size-select");

    sizeSelect.setAttribute("aria-label", "Cambiar talla del producto");

    const sizeKey = `${product.id}:${item.originalSize}`;

    function stockForSize(size) {
        return Number(product.stockPorTalla?.[String(Number(size))]) || 0;
    }

    function availableSize(size) {
        const reserved = cartItems.reduce((sum, other) => {
            if (
                Number(other.productId) === Number(product.id) &&
                Number(other.originalSize) !== Number(item.originalSize) &&
                Number(other.size) === Number(size)
            ) {
                return sum + Number(other.quantity);
            }

            return sum;
        }, 0);

        return Math.max(0, stockForSize(size) - reserved);
    }

    function saveDraft(newSize, newQuantity, notice = "") {
        pendingSizeChanges.set(sizeKey, {
            productId: Number(product.id),
            oldSize: Number(item.originalSize),
            newSize: Number(newSize),
            allowedSizes: product.tallas.map(Number),
            stock: stockForSize(newSize),
            quantity: newQuantity,
            expectedQuantity: item.originalQuantity,
            notice
        });

        rerender();
    }

    for (const size of product.tallas) {
        const option = document.createElement("option");
        const available = availableSize(size);
        const selected = Number(size) === Number(item.size);

        option.value = size;
        option.selected = selected;
        option.disabled = available === 0 && !selected;

        option.textContent = available === 0
            ? `${size} MX - Sin disponibilidad`
            : `${size} MX`;

        sizeSelect.append(option);
    }

    sizeSelect.addEventListener("change", () => {
        const newSize = Number(sizeSelect.value);
        const available = availableSize(newSize);

        if (available < 1) {
            sizeSelect.value = item.size;
            return;
        }

        const adjustedQuantity = Math.min(item.quantity, available);

        const notice = adjustedQuantity < item.quantity
            ? `\u26A0\uFE0E Solo hay ${adjustedQuantity} ${adjustedQuantity === 1 ? "unidad disponible" : "unidades disponibles"} para esta talla. Se ajustó la cantidad automáticamente.`
            : "";

        saveDraft(newSize, adjustedQuantity, notice);
    });

    sizeLabel.append(sizeSelect);
    sizeEditor.append(sizeLabel);

    const stockNotice = cartElement(
        "p",
        "cart-size-stock-notice",
        pendingSizeChanges.get(sizeKey)?.notice || ""
    );

    stockNotice.setAttribute("role", "status");
    stockNotice.style.color = "#ffb347";
    stockNotice.style.fontSize = "13px";
    stockNotice.style.fontWeight = "600";
    stockNotice.style.margin = "8px 0 0";
    stockNotice.hidden = !stockNotice.textContent;

    sizeEditor.append(stockNotice);

    const priceBox = document.createElement("div");
    const priceRow = cartElement("div", "cart-price-row");

    const discount = Number(product.descuento) || 0;

    const price = cartElement(
        "span",
        "cart-price",
        cartMoney.format(cartFinalPrice(product))
    );

    if (discount > 0) {

        const original = cartElement(
            "div",
            "cart-original-price",
            cartMoney.format(product.precio)
        );

        price.classList.add("cart-price-offer");

        const badge = cartElement(
            "span",
            "sx-discount-badge",
            `-${discount}% OFF`
        );

        priceBox.append(original);
        priceRow.append(price, badge);

    } else {
        priceRow.append(price);
    }

    priceBox.append(priceRow);

    const quantity = cartElement("div", "cart-quantity");

    const minus = cartElement("button", "", "−");
    const number = cartElement("span", "", item.quantity);
    const plus = cartElement("button", "", "+");

    minus.type = "button";
    plus.type = "button";

    minus.setAttribute("aria-label", "Disminuir cantidad");
    plus.setAttribute("aria-label", "Aumentar cantidad");

    minus.disabled = item.quantity <= 1;
    plus.disabled = item.quantity >= availableSize(item.size);

    async function changeQuantity(change) {
        if (changeQuantity.busy) return;

        const newQuantity = item.quantity + change;

        if (
            newQuantity < 1 ||
            newQuantity > availableSize(item.size)
        ) {
            return;
        }

        if (cartEditMode) {
            saveDraft(item.size, newQuantity);
            return;
        }

        changeQuantity.busy = true;
        minus.disabled = true;
        plus.disabled = true;

        try {
            await ShoesXDB.updateCartQuantity(
                product.id,
                item.size,
                newQuantity,
                stockForSize(item.size)
            );

            await loadCart();

        } catch (error) {
            alert(error.message);
            console.error(error);

        } finally {
            changeQuantity.busy = false;
            minus.disabled = item.quantity <= 1;
            plus.disabled = item.quantity >= availableSize(item.size);
        }
    }

    minus.addEventListener("click", () => {
        changeQuantity(-1);
    });

    plus.addEventListener("click", () => {
        changeQuantity(1);
    });

    quantity.append(minus, number, plus);

    details.append(
        brand,
        name,
        meta,
        priceBox,
        quantity
    );

    meta.after(sizeEditor);

    const actions = cartElement("div", "cart-item-actions");
    const remove = cartElement("button", "cart-remove");

    remove.type = "button";
    remove.setAttribute("aria-label", "Eliminar producto");

    remove.innerHTML = `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round">
            <path d="M3 6h18"/>
            <path d="M8 6V4h8v2"/>
            <path d="M5 6l1 15h12l1-15"/>
            <path d="M10 10v7M14 10v7"/>
        </svg>
    `;

    remove.addEventListener("click", async () => {

        if (remove.disabled || clearingCart ||
            openingClearCart || clearCartDialog.open) return;

        cartUndoOperations++;

        remove.disabled = true;

        try {

            const removed = await ShoesXDB.removeFromCart(
                product.id,
                item.originalSize,
                shoesXCurrentUserId(),
                true
            );

            if (removed) {
                showCartUndo(product, removed);
            }

            pendingSizeChanges.delete(sizeKey);

            await loadCart();

        } catch (error) {

            alert("No se pudo eliminar el producto.");
            console.error(error);

        } finally {

            cartUndoOperations--;
            remove.disabled = false;
        }
    });

    actions.append(remove);

    const category = cartElement("div", "cart-item-category");

    const categoryName = cartElement(
        "span",
        "cart-category-name",
        product.categoria
    );

    const categoryIcon = cartElement(
        "span",
        "cart-category-icon",
        categoryIcons[product.categoria] || "👟"
    );

    category.append(categoryName, categoryIcon);

    card.append(imageLink, details, actions, category);

    return card;
}

async function loadCart() {

    const version = ++cartLoadVersion;

    const container = document.getElementById("cart-items");

    try {

        const response = await fetch("data/productos.json");

        if (!response.ok) {
            throw new Error("No se pudo cargar el catalogo.");
        }

        const products = await ShoesXDB.getProductsWithInventory(
            await response.json()
        );

        const savedItems = await ShoesXDB.getCart();

        if (version === cartLoadVersion) {
            renderCart(products, savedItems);
        }

    } catch (error) {
        container.textContent = "No se pudieron cargar los productos.";
        console.error(error);
    }
}

function renderCart(products, savedItems) {
    const container = document.getElementById("cart-items");
    const breakdown = document.getElementById("cart-breakdown");

    container.replaceChildren();
    breakdown.replaceChildren();

    const cartItems = savedItems.map(item => {
        const key = `${item.productId}:${item.size}`;
        const draft = pendingSizeChanges.get(key);

        return {
            ...item,
            originalSize: item.size,
            originalQuantity: item.quantity,
            size: draft ? draft.newSize : item.size,
            quantity: draft ? draft.quantity : item.quantity
        };
    });

    let subtotal = 0;
    let savings = 0;
    let units = 0;

    for (const item of cartItems) {
        const product = products.find(
            p => Number(p.id) === Number(item.productId)
        );

        if (!product) continue;

        const finalPrice = cartFinalPrice(product);

        subtotal += finalPrice * item.quantity;

        savings += (
            Number(product.precio) - finalPrice
        ) * item.quantity;

        units += item.quantity;

        breakdown.append(
            createBreakdownItem(product, item, cartItems)
        );

        container.append(
            createCartItem(
                product,
                item,
                cartItems,
                () => renderCart(products, savedItems)
            )
        );
    }

    const shipping = units > 0
        ? SHIPPING_COST + (units * 50)
        : 0;

    document.getElementById("cart-count").textContent =
        `${units} productos en tu carrito`;

    document.getElementById("cart-subtotal").textContent =
        cartMoney.format(subtotal);

    document.getElementById("cart-shipping").textContent =
        cartMoney.format(shipping);

    document.getElementById("cart-savings").textContent =
        cartMoney.format(savings);

    currentSubtotal = subtotal;
    currentShipping = shipping;

    if (units === 0) {
        cartEditMode = false;
        pendingSizeChanges.clear();

        document.querySelector(".cart-page")
            .classList.remove("editing");

        editButton.textContent = "Editar carrito";
        editButton.setAttribute("aria-pressed", "false");
    }

    updateEmptyCartState(units);
    updateCouponTotal();
}
loadCart();


/* ========================================
   SHOES X - CUPONES PROMOCIONALES
======================================== */

let activeCoupon = null;
let currentSubtotal = 0;
let currentShipping = 0;

function updateCouponTotal() {

    /* LIMPIAR CUPONES CUANDO EL CARRITO ESTA VACIO */

    if (currentSubtotal <= 0) {
        activeCoupon = null;

        sessionStorage.removeItem("shoesx-coupon");

        document.getElementById("coupon").value = "";
        document.getElementById("coupon-message").textContent = "";
    }

    const percentage = activeCoupon
        ? Number(activeCoupon.descuento)
        : 0;

    const discount = Math.round(
        currentSubtotal * percentage
    ) / 100;

    const total = Math.round(
        (currentSubtotal - discount + currentShipping) * 100
    ) / 100;

    document.getElementById("cart-total").textContent =
        cartMoney.format(total);

    document.getElementById("coupon-discount").textContent =
        "-" + cartMoney.format(discount);

    document.getElementById("coupon-discount-row").hidden =
        !activeCoupon || currentSubtotal <= 0;

    document.getElementById("coupon-active").hidden =
        !activeCoupon;

    document.getElementById("coupon-active-text").textContent =
        activeCoupon
            ? `✓ Cupon aplicado: ${percentage}% OFF`
            : "";
}

function couponMessage(text, type) {

    const message = document.getElementById("coupon-message");

    message.textContent = text;
    message.className = `coupon-message ${type}`;
}

async function applyCoupon() {

    const input = document.getElementById("coupon");
    const button = document.getElementById("coupon-apply");

    const code = input.value.trim();

    if (currentSubtotal <= 0) {
        couponMessage("Tu carrito esta vacio.", "error");
        return;
    }

    if (!/^\d{4}-\d{4}-\d{4}-\d{4}$/.test(code)) {
        couponMessage("Introduce un codigo valido de 16 digitos.", "error");
        return;
    }

    button.disabled = true;

    try {

        const response = await fetch("data/cupones.json");

        if (!response.ok) {
            throw new Error("No se pudieron verificar los cupones.");
        }

        const coupons = await response.json();

        const coupon = coupons.find(c =>
            c.codigo === code &&
            c.activo === true &&
            [10,20,30,40,50,60,70,80,90].includes(Number(c.descuento))
        );

        if (!coupon) {
            couponMessage("Codigo incorrecto o no disponible.", "error");
            return;
        }

        if (await shoesXCouponWasUsed(coupon.codigo)) {
            if (activeCoupon?.codigo === coupon.codigo) {
                activeCoupon = null;
                sessionStorage.removeItem("shoesx-coupon");
                updateCouponTotal();
            }

            couponMessage(
                "Este cup\u00f3n ya fue utilizado.",
                "error"
            );
            return;
        }

        activeCoupon = coupon;

        sessionStorage.setItem("shoesx-coupon", coupon.codigo);

        input.value = "";

        couponMessage("Codigo aplicado correctamente.", "success");

        updateCouponTotal();

    } catch (error) {

        couponMessage("No se pudo verificar el codigo.", "error");
        console.error(error);

    } finally {

        button.disabled = false;
    }
}

function removeCoupon() {

    activeCoupon = null;

    sessionStorage.removeItem("shoesx-coupon");

    couponMessage("Codigo promocional retirado.", "success");

    updateCouponTotal();
}

async function restoreCoupon() {

    const savedCode = sessionStorage.getItem("shoesx-coupon");

    if (!savedCode) return;

    try {

        const response = await fetch("data/cupones.json");

        if (!response.ok) return;

        const coupons = await response.json();

        activeCoupon = coupons.find(c =>
            c.codigo === savedCode &&
            c.activo === true &&
            [10,20,30,40,50,60,70,80,90].includes(Number(c.descuento))
        ) || null;

        if (activeCoupon &&
            await shoesXCouponWasUsed(activeCoupon.codigo)) {
            activeCoupon = null;
        }

        if (!activeCoupon) {
            sessionStorage.removeItem("shoesx-coupon");
        }

        updateCouponTotal();

    } catch (error) {

        console.error(error);
    }
}

document.getElementById("coupon-apply")
    .addEventListener("click", applyCoupon);

document.getElementById("coupon-remove")
    .addEventListener("click", removeCoupon);

document.getElementById("coupon")
    .addEventListener("keydown", event => {

        if (event.key === "Enter") {
            event.preventDefault();
            applyCoupon();
        }
    });

restoreCoupon();


/* DESGLOSE INDIVIDUAL DEL SUBTOTAL */

function createBreakdownItem(product, item, cartItems) {

    const row = cartElement("div", "cart-breakdown-row");

    const name = cartElement(
        "span",
        "cart-breakdown-name",
        product.nombre
    );

    if (item.quantity > 1) {

        const quantity = cartElement(
            "span",
            "cart-breakdown-quantity",
            ` × ${item.quantity}`
        );

        name.append(quantity);
    }

    const differentSizes = cartItems.some(other =>
        other.productId === item.productId &&
        Number(other.size) !== Number(item.size)
    );

    if (differentSizes) {
        name.append(cartElement(
            "span",
            "cart-breakdown-size",
            `Talla: ${item.size} MX`
        ));
    }

    name.title = differentSizes
        ? `${product.nombre} - Talla: ${item.size} MX`
        : product.nombre;

    const line = cartElement(
        "span",
        "cart-breakdown-line"
    );

    const price = cartElement(
        "span",
        "cart-breakdown-price",
        cartMoney.format(
            cartFinalPrice(product) * item.quantity
        )
    );

    row.append(name, line, price);

    return row;
}


/* INTERFAZ DEL CARRITO VACIO */

function renderEmptyCart() {

    const container = document.getElementById("cart-items");

    container.innerHTML = `
        <section class="cart-empty-state">

            <div class="cart-empty-icon">
                <svg viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.5"
                     stroke-linecap="round"
                     stroke-linejoin="round">

                    <circle cx="9" cy="21" r="1"/>
                    <circle cx="20" cy="21" r="1"/>
                    <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>
                </svg>
            </div>

            <h2>Tu carrito está vacío</h2>

            <p>
                Tu próximo par de sneakers te está esperando.
                Explora nuestra colección y encuentra tu estilo.
            </p>

            <div class="cart-empty-actions">
                <a class="cart-empty-primary" href="catalogo.html">
                    Explorar catálogo
                </a>

                <a class="cart-empty-secondary"
                   href="catalogo.html?favoritos=1">
                    Ver favoritos
                </a>
            </div>

        </section>
    `;
}

function updateEmptyCartState(units) {

    const empty = units === 0;

    document.getElementById("empty-cart-banner").hidden = !empty;

    document.querySelector(".cart-checkout").disabled = empty || cartEditMode;
    document.querySelector(".cart-edit").disabled = empty;

    document.getElementById("cart-clear").hidden = empty;

    document.getElementById("coupon").disabled = empty;
    document.getElementById("coupon-apply").disabled = empty;

    document.querySelector(".cart-continue").hidden = empty;

    document.getElementById("cart-count").textContent =
        units === 1
            ? "1 producto en tu carrito"
            : `${units} productos en tu carrito`;

    if (empty) {
        renderEmptyCart();
    }
}

/* MODO EDICION DEL CARRITO */

let cartEditMode = false;
const pendingSizeChanges = new Map();

const editButton = document.querySelector(".cart-edit");

editButton.setAttribute("aria-pressed", "false");

editButton.addEventListener("click", async () => {
    if (editButton.disabled) return;

    if (cartEditMode) {
        editButton.disabled = true;

        try {
            if (pendingSizeChanges.size > 0) {
                await ShoesXDB.saveCartSizes(
                    [...pendingSizeChanges.values()]
                );
            }

            pendingSizeChanges.clear();

        } catch (error) {
            alert(error.message);
            editButton.disabled = false;
            return;
        }
    }

    cartEditMode = !cartEditMode;

    document.querySelector(".cart-page")
        .classList.toggle("editing", cartEditMode);

    editButton.textContent = cartEditMode
        ? "Finalizar edición"
        : "Editar carrito";

    editButton.setAttribute(
        "aria-pressed", String(cartEditMode)
    );

    await loadCart();
});



/* NAVEGACION AL CHECKOUT */

document.querySelector(".cart-checkout").addEventListener("click", () => {
    if (cartEditMode) {
        alert("Finaliza la edicion del carrito antes de continuar.");
        return;
    }

    window.location.href = shoesXCurrentUserId() === "guest"
        ? "login.html?next=checkout"
        : "checkout.html";
});


/* AVISO DE COMPRA COMPLETADA */

window.addEventListener("pageshow", event => {

    const navigation = performance.getEntriesByType("navigation")[0];

    const returned = event.persisted ||
        navigation?.type === "back_forward";

    const completedOrder = sessionStorage.getItem(
        "shoesx-order-completed"
    );

    sessionStorage.removeItem("shoesx-order-completed");

    if (returned && completedOrder) {

        alert("Tu compra ya fue confirmada correctamente. De click a aceptar para volver al inicio.");

        window.location.replace("index.html");
        return;
    }

    if (event.persisted) {
        window.location.reload();
    }
});

/* REABASTECIMIENTO AUTOMATICO DEL CARRITO */

let cartInventoryPeriod = ShoesXDB.inventoryPeriod();
let cartInventoryRefreshing = false;

async function refreshCartInventoryPeriod() {

    const currentPeriod = ShoesXDB.inventoryPeriod();

    if (currentPeriod === cartInventoryPeriod ||
        cartEditMode ||
        editButton.disabled ||
        cartInventoryRefreshing) {
        return;
    }

    cartInventoryRefreshing = true;

    try {

        await loadCart();

        cartInventoryPeriod = currentPeriod;

    } catch (error) {
        console.error(error);

    } finally {
        cartInventoryRefreshing = false;
    }
}

setInterval(refreshCartInventoryPeriod, 1000);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        refreshCartInventoryPeriod();
    }
});



/* VACIAR CARRITO */

const clearCartButton = document.getElementById("cart-clear");
const clearCartDialog = document.getElementById("cart-clear-dialog");
const clearCartCancel = document.getElementById("cart-clear-cancel");
const clearCartConfirm = document.getElementById("cart-clear-confirm");
const clearCartDescription = document.getElementById("cart-clear-description");
const clearCartError = document.getElementById("cart-clear-error");

let clearingCart = false;
let openingClearCart = false;
let closingClearCart = false;
let clearCartUserId = null;

clearCartButton.addEventListener("click", async () => {

    if (openingClearCart || clearingCart ||
        editButton.disabled || cartUndoOperations > 0) return;

    openingClearCart = true;

    try {

        clearCartUserId = shoesXCurrentUserId();

        const items = await ShoesXDB.getCart(clearCartUserId);

        const units = items.reduce(
            (total, item) => total + Number(item.quantity),
            0
        );

        if (units === 0) {
            ++cartLoadVersion;
            renderCart([], []);
            return;
        }

        clearCartDescription.textContent =
            units === 1
                ? "Se eliminar\u00e1 1 producto de tu carrito. Esta acci\u00f3n no se puede deshacer."
                : `Se eliminar\u00e1n los ${units} productos de tu carrito. Esta acci\u00f3n no se puede deshacer.`;

        if (pendingSizeChanges.size > 0) {
            clearCartDescription.textContent +=
                " Tambi\u00e9n se descartar\u00e1n los cambios sin guardar.";
        }

        clearCartError.textContent = "";

        clearCartDialog.showModal();

        clearCartCancel.focus();

    } catch (error) {

        console.error(error);

    } finally {

        openingClearCart = false;

    }

});

async function closeClearCartDialog() {

    if (closingClearCart || !clearCartDialog.open) return;

    closingClearCart = true;

    clearCartDialog.classList.add("closing");

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await new Promise(resolve => setTimeout(resolve, 180));
    }

    clearCartDialog.close();

    clearCartDialog.classList.remove("closing");

    closingClearCart = false;
}

clearCartCancel.addEventListener("click", () => {

    if (!clearingCart) {
        closeClearCartDialog();
    }

});

clearCartDialog.addEventListener("cancel", event => {

    event.preventDefault();

    if (!clearingCart) {
        closeClearCartDialog();
    }

});

clearCartConfirm.addEventListener("click", async () => {

    if (clearingCart || closingClearCart) return;

    clearingCart = true;

    clearCartConfirm.disabled = true;
    clearCartCancel.disabled = true;

    clearCartConfirm.textContent = "Vaciando...";
    clearCartError.textContent = "";

    try {

        if (clearCartUserId !== shoesXCurrentUserId()) {
            throw new Error("La cuenta ha cambiado.");
        }

        await ShoesXDB.clearCart(clearCartUserId);

        dismissAllCartUndo();

        ++cartLoadVersion;

        pendingSizeChanges.clear();

        renderCart([], []);

        await closeClearCartDialog();

        const heading = document.querySelector(".cart-heading h1");

        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });

    } catch (error) {

        clearCartError.textContent =
            "No se pudo vaciar el carrito. Intenta nuevamente.";

        console.error(error);

    } finally {

        clearingCart = false;

        clearCartConfirm.disabled = false;
        clearCartCancel.disabled = false;

        clearCartConfirm.textContent = "Vaciar carrito";

    }

});


/* NOTIFICACIONES GLOBALES DEL CARRITO */

let cartUndoOperations = 0;

function showCartUndo(product, removed) {
    ShoesXNotifications.showUndo(product, removed);
}

function dismissAllCartUndo() {
    ShoesXNotifications.clearUndo();
}

ShoesXNotifications.setRestoreHooks({

    beforeRestore(removed) {

        if (clearingCart || openingClearCart ||
            clearCartDialog.open) return false;

        const key = `${removed.productId}:${removed.size}`;

        if (pendingSizeChanges.has(key)) {
            alert("Finaliza los cambios pendientes de esta talla.");
            return false;
        }

        cartUndoOperations++;
        return true;
    },

    async afterRestore() {
        await loadCart();
    },

    restoreFinished() {
        cartUndoOperations--;
    }
});
