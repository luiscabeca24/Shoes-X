/* SHOES X - AYUDA Y SOPORTE */

const supportForm = document.getElementById("support-form");
const supportName = document.getElementById("support-name");
const supportEmail = document.getElementById("support-email");
const supportReason = document.getElementById("support-reason");
const supportOrder = document.getElementById("support-order");
const supportProduct = document.getElementById("support-product");
const supportMessage = document.getElementById("support-message");
const supportSubmit = document.getElementById("support-submit");
const supportStatus = document.getElementById("support-status");

let supportBusy = false;

function updateSupportForm() {
    const reason = supportReason.value;

    const showOrder = [
        "pedidos",
        "envios",
        "devoluciones"
    ].includes(reason);

    const showProduct = reason === "productos";

    supportOrder.closest(".support-field").style.display =
        showOrder ? "" : "none";

    supportProduct.closest(".support-field").style.display =
        showProduct ? "" : "none";

    supportOrder.disabled = !showOrder;
    supportProduct.disabled = !showProduct;

    if (!showOrder) supportOrder.value = "";
    if (!showProduct) supportProduct.value = "";

    supportName.setCustomValidity(
        /^\p{L}[\p{L}\p{M} ]*$/u.test(supportName.value.trim())
            ? ""
            : "Introduce un nombre valido."
    );

    supportMessage.setCustomValidity(
        supportMessage.value.trim().length >= 10
            ? ""
            : "Escribe un mensaje de al menos 10 caracteres."
    );

    supportOrder.setCustomValidity(
        !supportOrder.value ||
        /^[A-Z0-9-]+$/i.test(supportOrder.value)
            ? ""
            : "Introduce un numero de pedido valido."
    );

    document.getElementById("support-counter").textContent =
        `${supportMessage.value.length} / 1000 caracteres`;

    supportSubmit.disabled =
        supportBusy || !supportForm.checkValidity();

    document.querySelectorAll("[data-reason]").forEach(button => {
        const active = button.dataset.reason === supportReason.value;

        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}

supportName.addEventListener("input", () => {
    supportName.value = supportName.value
        .normalize("NFC")
        .replace(/[^\p{L}\p{M} ]/gu, "");
});

supportName.addEventListener("blur", () => {
    supportName.value = supportName.value
        .trim()
        .replace(/ +/g, " ");

    updateSupportForm();
});

supportOrder.addEventListener("input", () => {
    supportOrder.value = supportOrder.value
        .replace(/[^a-zA-Z0-9-]/g, "")
        .toUpperCase();
});

supportForm.addEventListener("input", updateSupportForm);
supportForm.addEventListener("change", updateSupportForm);

document.querySelectorAll(".support-quick-links button")
    .forEach(button => {
        button.addEventListener("click", () => {
            supportReason.value = button.dataset.reason;
            updateSupportForm();
            supportMessage.focus();
        });
    });

async function loadSupportProducts() {
    try {
        const response = await fetch("data/productos.json");

        if (!response.ok) throw new Error("Catalogo no disponible.");

        const data = await response.json();
        const products = Array.isArray(data) ? data : data.value;

        if (!Array.isArray(products)) return;

        products.sort((a, b) =>
            a.nombre.localeCompare(b.nombre, "es")
        );

        for (const product of products) {
            const option = document.createElement("option");

            option.value = product.id;
            option.textContent = product.nombre;

            supportProduct.append(option);
        }

        const params = new URLSearchParams(location.search);
        const productId = params.get("producto");

        if (productId && products.some(p =>
            String(p.id) === productId
        )) {
            supportProduct.value = productId;
            supportReason.value = "productos";
        }

        updateSupportForm();

    } catch (error) {
        console.error(error);
    }
}

async function saveSupportTicket(ticket) {
    const db = await ShoesXDB.open();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            "supportMessages",
            "readwrite"
        );

        transaction.objectStore("supportMessages").add(ticket);

        transaction.oncomplete = () => resolve(ticket);

        transaction.onabort = () => reject(
            transaction.error || new Error("No se pudo guardar la solicitud.")
        );
    });
}

supportForm.addEventListener("submit", async event => {
    event.preventDefault();

    updateSupportForm();

    if (supportBusy || !supportForm.reportValidity()) return;

    supportBusy = true;
    supportStatus.hidden = true;
    supportSubmit.textContent = "ENVIANDO...";
    updateSupportForm();

    try {
        const ticket = {
            id: "SX-AY-" + crypto.randomUUID(),
            nombre: supportName.value.trim(),
            correo: supportEmail.value.trim(),
            motivo: supportReason.value,
            pedido: supportOrder.value.trim() || null,
            productId: supportProduct.value
                ? Number(supportProduct.value)
                : null,
            mensaje: supportMessage.value.trim(),
            createdAt: new Date().toISOString(),
            status: "pending",
            simulated: true
        };

        await saveSupportTicket(ticket);

        supportForm.reset();

        supportStatus.className = "success";
        supportStatus.textContent =
            `\u2713 Solicitud registrada correctamente. Folio: ${ticket.id}`;

        supportStatus.hidden = false;

    } catch (error) {
        supportStatus.className = "error";
        supportStatus.textContent =
            "No se pudo registrar tu solicitud. Intenta nuevamente.";

        supportStatus.hidden = false;
        console.error(error);

    } finally {
        supportBusy = false;
        supportSubmit.textContent = "ENVIAR MENSAJE";
        updateSupportForm();
    }
});

updateSupportForm();
loadSupportProducts();

/* AUTOCOMPLETAR CORREO DEL USUARIO */

async function autofillSupportEmail() {
    try {
        const user = await ShoesXAuth.getCurrentUser();

        const emailInput = document.querySelector(
            'form input[type="email"]'
        );

        if (!user || !emailInput) return;

        emailInput.defaultValue = user.email;
        emailInput.value = user.email;

        emailInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        emailInput.dispatchEvent(
            new Event("change", { bubbles: true })
        );

    } catch (error) {
        console.error(error);
    }
}

autofillSupportEmail();

window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
});
