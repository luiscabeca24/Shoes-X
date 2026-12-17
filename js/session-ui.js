/* SHOES X - FUNCIONES DE SESION */

function shoesXHasSession() {
    return Boolean(sessionStorage.getItem("shoesx-user-id"));
}

function shoesXFavoritesKey() {
    return "shoesx-favoritos:" +
        (sessionStorage.getItem("shoesx-user-id") || "guest-disabled");
}

function showFavoritesLoginToast() {
    ShoesXNotifications.showLogin();
}

document.addEventListener("click", event => {
    if (shoesXHasSession()) return;

    const target = event.target.closest(
        '.favorite, .sx-heart, #favorite-button, #fav, ' +
        'a[href="catalogo.html?favoritos=1"]'
    );

    if (!target) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    showFavoritesLoginToast();

}, true);

if (!shoesXHasSession()) {
    const url = new URL(location.href);

    if (url.searchParams.get("favoritos") === "1") {
        url.searchParams.delete("favoritos");
        history.replaceState(null, "", url);
        showFavoritesLoginToast();
    }
}

const initialSession = sessionStorage.getItem("shoesx-user-id");

window.addEventListener("pageshow", event => {
    if (event.persisted &&
        initialSession !== sessionStorage.getItem("shoesx-user-id")) {
        location.reload();
    }
});

/* CONTADOR DEL CARRITO */

document.addEventListener("DOMContentLoaded", () => {

    const link = document.querySelector(
        '.header .actions a[href^="carrito.html"]'
    );

    if (!link || typeof ShoesXDB === "undefined") return;

    const badge = document.createElement("span");

    badge.className = "header-cart-count";
    badge.hidden = true;
    badge.setAttribute("aria-hidden", "true");

    link.appendChild(badge);

    let updateVersion = 0;

    async function refreshCartCount() {

        const version = ++updateVersion;
        const userId = sessionStorage.getItem("shoesx-user-id");

        try {
            const items = await ShoesXDB.getCart();

            if (version !== updateVersion) return;

            if (userId !== sessionStorage.getItem("shoesx-user-id")) {
                return refreshCartCount();
            }

            const count = items.reduce((total, item) => {
                const quantity = Number(item.quantity);

                return total + (
                    Number.isInteger(quantity) && quantity > 0
                        ? quantity
                        : 0
                );
            }, 0);

            badge.textContent = count;
            badge.hidden = count === 0;

            link.setAttribute(
                "aria-label",
                `Carrito, ${count} ${count === 1 ? "producto" : "productos"}`
            );

        } catch (error) {
            if (version !== updateVersion) return;

            badge.hidden = true;
            link.setAttribute("aria-label", "Carrito");

            console.error("Error al actualizar el carrito:", error);
        }
    }

    window.addEventListener(
        "shoesx-cart-changed",
        refreshCartCount
    );

    window.addEventListener("pageshow", refreshCartCount);
    window.addEventListener("focus", refreshCartCount);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            refreshCartCount();
        }
    });

    refreshCartCount();
});
