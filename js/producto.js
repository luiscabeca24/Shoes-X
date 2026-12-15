
/* PRODUCTO DESTACADO DINAMICO */

function actualizarProductoDestacado(products) {
    const periodo = Math.floor(Date.now() / (3 * 60 * 60 * 1000));
    let semilla = periodo >>> 0;

    function aleatorio() {
        semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
        return semilla / 4294967296;
    }

    const lista = [...products];

    for (let i = lista.length - 1; i > 0; i--) {
        const j = Math.floor(aleatorio() * (i + 1));
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }

    const destacados = lista.slice(0, 4)
        .map(p => Number(p.id));

    $("product-featured").hidden =
        !destacados.includes(Number(product.id));
}

"use strict";

const $ = (id) => document.getElementById(id);

const FAVORITES_KEY = "shoesx-favoritos";
const EXCHANGE_RATE = 18;

const mxn = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
});

let product = null;
let selectedSize = null;
let quantity = 1;

/* ========================================
   LOGOTIPOS DE MARCAS
======================================== */

const brandLogos = {
    "Nike": "logo-nike.png",
    "Adidas": "logo-adidas.png",
    "Jordan": "logo-jordan.png",
    "ANTA": "logo-anta.png",
    "New Balance": "logo-new-balance.png",
    "ASICS": "logo-asics.png",
    "Puma": "logo-puma.png",
    "Vans": "logo-vans.png",
    "Converse": "logo-converse.png",
    "DC": "logo-dc.png",
    "Etnies": "logo-etnies.png",
    "Golden Goose": "logo-golden-goose.png"
};

/* ========================================
   ICONOS DE CATEGORÍAS
======================================== */

const categoryIcons = {
    "Básquetbol": "🏀",
    "Skateboarding": "🛹",
    "Lifestyle": "👟",
    "Ediciones especiales": "💎"
};

/* ========================================
   PALETA DE COLORES
======================================== */

const colorMap = {
    "negro": "#171717",
    "blanco": "#ffffff",
    "gris": "#909090",
    "gris oscuro": "#505050",
    "gris claro": "#cccccc",
    "plata": "#c0c0c0",
    "plateado": "#c0c0c0",
    "rojo": "#c91e28",
    "azul": "#2164c4",
    "azul claro": "#87ceeb",
    "azul hielo": "#53799f",
    "azul marino": "#142c54",
    "azul cielo": "#87ceeb",
    "verde": "#328447",
    "verde oscuro": "#214b37",
    "verde menta": "#a7c9b9",
    "verde neón": "#b9f400",
    "verde oliva": "#69764b",
    "amarillo": "#f4c430",
    "dorado": "#d4af37",
    "naranja": "#ed7826",
    "rosa": "#e88cab",
    "rosa claro": "#f5bdce",
    "morado": "#8259a8",
    "lila": "#b8a0cf",
    "café": "#79543b",
    "marrón": "#79543b",
    "beige": "#d1b99b",
    "crema": "#f1e9d7",
    "vino": "#74253e",
    "burdeos": "#74253e",
    "goma": "#ba925c",
    "turquesa": "#40bcb5",
    "multicolor": "linear-gradient(135deg, red, yellow, green, blue)",
    "rosa intenso": "#e43b82",
    "coral": "#f47777",
    "verde lima": "#a8cb38",
    "terracota": "#b84e44",
    "café oscuro": "#513327",
    "verde petróleo": "#24535a",
    "amarillo claro": "#eadb89"
};

function createSwatch(color) {
    const swatch = document.createElement("span");

    swatch.className = "color-swatch";

    swatch.style.background =
        colorMap[color.toLowerCase().trim()] || "#777777";

    swatch.title = color;
    swatch.setAttribute("aria-label", color);

    return swatch;
}

function renderColors() {
    const container = $("product-colors");
    const palette = $("spec-color-palette");

    container.replaceChildren();
    palette.replaceChildren();

    for (const color of product.colores || []) {
        const item = document.createElement("div");

        item.className = "color-item";

        const name = document.createElement("span");
        name.textContent = color;

        item.append(createSwatch(color), name);

        container.append(item);
        palette.append(createSwatch(color));
    }
}

/* ========================================
   CALIFICACIÓN CON ESTRELLAS
======================================== */

function renderStars(container, rating) {
    container.replaceChildren();
    container.classList.add("spec-stars");

    const background = document.createElement("div");
    background.textContent = "★★★★★";

    const filled = document.createElement("div");

    filled.className = "stars-filled";
    filled.textContent = "★★★★★";

    const percentage = Math.max(
        0,
        Math.min(100, (Number(rating) / 5) * 100)
    );

    filled.style.width = `${percentage}%`;

    container.append(background, filled);

    container.setAttribute(
        "aria-label",
        `${rating} de 5 estrellas`
    );
}

/* ========================================
   TALLAS
======================================== */

function renderSizes() {
    const container = $("product-sizes");

    container.replaceChildren();

    for (const size of product.tallas || []) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "size-option";
        button.textContent = size;

        button.setAttribute("aria-pressed", "false");

        button.addEventListener("click", () => {
            selectedSize = size;

            container.querySelectorAll(".size-option")
                .forEach((item) => {
                    item.classList.remove("selected");
                    item.setAttribute("aria-pressed", "false");
                });

            button.classList.add("selected");
            button.setAttribute("aria-pressed", "true");

            $("size-message").textContent = "";
        });

        container.append(button);
    }
}

/* ========================================
   DISPONIBILIDAD
======================================== */

function renderStock() {
    const stock = Number(product.stock);
    const mainStock = $("product-stock");
    const specStock = $("spec-stock");

    mainStock.classList.remove("stock-low", "stock-empty");
    specStock.classList.remove("stock-low", "stock-empty");

    if (stock <= 0) {
        mainStock.textContent = "● Producto agotado";
        specStock.textContent = "Agotado";

        mainStock.classList.add("stock-empty");
        specStock.classList.add("stock-empty");

        $("add-to-cart").disabled = true;
    } else if (stock <= 5) {
        mainStock.textContent = `● Solo quedan ${stock} unidades`;
        specStock.textContent = `${stock} unidades`;

        mainStock.classList.add("stock-low");
        specStock.classList.add("stock-low");
    } else {
        mainStock.textContent = `● ${stock} unidades disponibles`;
        specStock.textContent = `${stock} unidades`;

        specStock.classList.add("spec-green");
    }
}

/* ========================================
   SELECTOR DE CANTIDAD
======================================== */

function updateQuantity() {
    $("product-quantity").textContent = quantity;

    $("decrease-quantity").disabled = quantity <= 1;

    $("increase-quantity").disabled =
        quantity >= Number(product.stock);
}

function initQuantity() {
    $("decrease-quantity").addEventListener("click", () => {
        if (quantity > 1) {
            quantity--;
            updateQuantity();
        }
    });

    $("increase-quantity").addEventListener("click", () => {
        if (quantity < Number(product.stock)) {
            quantity++;
            updateQuantity();
        }
    });

    updateQuantity();
}

/* ========================================
   FAVORITOS
======================================== */

function getFavorites() {
    try {
        const list = JSON.parse(
            localStorage.getItem(FAVORITES_KEY) || "[]"
        );

        return Array.isArray(list) ? list.map(Number) : [];
    } catch {
        return [];
    }
}

function updateFavoriteButton() {
    const button = $("favorite-button");

    const active = getFavorites().includes(Number(product.id));

    button.textContent = active ? "♥" : "♡";

    button.setAttribute("aria-pressed", String(active));

    button.setAttribute(
        "aria-label",
        active ? "Quitar de favoritos" : "Agregar a favoritos"
    );
}

function initFavorites() {
    updateFavoriteButton();

    $("favorite-button").addEventListener("click", () => {
        const favorites = getFavorites();
        const id = Number(product.id);

        const updated = favorites.includes(id)
            ? favorites.filter((item) => item !== id)
            : [...favorites, id];

        try {
            localStorage.setItem(
                FAVORITES_KEY,
                JSON.stringify(updated)
            );

            updateFavoriteButton();
        } catch {
            alert("No se pudieron guardar los favoritos.");
        }
    });

    window.addEventListener("storage", (event) => {
        if (event.key === FAVORITES_KEY) {
            updateFavoriteButton();
        }
    });
}

/* ========================================
   COMPARTIR PRODUCTO
======================================== */

function initShare() {
    $("share-button").addEventListener("click", async () => {
        try {
            if (navigator.share) {
                await navigator.share({
                    title: product.nombre,
                    text: `Descubre ${product.nombre} en SHOES X`,
                    url: location.href
                });
            } else {
                await navigator.clipboard.writeText(location.href);
                alert("Enlace del producto copiado.");
            }
        } catch (error) {
            if (error.name !== "AbortError") {
                alert("No se pudo compartir el producto.");
            }
        }
    });
}

/* ========================================
   GUÍA DE TALLAS
======================================== */

function initSizeGuide() {
    $("size-guide-button").addEventListener("click", () => {
        $("size-guide").showModal();
    });
}

/* ========================================
   CARACTERÍSTICAS
======================================== */

function renderSpecifications() {
    $("spec-brand").textContent = product.marca;
    $("spec-category").textContent = product.categoria;
    $("spec-material").textContent = product.material;
    $("spec-colors").textContent = product.colores.join(", ");

    $("spec-usd").textContent =
        `US${usd.format(getFinalPrice() / EXCHANGE_RATE)}`;

    $("spec-rating").textContent =
        `${product.calificacion} / 5`;

    const sizes = (product.tallas || [])
        .map(Number)
        .sort((a, b) => a - b);

    $("spec-sizes").textContent = sizes.length
        ? `${sizes[0]} – ${sizes[sizes.length - 1]}`
        : "No disponibles";

    $("spec-category-icon").textContent =
        categoryIcons[product.categoria] || "👟";

    const logo = $("spec-brand-logo");
    const filename = brandLogos[product.marca];

    logo.hidden = true;

    if (filename) {
        logo.onload = () => {
            logo.hidden = false;
        };

        logo.onerror = () => {
            logo.hidden = true;
        };

        logo.alt = `Logotipo de ${product.marca}`;
        logo.src = `assets/icons/${filename}`;
    }

    renderStars(
        $("spec-stars"),
        product.calificacion
    );
}

/* ========================================
   AGREGAR AL CARRITO
======================================== */

function initCart() {

    const button = $("add-to-cart");
    const message = $("size-message");

    button.addEventListener("click", async () => {

        message.textContent = "";

        if (selectedSize === null) {
            message.textContent =
                "Selecciona una talla antes de continuar.";
            return;
        }

        if (quantity > Number(product.stock)) {
            message.textContent =
                "No hay suficientes unidades disponibles.";
            return;
        }

        const originalText = button.textContent;

        button.disabled = true;

        try {

            await ShoesXDB.addToCart(
                product.id,
                selectedSize,
                quantity,
                product.stock
            );

            button.textContent = "Producto agregado";

            setTimeout(() => {
                button.textContent = originalText;
                button.disabled = false;
            }, 1500);

        } catch (error) {

            message.textContent = error.message;
            button.textContent = originalText;
            button.disabled = false;

            console.error(error);
        }
    });
}

/* ========================================
   MOSTRAR PRODUCTO
======================================== */

function getDiscount() {
    const discount = Number(product.descuento) || 0;

    return [10, 15, 20, 25, 30].includes(discount)
        ? discount
        : 0;
}

function getFinalPrice() {
    return Math.round(
        Number(product.precio) * (100 - getDiscount())
    ) / 100;
}

function renderProductPricing() {
    const discount = getDiscount();
    const originalPrice = Number(product.precio);
    const finalPrice = getFinalPrice();

    const saving = Math.round(
        (originalPrice - finalPrice) * 100
    ) / 100;

    const hasOffer = discount > 0;

    $("product-price").textContent =
        `${mxn.format(finalPrice)} MXN`;

    $("product-pricing").classList.toggle(
        "has-offer",
        hasOffer
    );

    $("product-original-price").hidden = !hasOffer;
    $("product-discount").hidden = !hasOffer;
    $("product-saving").hidden = !hasOffer;

    if (hasOffer) {
        $("product-original-price").textContent =
            `${mxn.format(originalPrice)} MXN`;

        $("product-discount").textContent =
            `-${discount}% OFF`;

        $("product-saving-text").textContent =
            `Ahorras ${mxn.format(saving)} MXN`;
    }
}

function renderProduct() {
    document.title = `${product.nombre} | SHOES X`;

    $("breadcrumb-name").textContent = product.nombre;

    $("product-name").textContent = product.nombre;

    $("product-image").src = product.imagen;
    $("product-image").alt = product.nombre;

    $("product-brand-category").textContent =
        `${product.marca} · ${product.categoria}`;

    renderProductPricing();

    $("product-rating").textContent =
        `★ ${product.calificacion} / 5`;

    $("product-description").textContent =
        product.descripcion;

    $("product-contact").href =
        `contacto.html?producto=${encodeURIComponent(product.id)}` +
        `&nombre=${encodeURIComponent(product.nombre)}`;

    renderSizes();
    renderColors();
    renderStock();
    renderSpecifications();

    initQuantity();
    initFavorites();
    initShare();
    initSizeGuide();
    initCart();

    $("product-content").hidden = false;
}

/* ========================================
   CARGAR PRODUCTO DESDE JSON
======================================== */

async function init() {
    try {
        const params = new URLSearchParams(location.search);
        const id = Number(params.get("id"));

        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("No se ha seleccionado un producto.");
        }

        const response = await fetch("data/productos.json");

        if (!response.ok) {
            throw new Error("No se pudo cargar el catálogo.");
        }

        const data = await response.json();

        const products = Array.isArray(data)
            ? data
            : data.value;

        if (!Array.isArray(products)) {
            throw new Error("Formato de catálogo incorrecto.");
        }

        product = products.find(
            (item) => Number(item.id) === id
        );

        if (!product) {
            throw new Error("El producto solicitado no existe.");
        }

        renderProduct();

        actualizarProductoDestacado(products);

        let ultimoPeriodoProducto =
            Math.floor(Date.now() / (3 * 60 * 60 * 1000));

        setInterval(() => {
            const periodoActual =
                Math.floor(Date.now() / (3 * 60 * 60 * 1000));

            if (periodoActual !== ultimoPeriodoProducto) {
                ultimoPeriodoProducto = periodoActual;
                actualizarProductoDestacado(products);
            }
        }, 1000);

    } catch (error) {
        $("product-error").textContent = error.message;
        $("product-error").hidden = false;

        console.error(error);
    }
}

init();
