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

        setText("order-units",
            `${order.units} ${Number(order.units) === 1 ? "unidad" : "unidades"}`
        );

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
        document.getElementById("confirmation-download").hidden = false;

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

/* DESCARGAR COPIA DEL PEDIDO */

const downloadConfirmationButton =
    document.getElementById("confirmation-download");

downloadConfirmationButton.addEventListener("click", async () => {

    if (downloadConfirmationButton.disabled) return;

    const label =
        downloadConfirmationButton.querySelector("span");

    downloadConfirmationButton.disabled = true;
    label.textContent = "GENERANDO PDF...";

    try {

        const panel =
            document.querySelector(".confirmation-panel");

        const orderId =
            document.getElementById("order-id").textContent.trim();

        if (!orderId) {
            throw new Error("No hay un pedido disponible.");
        }

        await document.fonts.ready;

        await Promise.all(
            [...panel.querySelectorAll("#order-items img")].map(
                image => image.decode().catch(() => {})
            )
        );

        const cuts = [];

        const canvas = await html2canvas(panel, {

            scale: 2,
            backgroundColor: "#000000",
            useCORS: true,
            logging: false,

            onclone(clonedDocument) {

                const clonedPanel =
                    clonedDocument.querySelector(".confirmation-panel");

                clonedPanel.querySelectorAll(
                    "#confirmation-download, " +
                    ".confirmation-button, " +
                    "#confirmation-status, " +
                    "#reward-coupon"
                ).forEach(element => element.remove());

                clonedPanel.style.height = "auto";
                clonedPanel.style.minHeight = "0";
                clonedPanel.style.maxHeight = "none";

                const top =
                    clonedPanel.getBoundingClientRect().top;

                clonedPanel.querySelectorAll(
                    "#order-items .checkout-item, " +
                    ".confirmation-costs"
                ).forEach(element => {

                    cuts.push(
                        element.getBoundingClientRect().top - top
                    );

                });

            }

        });

        if (!canvas.width || !canvas.height) {
            throw new Error("No se pudo capturar el comprobante.");
        }

        const { jsPDF } = window.jspdf;

        const pageWidth = 210;
        const margin = 5;
        const imageWidth = pageWidth - margin * 2;

        const maxSlice = Math.floor(
            canvas.width * 287 / imageWidth
        );

        const boundaries = cuts
            .map(value => Math.floor(value * 2))
            .filter(value => value > 0 && value < canvas.height)
            .sort((a, b) => a - b);

        boundaries.push(canvas.height);

        let pdf = null;
        let start = 0;

        while (start < canvas.height) {

            let end = canvas.height;

            if (canvas.height - start > maxSlice) {

                const limit = start + maxSlice;

                const available = boundaries.filter(
                    value => value > start && value <= limit
                );

                end = available.length
                    ? available[available.length - 1]
                    : boundaries.find(value => value > limit);
            }

            const sliceHeight = end - start;

            const slice = document.createElement("canvas");

            slice.width = canvas.width;
            slice.height = sliceHeight;

            const context = slice.getContext("2d");

            context.drawImage(
                canvas,
                0, start,
                canvas.width, sliceHeight,
                0, 0,
                slice.width, slice.height
            );

            const imageHeight =
                sliceHeight * imageWidth / canvas.width;

            const pageHeight =
                imageHeight + margin * 2;

            const orientation =
                pageHeight >= pageWidth
                    ? "portrait"
                    : "landscape";

            if (!pdf) {

                pdf = new jsPDF({
                    orientation,
                    unit: "mm",
                    format: [pageWidth, pageHeight],
                    compress: true
                });

            } else {

                pdf.addPage(
                    [pageWidth, pageHeight],
                    orientation
                );

            }

            pdf.setFillColor(0, 0, 0);

            pdf.rect(
                0, 0, pageWidth, pageHeight, "F"
            );

            pdf.addImage(
                slice.toDataURL("image/png"),
                "PNG",
                margin,
                margin,
                imageWidth,
                imageHeight
            );

            slice.width = 0;
            slice.height = 0;

            start = end;
        }

        pdf.setProperties({
            title: `SHOES X - Pedido ${orderId}`,
            author: "SHOES X",
            subject: "Comprobante de compra simulada"
        });

        pdf.save(`SHOES-X-Comprobante-${orderId}.pdf`);

        canvas.width = 0;
        canvas.height = 0;

        label.textContent = "COPIA DESCARGADA";

        await new Promise(resolve =>
            setTimeout(resolve, 2000)
        );

    } catch (error) {

        console.error(error);

        label.textContent = "ERROR. INTENTAR DE NUEVO";

        await new Promise(resolve =>
            setTimeout(resolve, 2500)
        );

    } finally {

        label.textContent = "DESCARGAR UNA COPIA";
        downloadConfirmationButton.disabled = false;

    }

});
