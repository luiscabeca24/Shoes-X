/* SHOES X - CHECKOUT */

const checkoutForm = document.getElementById("checkout-form");

function updatePaymentMethod() {
    const method = document.querySelector(
        'input[name="payment"]:checked'
    ).value;

    document.getElementById("card-fields").hidden =
        method !== "card";

    

    document.getElementById("transfer-fields").hidden =
        method !== "transfer";
}

document.querySelectorAll('input[name="payment"]')
    .forEach(input => {
        input.addEventListener("change", updatePaymentMethod);
    });

checkoutForm.addEventListener("submit", event => {
    event.preventDefault();
});

updatePaymentMethod();

/* RESUMEN DINAMICO DEL PEDIDO */

const checkoutMoney = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

let checkoutState = null;

function checkoutElement(tag, className, content) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;

    return element;
}

async function getCheckoutCoupon() {
    const code = sessionStorage.getItem("shoesx-coupon");

    if (!code) return null;

    const response = await fetch("data/cupones.json");

    if (!response.ok) {
        throw new Error("No se pudieron verificar los cupones.");
    }

    const coupons = await response.json();

    const coupon = coupons.find(item =>
        item.codigo === code &&
        item.activo === true
    );

    if (!coupon) {
        throw new Error("El cupon ya no esta disponible. Regresa al carrito.");
    }

    if (await shoesXCouponWasUsed(coupon.codigo)) {
        sessionStorage.removeItem("shoesx-coupon");

        throw new Error(
            "Este cup\u00f3n ya fue utilizado. Regresa al carrito."
        );
    }

    return coupon;
}

async function buildCheckoutState() {
    const response = await fetch("data/productos.json");

    if (!response.ok) {
        throw new Error("No se pudo cargar el catalogo.");
    }

    const products = await ShoesXDB.getProductsWithInventory(
            await response.json()
        );
    const cartItems = await ShoesXDB.getCart();

    let subtotal = 0;
    let savings = 0;
    let units = 0;

    const items = [];
    const issues = [];

    for (const item of cartItems) {
        const product = products.find(p =>
            Number(p.id) === Number(item.productId)
        );

        if (!product) {
            throw new Error("Un producto del carrito ya no existe.");
        }

        const discount = Number(product.descuento) || 0;

        const originalPrice = Math.round(Number(product.precio) * 100);

        const finalPrice = Math.round(
            Number(product.precio) * (100 - discount)
        );

        const stock = Number(
            product.stockPorTalla?.[String(Number(item.size))]
        ) || 0;

        if (!Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > stock) {
            issues.push(
                `${product.nombre}, talla ${item.size}: existencias insuficientes.`
            );
        }

        const lineTotal = finalPrice * item.quantity;

        subtotal += lineTotal;
        savings += (originalPrice - finalPrice) * item.quantity;
        units += item.quantity;

        items.push({
            product,
            size: item.size,
            quantity: item.quantity,
            lineTotal
        });
    }

    const shipping = units > 0 ? (300 + units * 50) * 100 : 0;

    const coupon = units > 0 ? await getCheckoutCoupon() : null;

    const couponDiscount = coupon
        ? Math.round(subtotal * Number(coupon.descuento) / 100)
        : 0;

    const total = subtotal + shipping - couponDiscount;

    return {
        items,
        units,
        subtotal,
        savings,
        shipping,
        coupon,
        couponDiscount,
        total,
        issues
    };
}

function createCheckoutItem(item) {
    const row = checkoutElement("div", "checkout-item");

    const img = document.createElement("img");

    img.src = item.product.imagen;
    img.alt = item.product.nombre;

    const info = checkoutElement("div", "checkout-item-info");

    const name = checkoutElement(
        "p", "checkout-item-name", item.product.nombre
    );

    const meta = checkoutElement(
        "p", "checkout-item-meta",
        `Talla ${item.size} MX | Cantidad: ${item.quantity}`
    );

    const price = checkoutElement(
        "strong", "checkout-item-price",
        checkoutMoney.format(item.lineTotal / 100)
    );

    info.append(name, meta, price);
    row.append(img, info);

    return row;
}

async function loadCheckout() {
    if (shoesXCurrentUserId() === "guest") {
        location.replace("login.html?next=checkout");
        return;
    }
    const container = document.getElementById("checkout-items");
    const message = document.getElementById("checkout-message");

    try {
        checkoutState = await buildCheckoutState();

        const state = checkoutState;

        container.replaceChildren();

        for (const item of state.items) {
            container.append(createCheckoutItem(item));
        }

        if (!state.items.length) {
            container.textContent = "Tu carrito esta vacio.";
        }

        document.getElementById("checkout-subtotal").textContent =
            checkoutMoney.format(state.subtotal / 100);

        document.getElementById("checkout-shipping").textContent =
            checkoutMoney.format(state.shipping / 100);

        document.getElementById("checkout-savings").textContent =
            checkoutMoney.format(state.savings / 100);

        document.getElementById("checkout-discount").textContent =
            "-" + checkoutMoney.format(state.couponDiscount / 100);

        const couponRow = document.getElementById("checkout-coupon-row");

        couponRow.hidden = !state.coupon;

        if (state.coupon) {
            couponRow.querySelector("span").textContent =
                `Descuento del cupón (${state.coupon.descuento}%)`;
        }

        document.getElementById("checkout-total").textContent =
            checkoutMoney.format(state.total / 100);

        message.textContent = state.issues.join(" ");

        updateCheckoutButton();

    } catch (error) {
        checkoutState = null;
        container.textContent = "No se pudo cargar el pedido.";
        message.textContent = error.message;
        console.error(error);
    }
}

loadCheckout();

/* FORMATO AUTOMATICO DE TARJETA */

const cardNumber = document.getElementById("card-number");

cardNumber.addEventListener("input", () => {
    const digits = cardNumber.value
        .replace(/\D/g, "")
        .slice(0, 16);

    cardNumber.value = digits.match(/.{1,4}/g)?.join("-") || "";
});





/* FORMATO AUTOMATICO DEL CVC */

const cardCvc = document.getElementById("card-cvc");

cardCvc.addEventListener("input", () => {
    cardCvc.value = cardCvc.value
        .replace(/\D/g, "")
        .slice(0, 3);
});


/* SELECTOR DINAMICO DE VENCIMIENTO */

const cardMonth = document.getElementById("card-month");
const cardYear = document.getElementById("card-year");

const today = new Date();
const currentYear = today.getFullYear();
const currentMonth = today.getMonth() + 1;

cardYear.add(new Option("Año", "", true, true));
cardYear.options[0].disabled = true;

for (let year = currentYear; year <= currentYear + 10; year++) {
    cardYear.add(new Option(String(year).slice(-2), year));
}

function updateCardMonths() {
    const previous = Number(cardMonth.value);
    const year = Number(cardYear.value);

    cardMonth.replaceChildren();

    cardMonth.add(new Option("Mes", ""));
    cardMonth.options[0].disabled = true;

    const first = 1;
    const last = 12;

    for (let month = first; month <= last; month++) {
        const value = String(month).padStart(2, "0");
        cardMonth.add(new Option(value, value));
    }

    cardMonth.value =
        previous >= first && previous <= last
        ? String(previous).padStart(2, "0")
        : "";
}

cardYear.addEventListener("change", updateCardMonths);

updateCardMonths();
validatePaymentFields();




/* VALIDACION DE VENCIMIENTO */

function validateCardExpiration() {
    const now = new Date();

    const month = Number(cardMonth.value);
    const year = Number(cardYear.value);

    const current = now.getFullYear() * 12 + now.getMonth();
    const selected = year * 12 + month - 1;

    let error = "";

    if (!year) {
        error = "Selecciona un año valido.";
    } else if (!month || month < 1 || month > 12) {
        error = "Selecciona un mes valido.";
    } else if (selected < current) {
        error = "La tarjeta ha vencido.";
    } else if (selected > current + 120) {
        error = "El vencimiento no puede superar los 10 anos.";
    }

    cardMonth.setCustomValidity(error);
}

cardMonth.addEventListener("change", validateCardExpiration);
cardYear.addEventListener("change", validateCardExpiration);

validateCardExpiration();


/* VALIDACION DE CARACTERES DEL CHECKOUT */

const checkoutTextRules = [
    {
        selector: '[name="nombre"]',
        invalid: /[^\p{L}\p{M} ]/gu,
        valid: /^\p{L}[\p{L}\p{M} ]*$/u,
        message: "Escribe un nombre utilizando solo letras y espacios."
    },
    {
        selector: '[name="ciudad"]',
        invalid: /[^\p{L}\p{M} ]/gu,
        valid: /^\p{L}[\p{L}\p{M} ]*$/u,
        message: "Escribe una ciudad utilizando solo letras y espacios."
    },
    {
        selector: '[name="estado"]',
        invalid: /[^\p{L}\p{M} ]/gu,
        valid: /^\p{L}[\p{L}\p{M} ]*$/u,
        message: "Escribe un estado utilizando solo letras y espacios."
    },
    {
        selector: '#card-fields input[type="text"]',
        invalid: /[^\p{L}\p{M} ]/gu,
        valid: /^\p{L}[\p{L}\p{M} ]*$/u,
        message: "Escribe el nombre del titular utilizando solo letras y espacios."
    },
    {
        selector: '[name="direccion"]',
        invalid: /[^\p{L}\p{M}0-9 .,#/()'-]/gu,
        valid: /^(?=.*[\p{L}0-9])[\p{L}\p{M}0-9 .,#/()'-]+$/u,
        message: "Escribe una direccion valida."
    },
    {
        selector: '[name="colonia"]',
        invalid: /[^\p{L}\p{M}0-9 .'-]/gu,
        valid: /^(?=.*[\p{L}0-9])[\p{L}\p{M}0-9 .'-]+$/u,
        message: "Escribe una colonia valida."
    },
    {
        selector: '[name="codigoPostal"]',
        invalid: /[^0-9]/g,
        valid: /^[0-9]{5}$/,
        message: "El codigo postal debe contener 5 digitos."
    }
];

function validateCheckoutTextFields() {

    if (typeof window.validateCheckoutPhone === "function") {
        window.validateCheckoutPhone();
    } else {
        document.querySelector('[name="telefono"]')
            .setCustomValidity("No se pudo validar el telefono.");
    }

    for (const rule of checkoutTextRules) {

        const field = document.querySelector(rule.selector);

        if (!field) continue;

        const value = field.value.trim();

        field.setCustomValidity(
            field.disabled || rule.valid.test(value)
                ? ""
                : rule.message
        );
    }
}

for (const rule of checkoutTextRules) {

    const field = document.querySelector(rule.selector);

    if (!field) continue;

    field.addEventListener("input", () => {

        field.value = field.value
            .normalize("NFC")
            .replace(rule.invalid, "");

        validateCheckoutTextFields();
    });

    field.addEventListener("blur", () => {

        field.value = field.value
            .trim()
            .replace(/ +/g, " ");

        validateCheckoutTextFields();
    });
}


/* VALIDACION DEL METODO DE PAGO */

function validatePaymentFields() {
    const isCard = document.querySelector(
        'input[name="payment"]:checked'
    ).value === "card";

    document.querySelectorAll(
        "#card-fields input, #card-fields select"
    ).forEach(field => {
        field.required = isCard;
        field.disabled = !isCard;
    });
}

document.querySelectorAll('input[name="payment"]').forEach(input => {
    input.addEventListener("change", validatePaymentFields);
});

validatePaymentFields();



/* PROCESAR PEDIDO SIMULADO */

let processingOrder = false;
let checkoutInventoryRefreshing = false;

function checkoutFingerprint(state) {
    return JSON.stringify({
        items: state.items.map(item =>
            `${item.product.id}:${item.size}:${item.quantity}:${item.lineTotal}`
        ).sort(),
        subtotal: state.subtotal,
        shipping: state.shipping,
        savings: state.savings,
        coupon: state.coupon?.codigo || null,
        couponDiscount: state.couponDiscount,
        total: state.total
    });
}

checkoutForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (processingOrder || checkoutInventoryRefreshing || !checkoutState) return;

    validatePaymentFields();
    validateCardExpiration();
    validateCheckoutTextFields();

    if (!checkoutForm.reportValidity()) return;

    const button = document.getElementById("checkout-confirm");
    const message = document.getElementById("checkout-message");

    const paymentMethod = document.querySelector(
        'input[name="payment"]:checked'
    ).value;

    if (!["card", "transfer"].includes(paymentMethod)) return;

    if (paymentMethod === "card" &&
        (!/^[0-9]{4}(?:-[0-9]{4}){3}$/.test(cardNumber.value) ||
         !/^[0-9]{3}$/.test(cardCvc.value))) {
        message.textContent = "Revisa el formato de los datos de prueba.";
        return;
    }

    processingOrder = true;
    button.disabled = true;
    button.textContent = "PROCESANDO...";
    message.textContent = "";

    let completed = false;

    try {
        const state = await buildCheckoutState();

        if (state.issues.length || !state.items.length ||
            checkoutFingerprint(state) !==
            checkoutFingerprint(checkoutState)) {

            await loadCheckout();

            message.textContent =
                "El pedido cambio. Revisa el resumen antes de continuar.";

            return;
        }

        let rewardCandidates = [];

        try {
            const couponResponse = await fetch("data/cupones.json");

            if (couponResponse.ok) {
                const coupons = await couponResponse.json();

                rewardCandidates = coupons.filter(coupon =>
                    coupon.activo === true &&
                    [10,20,30,40,50,60,70,80,90].includes(
                        Number(coupon.descuento)
                    ) &&
                    /^\d{4}-\d{4}-\d{4}-\d{4}$/.test(coupon.codigo)
                );
            }

        } catch (error) {
            console.error("No se pudo generar la recompensa.", error);
        }

        const order = await ShoesXDB.confirmOrder({
            rewardCandidates,
            couponCode: state.coupon?.codigo || null,
            paymentMethod,
            items: state.items.map(item => ({
                productId: Number(item.product.id),
                size: Number(item.size),
                quantity: item.quantity,
                name: item.product.nombre,
                image: item.product.imagen,
                lineTotal: item.lineTotal
            })),
            units: state.units,
            subtotal: state.subtotal,
            shipping: state.shipping,
            savings: state.savings,
            couponDiscount: state.couponDiscount,
            total: state.total
        });

        completed = true;

        try {
            sessionStorage.removeItem("shoesx-coupon");
        } catch (error) {
            console.error(error);
        }

        try {
            sessionStorage.setItem("shoesx-order-completed", order.id);
            sessionStorage.setItem("shoesx-reward-pending", order.id);
        } catch (error) {
            console.error(error);
        }

        window.location.replace("confirmacion.html?pedido=" + encodeURIComponent(order.id));

    } catch (error) {
        message.textContent = error.message;
        console.error(error);

    } finally {
        if (!completed) {
            processingOrder = false;
            button.textContent = "CONFIRMAR PAGO";

            updateCheckoutButton();
        }
    }
});


/* ACTIVACION DINAMICA DEL BOTON DE PAGO */

function updateCheckoutButton() {
    validatePaymentFields();
    validateCardExpiration();
    validateCheckoutTextFields();

    const fieldsValid = [...checkoutForm.elements]
        .filter(field => field.willValidate)
        .every(field =>
            field.validity.valid &&
            (!field.required || field.value.trim() !== "")
        );

    const isCard = document.querySelector(
        'input[name="payment"]:checked'
    ).value === "card";

    const paymentValid = !isCard ||
        (/^[0-9]{4}(?:-[0-9]{4}){3}$/.test(cardNumber.value) &&
         /^[0-9]{3}$/.test(cardCvc.value));

    document.getElementById("checkout-confirm").disabled =
        processingOrder ||
        checkoutInventoryRefreshing ||
        !checkoutState ||
        !checkoutState.items.length ||
        checkoutState.issues.length > 0 ||
        !fieldsValid ||
        !paymentValid;
}

["input", "change", "focusin", "focusout"].forEach(event => {
    checkoutForm.addEventListener(event, updateCheckoutButton);
});

window.addEventListener("pageshow", updateCheckoutButton);

updateCheckoutButton();


/* REABASTECIMIENTO AUTOMATICO DEL CHECKOUT */

let checkoutInventoryPeriod = ShoesXDB.inventoryPeriod();

async function refreshCheckoutInventoryPeriod() {

    const currentPeriod = ShoesXDB.inventoryPeriod();

    if (currentPeriod === checkoutInventoryPeriod ||
        processingOrder ||
        checkoutInventoryRefreshing) {
        return;
    }

    checkoutInventoryRefreshing = true;
    updateCheckoutButton();

    try {

        await loadCheckout();

        checkoutInventoryPeriod = currentPeriod;

    } catch (error) {
        console.error(error);

    } finally {

        checkoutInventoryRefreshing = false;
        updateCheckoutButton();
    }
}

setInterval(refreshCheckoutInventoryPeriod, 1000);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        refreshCheckoutInventoryPeriod();
    }
});


/* RECUPERACION GLOBAL DE PRODUCTOS */

ShoesXNotifications.setRestoreHooks({

    beforeRestore() {

        if (processingOrder ||
            checkoutInventoryRefreshing ||
            !checkoutState) return false;

        checkoutInventoryRefreshing = true;

        document.getElementById("checkout-confirm").disabled = true;

        return true;
    },

    async afterRestore() {
        await loadCheckout();
    },

    restoreFinished() {
        checkoutInventoryRefreshing = false;
        updateCheckoutButton();
    }
});
