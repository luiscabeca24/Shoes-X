/* SHOES X - FUNCIONES DE SESION */

function shoesXHasSession() {
    return Boolean(sessionStorage.getItem("shoesx-user-id"));
}

function shoesXFavoritesKey() {
    return "shoesx-favoritos:" +
        (sessionStorage.getItem("shoesx-user-id") || "guest-disabled");
}

let sessionToastTimer;

function showFavoritesLoginToast() {
    document.getElementById("session-toast")?.remove();

    const toast = document.createElement("div");
    toast.id = "session-toast";
    toast.setAttribute("role", "status");
    toast.className = "session-toast";

    const message = document.createElement("p");
    message.textContent =
        "Inicia sesión para agregar o consultar tus favoritos.";

    const link = document.createElement("a");
    link.href = "login.html";
    link.textContent = "INICIAR SESIÓN";

    const close = document.createElement("button");
    close.type = "button";
    close.className = "session-toast-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Cerrar aviso");
    close.onclick = () => toast.remove();

    toast.append(close, message, link);
    document.body.append(toast);

    clearTimeout(sessionToastTimer);
    sessionToastTimer = setTimeout(() => toast.remove(), 6000);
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