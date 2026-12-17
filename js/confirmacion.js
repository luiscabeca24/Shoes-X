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

        if (!order || order.userId !== "guest" ||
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

        status.hidden = true;
        document.getElementById("confirmation-content").hidden = false;

    } catch (error) {
        status.textContent = error.message;
        console.error(error);
    }
}

loadConfirmation();