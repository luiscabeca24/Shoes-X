document.addEventListener("DOMContentLoaded", () => {
    const izquierdo = document.createElement("aside");

    izquierdo.className =
        "banner-lateral banner-lateral-izquierdo";

    izquierdo.innerHTML = `
        <a href="catalogo.html?marca=Golden%20Goose">
            <img
                src="assets/images/banner-lateral-golden-goose.png"
                alt="Explorar colección Golden Goose"
            >
        </a>
    `;

    const derecho = document.createElement("aside");

    derecho.className =
        "banner-lateral banner-lateral-derecho";

    derecho.innerHTML = `
        <a href="producto.html?id=63">
            <img
                src="assets/images/lateral-basquetbol.png"
                alt="Nike Ja 3 Spooky Season"
            >
        </a>
    `;

    document.body.appendChild(izquierdo);
    document.body.appendChild(derecho);

    /* ESPACIO DISPONIBLE PARA LOS BANNERS */

    const main = document.querySelector("main.container");
    const hero = main?.querySelector(".hero");

    function fitLateralBanners() {
        if (!main) {
            izquierdo.hidden = true;
            derecho.hidden = true;
            return;
        }

        const viewport = document.documentElement.clientWidth;
        const content = main.getBoundingClientRect();
        const heroRect = hero?.getBoundingClientRect() || content;

        const leftEdge = Math.min(content.left, heroRect.left);
        const rightEdge = Math.max(content.right, heroRect.right);

        const available = Math.floor(
            Math.min(leftEdge, viewport - rightEdge) - 20 - 24
        );

        const visible = available >= 140;
        const width = Math.min(280, available);

        for (const banner of [izquierdo, derecho]) {
            banner.hidden = !visible;

            if (visible) {
                banner.style.width = `${width}px`;
            }
        }
    }

    fitLateralBanners();

    window.addEventListener("resize", fitLateralBanners);

    if (main && typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(fitLateralBanners);

        observer.observe(main);

        if (hero) observer.observe(hero);
    }
});