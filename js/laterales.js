
document.addEventListener("DOMContentLoaded", () => {
    const izquierdo = document.createElement("aside");

    izquierdo.className =
        "banner-lateral banner-lateral-izquierdo";

    izquierdo.innerHTML = `
        <img
            src="assets/images/banner-lateral-golden-goose.png"
            alt="Golden Goose"
        >
    `;

    const derecho = document.createElement("aside");

    derecho.className =
        "banner-lateral banner-lateral-derecho";

    derecho.innerHTML = `
        <img
            src="assets/images/lateral-basquetbol.png"
            alt="Colección de básquetbol"
        >
    `;

    document.body.appendChild(izquierdo);
    document.body.appendChild(derecho);
});
