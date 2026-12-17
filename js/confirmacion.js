/* SHOES X - CONFIRMACION DE COMPRA */

const money = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function setText(id, value) {
    document.getElementById(id).textContent = value;
}

async function loadConfirmation() {
    const status = document.getElementById("confirmation-status");

    try {
        const id = new URLSearchParams(location.search).get("pedido");

        if (!id) {
            throw new Error("No hay un pedido para mostrar.");
        }

        const db = await ShoesXDB.open();

        const order = await new Promise((resolve, reject) => {
            const request = db.transaction("orders", "readonly")
                .objectStore("orders").get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });

        if (!order || order.userId !== shoesXCurrentUserId() ||
            order.status !== "confirmed" || order.simulated !== true) {
            throw new Error("No se encontro el pedido solicitado.");
        }

        setText("order-id", order.id);

        setText("order-date",
            new Date(order.createdAt).toLocaleString("es-MX")
        );

        setText("order-payment", order.paymentMethod === "card"
            ? "Tarjeta de credito / debito"
            : "Transferencia bancaria"
        );

        setText("order-units", `${order.units} unidades`);

        setText("order-subtotal", money.format(order.subtotal / 100));

        setText("order-shipping", money.format(order.shipping / 100));

        setText("order-savings", money.format((order.savings || 0) / 100));

        const couponDiscount = Number(order.couponDiscount || 0);

        setText(
            "order-coupon-discount",
            "-" + money.format(couponDiscount / 100)
        );

        document.getElementById("order-coupon-row").hidden =
            couponDiscount <= 0;

        setText("order-total", money.format(order.total / 100));

        const container = document.getElementById("order-items");

        for (const item of order.items) {
            const row = document.createElement("div");
            row.className = "checkout-item";

            const img = document.createElement("img");
            img.src = item.image;
            img.alt = item.name;

            const info = document.createElement("div");
            info.className = "checkout-item-info";

            const name = document.createElement("p");
            name.className = "checkout-item-name";
            name.textContent = item.name;

            const meta = document.createElement("p");
            meta.className = "checkout-item-meta";
            meta.textContent =
                `Talla ${item.size} MX | Cantidad: ${item.quantity}`;

            const price = document.createElement("strong");
            price.textContent = money.format(item.lineTotal / 100);

            info.append(name, meta, price);
            row.append(img, info);
            container.append(row);
        }

        if (allowRewardForVisit(order.id)) {
            renderRewardCoupon(order.rewardCoupon);
        }

        status.hidden = true;
        document.getElementById("confirmation-content").hidden = false;

    } catch (error) {
        status.textContent = error.message;
        console.error(error);
    }
}

/* VISUALIZACION TEMPORAL DE LA RECOMPENSA */

let rewardVisitEnded = false;

function allowRewardForVisit(orderId) {
    const navigation =
        performance.getEntriesByType("navigation")[0]?.type;

    const pending =
        sessionStorage.getItem("shoesx-reward-pending");

    sessionStorage.removeItem("shoesx-reward-pending");

    const originalVisit =
        navigation !== "back_forward" &&
        pending === orderId;

    const validReload =
        navigation === "reload" &&
        history.state?.shoesxRewardOrder === orderId;

    const allowed =
        !rewardVisitEnded &&
        (originalVisit || validReload);

    history.replaceState({
        ...history.state,
        shoesxRewardOrder: allowed ? orderId : null
    }, "");

    return allowed;
}

window.addEventListener("pagehide", () => {
    rewardVisitEnded = true;

    document.getElementById("reward-coupon").hidden = true;
    setText("reward-code", "");
});

window.addEventListener("pageshow", event => {
    if (!event.persisted) return;

    rewardVisitEnded = true;

    history.replaceState({
        ...history.state,
        shoesxRewardOrder: null
    }, "");

    document.getElementById("reward-coupon").hidden = true;
    setText("reward-code", "");
});

loadConfirmation();

/* RECOMPENSA POR COMPRA */

function renderRewardCoupon(coupon) {
    if (!coupon ||
        ![10,20,30,40,50,60,70,80,90].includes(
            Number(coupon.descuento)
        ) ||
        !/^\d{4}-\d{4}-\d{4}-\d{4}$/.test(coupon.codigo)
    ) {
        return;
    }

    const panel = document.getElementById("reward-coupon");
    const button = document.getElementById("reward-copy");
    const message = document.getElementById("reward-copy-status");

    setText("reward-discount", `${coupon.descuento}% OFF`);
    setText("reward-code", coupon.codigo);

    panel.hidden = false;

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(coupon.codigo);

            button.querySelector("span").textContent = "Copiado";
            message.textContent = "\u2713 Codigo copiado correctamente.";

            setTimeout(() => {
                button.querySelector("span").textContent = "Copiar";
                message.textContent = "";
            }, 2500);

        } catch (error) {
            message.textContent = "Selecciona y copia el codigo manualmente.";
        }
    });
}