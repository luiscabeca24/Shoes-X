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

    const confirmed = orders.filter(order =>
        order.status === "confirmed"
    ).sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );

    if (!confirmed.length) {
        const empty = document.createElement("p");
        empty.className = "profile-empty";
        empty.textContent = "Todavía no tienes compras registradas.";

        const link = document.createElement("a");
        link.href = "catalogo.html";
        link.className = "profile-shop";
        link.textContent = "Explorar catálogo";

        container.append(empty, link);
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
        location.replace("login.html");
    });

const profileNameInput =
    document.getElementById("profile-edit-name");

profileNameInput.addEventListener("input", () => {
    profileNameInput.value = profileNameInput.value
        .normalize("NFC")
        .replace(/[^\p{L}\p{M} ]/gu, "");
});

document.getElementById("profile-form")
    .addEventListener("submit", async event => {
        event.preventDefault();

        const status = document.getElementById("profile-status");
        const button = event.currentTarget.querySelector("button");

        if (button.disabled) return;
        button.disabled = true;

        try {
            const user = await ShoesXAuth.updateName(
                profileNameInput.value
            );

            renderProfileUser(user);

            status.textContent = "Información actualizada correctamente.";
            status.style.color = "#48b568";

        } catch (error) {
            status.textContent = error.message;
            status.style.color = "#ff7474";

        } finally {
            button.disabled = false;
        }
    });

window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
});

initProfile();