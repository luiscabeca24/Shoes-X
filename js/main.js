const formatoMXN = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
function favoritos() {
  try {
    return JSON.parse(localStorage.getItem("shoesx-favoritos") || "[]");
  } catch {
    return [];
  }
}
async function cargarDestacados() {
  const contenedor = document.getElementById("destacados");
  if (!contenedor) return;
  try {
    const respuesta = await fetch("data/productos.json");
    if (!respuesta.ok) throw new Error("No se pudo cargar el catálogo");
    const productos = await respuesta.json();
    contenedor.replaceChildren();
    for (const id of [3, 2, 12, 4]) {
      const p = productos.find((item) => item.id === id);
      if (!p) continue;
      const tarjeta = document.createElement("article");
      tarjeta.className = "product-card";
      const enlace = document.createElement("a");
      enlace.href = `producto.html?id=${p.id}`;
      const img = document.createElement("img");
      img.src = p.imagen;
      img.alt = p.nombre;
      enlace.append(img);
      const favorito = document.createElement("button");
      favorito.className = "favorite";
      favorito.type = "button";
      function actualizar() {
        const activo = favoritos().includes(p.id);
        favorito.textContent = activo ? "♥" : "♡";
        favorito.setAttribute("aria-pressed", String(activo));
        favorito.setAttribute(
          "aria-label",
          `${activo ? "Quitar de" : "Agregar a"} favoritos: ${p.nombre}`,
        );
      }
      actualizar();
      favorito.addEventListener("click", () => {
        let lista = favoritos();
        lista = lista.includes(p.id)
          ? lista.filter((id) => id !== p.id)
          : [...lista, p.id];
        localStorage.setItem("shoesx-favoritos", JSON.stringify(lista));
        actualizar();
      });
      const info = document.createElement("div");
      info.className = "product-info";
      const nombre = document.createElement("h3");
      nombre.textContent = p.nombre;
      const precio = document.createElement("div");
      precio.className = "price";
      precio.textContent = formatoMXN.format(p.precio);
      const rating = document.createElement("p");
      rating.className = "rating";
      rating.textContent = `★ ${p.calificacion} / 5`;
      const detalle = document.createElement("a");
      detalle.className = "btn";
      detalle.href = enlace.href;
      detalle.textContent = "Detalles del producto";
      info.append(nombre, precio, rating, detalle);
      tarjeta.append(enlace, favorito, info);
      contenedor.append(tarjeta);
    }
  } catch (error) {
    contenedor.textContent =
      "No se pudieron cargar los productos. Abre el sitio mediante Live Server.";
    console.error(error);
  }
}
cargarDestacados();
