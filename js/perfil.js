/* SHOES X - PERFIL Y PEDIDOS */

const profileMoney = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function profileText(id, value) {
    document.getElementById(id).textContent = value;
}

function renderProfileUser(user) {
    profileText("profile-name", user.name);
    profileText("profile-email", user.email);

    profileText("profile-avatar",
        user.name.split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map(word => word[0])
            .join("")
            .toUpperCase()
    );

    profileSavedName = user.name;

    profileText("profile-view-name", user.name);
    profileText("profile-view-email", user.email);

    document.getElementById("profile-edit-name").value = user.name;
    document.getElementById("profile-edit-email").value = user.email;
}

async function loadProfileOrders(userId) {
    const db = await ShoesXDB.open();

    const orders = await new Promise((resolve, reject) => {
        const request = db.transaction("orders", "readonly")
            .objectStore("orders")
            .index("userId").getAll(userId);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

    const container = document.getElementById("profile-orders");
    container.replaceChildren();
    document.querySelector("#purchases-promo-banner")?.remove();

    const confirmed = orders.filter(order =>
        order.status === "confirmed"
    ).sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );

    if (!confirmed.length) {
        const empty = document.createElement("p");
        empty.className = "profile-empty";
        empty.textContent = "Todav\u00eda no tienes compras registradas.";

        const banner = document.createElement("a");
        banner.id = "purchases-promo-banner";
        banner.href = "producto.html?id=24";
        banner.className = "profile-promo-banner";
        banner.setAttribute("aria-label", "Descubre los ANTA KAI 1 Artist On Court");

        const image = document.createElement("img");
        image.src = "assets/images/banner-perfil-kyrie.png";
        image.alt = "ANTA KAI 1 Artist On Court - SHOES X";

        banner.append(image);
        container.append(empty);

        banner.hidden = location.hash !== "#mis-compras";

        document.getElementById("mis-compras").after(banner);

        return;
    }

    for (const order of confirmed) {
        const card = document.createElement("article");
        card.className = "profile-order";

        const date = document.createElement("small");
        date.textContent = new Date(order.createdAt)
            .toLocaleString("es-MX");

        const heading = document.createElement("h3");
        heading.textContent = order.id;

        const status = document.createElement("p");
        status.className = "profile-order-status";
        status.textContent = "\u25CF Compra confirmada";

        card.append(date, heading, status);

        for (const item of order.items) {
            const row = document.createElement("div");
            row.className = "profile-order-item";

            const image = document.createElement("img");
            image.src = item.image;
            image.alt = item.name;

            const info = document.createElement("div");

            const name = document.createElement("strong");
            name.textContent = item.name;

            const detail = document.createElement("p");
            detail.textContent =
                `Talla ${item.size} MX | Cantidad: ${item.quantity}`;

            info.append(name, detail);
            row.append(image, info);
            card.append(row);
        }

        const total = document.createElement("strong");
        total.className = "profile-order-total";
        total.textContent = profileMoney.format(order.total / 100);

        const link = document.createElement("a");
        link.href = "confirmacion.html?pedido=" +
            encodeURIComponent(order.id);

        link.className = "profile-order-link";
        link.textContent = "Ver detalles";

        card.append(total, link);
        container.append(card);
    }
}

async function initProfile() {
    try {
        const user = await ShoesXAuth.getCurrentUser();

        if (!user) {
            const closedSession = new URLSearchParams(
                location.search
            ).get("sesion") === "cerrada";

            if (closedSession) {
                document.getElementById("profile-page").hidden = true;
                document.getElementById("logout-page").hidden = false;
                document.title = "SHOES X | Sesión cerrada";
                return;
            }

            location.replace("login.html");
            return;
        }

        renderProfileUser(user);
        document.getElementById("profile-page").hidden = false;

        await loadProfileOrders(user.id);

    } catch (error) {
        console.error(error);
        location.replace("login.html");
    }
}

document.getElementById("logout-button")
    .addEventListener("click", () => {
        ShoesXAuth.logout();
        location.replace("perfil.html?sesion=cerrada");
    });

/* MODO DE EDICION DEL PERFIL */

const profileNameInput =
    document.getElementById("profile-edit-name");

const profileForm =
    document.getElementById("profile-form");

const profileView =
    document.getElementById("profile-view");

const profileEditButton =
    document.getElementById("profile-edit-button");

const profileSaveButton =
    document.getElementById("profile-save-button");

const profileCancelButton =
    document.getElementById("profile-cancel-button");

const profileStatus =
    document.getElementById("profile-status");

let profileSavedName = "";
let profileEditing = false;
let profileSaving = false;

function normalizedProfileName() {
    return profileNameInput.value
        .normalize("NFC")
        .trim()
        .replace(/ +/g, " ");
}

function canSaveProfile() {
    const name = normalizedProfileName();

    return profileEditing &&
        ShoesXAuth.validName(name) &&
        name !== profileSavedName &&
        profileForm.checkValidity();
}

function updateProfileButton() {
    profileSaveButton.disabled =
        profileSaving || !canSaveProfile();

    profileCancelButton.disabled = profileSaving;
    profileNameInput.readOnly = profileSaving;
}

function setProfileEditing(editing) {
    profileEditing = editing;

    profileView.hidden = editing;
    profileForm.hidden = !editing;
    profileEditButton.hidden = editing;

    profileNameInput.value = profileSavedName;

    updateProfileButton();

    if (editing) {
        profileNameInput.focus();
    }
}

profileEditButton.addEventListener("click", () => {
    profileStatus.textContent = "";
    setProfileEditing(true);
});

profileCancelButton.addEventListener("click", () => {
    if (profileSaving) return;

    profileStatus.textContent = "";
    setProfileEditing(false);
    profileEditButton.focus();
});

profileNameInput.addEventListener("input", () => {
    profileNameInput.value = profileNameInput.value
        .normalize("NFC")
        .replace(/[^\p{L}\p{M} ]/gu, "");

    updateProfileButton();
});

profileForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (profileSaving || !canSaveProfile()) return;

    const name = normalizedProfileName();

    profileSaving = true;
    profileStatus.textContent = "";
    profileSaveButton.textContent = "GUARDANDO...";
    updateProfileButton();

    try {
        const user = await ShoesXAuth.updateName(name);

        renderProfileUser(user);
        setProfileEditing(false);

        profileStatus.textContent =
            "Información actualizada correctamente.";

        profileStatus.style.color = "#48b568";

    } catch (error) {
        profileStatus.textContent = error.message;
        profileStatus.style.color = "#ff7474";

    } finally {
        profileSaving = false;

        profileSaveButton.textContent =
            "CONFIRMAR CAMBIOS";

        updateProfileButton();

        if (!profileEditing) {
            profileEditButton.focus();
        }
    }
});

window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
});

initProfile();
/* SECCION ACTIVA DEL PERFIL */

function updateProfileNavigation() {
    const current = location.hash === "#mis-compras"
        ? "#mis-compras"
        : "#personal-info";

    const purchasesActive = current === "#mis-compras";

    document.getElementById("personal-promo-banner").hidden =
        purchasesActive;

    document.getElementById("personal-info").hidden =
        purchasesActive;

    document.getElementById("mis-compras").hidden =
        !purchasesActive;

    const promo = document.querySelector(
        "#purchases-promo-banner"
    );

    if (promo) {
        promo.hidden = !purchasesActive;
    }

    document.querySelectorAll(".profile-nav a").forEach(link => {
        const active = link.getAttribute("href") === current;

        link.classList.toggle("active", active);

        if (active) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }
    });
}

window.addEventListener("hashchange", updateProfileNavigation);
window.addEventListener("popstate", updateProfileNavigation);

updateProfileNavigation();


/* EVITAR NAVEGACION EN LA SECCION ACTIVA */

document.querySelector(".profile-nav")
    .addEventListener("click", event => {
        const link = event.target.closest("a");

        if (!link) return;

        const target = link.getAttribute("href");

        if (target !== "#personal-info" &&
            target !== "#mis-compras") {
            return;
        }

        event.preventDefault();

        if (link.classList.contains("active")) return;

        history.pushState(null, "", target);
        updateProfileNavigation();

        window.scrollTo({
            top: 0,
            behavior: "instant"
        });
    });

