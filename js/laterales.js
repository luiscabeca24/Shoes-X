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

    const main = document.querySelector("main.container");

    if (!main) return;

    document.body.classList.add("sx-home-page");

    const layout = document.createElement("div");

    layout.className = "sx-home-layout";

    main.before(layout);

    layout.append(izquierdo, main, derecho);
});