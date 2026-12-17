/* SHOES X - NOTIFICACIONES GLOBALES */

window.ShoesXNotifications = (() => {

    const STORAGE_KEY = "shoesx-notifications";
    const DURATION = 7000;
    const active = new Map();

    let hooks = {};

    function userId() {
        return sessionStorage.getItem("shoesx-user-id") || "guest";
    }

    function read() {
        try {
            const items = JSON.parse(
                sessionStorage.getItem(STORAGE_KEY) || "[]"
            );

            return Array.isArray(items) ? items : [];
        } catch {
            return [];
        }
    }

    function write(items) {
        sessionStorage.setItem(
            STORAGE_KEY, JSON.stringify(items)
        );
    }

    function valid(item) {
        if (item.expiresAt <= Date.now()) return false;

        return item.type === "login"
            ? userId() === "guest"
            : item.type === "undo" && item.removed?.userId === userId();
    }

    function forget(id) {
        write(read().filter(item => item.id !== id));
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;

        return node;
    }

    function getStack() {
        let stack = document.getElementById("sx-notification-stack");

        if (!stack) {
            stack = element("div", "cart-undo-stack");
            stack.id = "sx-notification-stack";
            document.body.append(stack);
        }

        return stack;
    }

    function render(item) {
        if (!valid(item) || active.has(item.id)) return;

        const stack = getStack();

        const firstAppearance = item.presented !== true;

        const slot = element("div", "cart-undo-slot");

        if (!firstAppearance) {
            slot.classList.add("visible");
        }
        const wrapper = element("div", "cart-undo-wrapper");
        const toast = element("div", "cart-undo-toast");

        const close = element("button", "cart-undo-close", "×");

        close.type = "button";
        close.setAttribute("aria-label", "Cerrar aviso");

        if (item.type === "login") {

            const message = element(
                "p",
                "sx-login-notification-message",
                "Inicia sesión para agregar o consultar tus favoritos."
            );

            message.setAttribute("role", "status");

            const link = element(
                "a", "cart-undo-button", "INICIAR SESIÓN"
            );

            link.href = "login.html";

            toast.append(close, message, link);

        } else {

            const title = element(
                "div", "cart-undo-title", "Producto eliminado"
            );

            title.setAttribute("role", "status");

            const details = element("div", "cart-undo-details");
            const image = element("img");

            image.src = item.image;
            image.alt = item.name;

            const information = element(
                "div", "cart-undo-information"
            );

            const name = element(
                "strong", "cart-undo-name", item.name
            );

            const description = element(
                "span",
                "cart-undo-description",
                `Talla ${item.removed.size} MX | Cantidad: ${item.removed.quantity}`
            );

            const undo = element(
                "button", "cart-undo-button", "DESHACER"
            );

            undo.type = "button";

            information.append(name, description);
            details.append(image, information);

            toast.append(title, close, details, undo);

            undo.addEventListener("click", async () => {

                if (dismissed || undo.disabled) return;

                if (!valid(item)) {
                    dismiss();
                    return;
                }

                if (hooks.beforeRestore?.(item.removed) === false) {
                    return;
                }

                undo.disabled = true;
                close.disabled = true;
                undo.textContent = "RECUPERANDO...";

                clearTimeout(timer);
                bar.style.animationPlayState = "paused";

                forget(item.id);

                let restored = false;

                try {

                    const response = await fetch("data/productos.json");

                    if (!response.ok) {
                        throw new Error("No se pudo consultar el inventario.");
                    }

                    const products = await ShoesXDB.getProductsWithInventory(
                        await response.json()
                    );

                    const product = products.find(
                        p => Number(p.id) === Number(item.removed.productId)
                    );

                    const stock = Number(
                        product?.stockPorTalla?.[String(item.removed.size)]
                    ) || 0;

                    if (item.removed.userId !== userId()) {
                        throw new Error("La cuenta ha cambiado.");
                    }

                    await ShoesXDB.addToCart(
                        item.removed.productId,
                        item.removed.size,
                        item.removed.quantity,
                        stock,
                        item.removed.userId
                    );

                    restored = true;

                } catch (error) {

                    title.textContent = "No se pudo recuperar";
                    description.textContent = error.message;

                    undo.textContent = "NO DISPONIBLE";
                    close.disabled = false;

                    timer = setTimeout(dismiss, 3500);

                    console.error(error);

                } finally {

                    try {
                        if (restored) {
                            dismiss();
                            await hooks.afterRestore?.(item.removed);
                        }
                    } finally {
                        hooks.restoreFinished?.();
                    }
                }
            });
        }

        const progress = element("div", "cart-undo-progress");
        const bar = element("div", "cart-undo-bar");

        const remaining = Math.max(
            0, item.expiresAt - Date.now()
        );

        bar.style.setProperty(
            "--sx-progress-start", remaining / DURATION
        );

        bar.style.setProperty(
            "--sx-progress-duration", `${remaining}ms`
        );

        progress.append(bar);
        toast.append(progress);

        wrapper.append(toast);
        slot.append(wrapper);
        stack.append(slot);

        if (firstAppearance) {
            write(read().map(notification =>
                notification.id === item.id
                    ? { ...notification, presented: true }
                    : notification
            ));
        }

        let dismissed = false;
        let timer;

        function dismiss() {
            if (dismissed) return;

            dismissed = true;
            clearTimeout(timer);

            forget(item.id);
            active.delete(item.id);

            slot.classList.remove("visible");
            slot.classList.add("leaving");

            slot.querySelectorAll("button").forEach(
                button => button.disabled = true
            );

            setTimeout(() => slot.remove(), 250);
        }

        active.set(item.id, {
            dismiss,
            removeVisual() {
                clearTimeout(timer);
                slot.remove();
                active.delete(item.id);
            }
        });

        close.addEventListener("click", dismiss);

        if (firstAppearance) {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    slot.classList.add("visible");

                    setTimeout(() => {
                        stack.scrollTop = stack.scrollHeight;
                    }, 250);
                });
            });
        } else {
            stack.scrollTop = stack.scrollHeight;
        }

        timer = setTimeout(dismiss, remaining);
    }

    function sync() {
        const items = read().filter(valid);

        write(items);

        const ids = new Set(items.map(item => item.id));

        for (const [id, notification] of active) {
            if (!ids.has(id)) {
                notification.removeVisual();
            }
        }

        items.forEach(render);
    }

    function showLogin() {
        if (userId() !== "guest") return;

        const items = read().filter(valid);

        if (items.some(item => item.type === "login")) return;

        items.push({
            id: "favorites-login",
            type: "login",
            expiresAt: Date.now() + DURATION
        });

        write(items);
        sync();
    }

    function showUndo(product, removed) {
        const items = read().filter(valid);

        items.push({
            id: crypto.randomUUID(),
            type: "undo",
            expiresAt: Date.now() + DURATION,
            name: product.nombre,
            image: product.imagen,
            removed
        });

        write(items);
        sync();
    }

    function clearUndo() {
        write(read().filter(item => item.type !== "undo"));
        sync();
    }

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) sync();
    });

    document.addEventListener("DOMContentLoaded", sync);
    window.addEventListener("pageshow", sync);

    window.addEventListener("pagehide", () => {
        for (const notification of active.values()) {
            notification.removeVisual();
        }
    });

    return {
        showLogin,
        showUndo,
        clearUndo,
        setRestoreHooks(callbacks) {
            hooks = callbacks;
        }
    };

})();
