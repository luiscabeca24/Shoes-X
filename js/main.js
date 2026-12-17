const INTERVALO_DESTACADOS = 3 * 60 * 60 * 1000;

function periodoDestacados() {
  return Math.floor(Date.now() / INTERVALO_DESTACADOS);
}

function seleccionarDestacados(productos) {
  let semilla = periodoDestacados() >>> 0;

  function aleatorio() {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return semilla / 4294967296;
  }

  const lista = [...productos];

  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }

  return lista.slice(0, 4).map(p => p.id);
}

let ultimoPeriodo = periodoDestacados();

const formatoMXN = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
function favoritos() {
  try {
    return JSON.parse(localStorage.getItem(shoesXFavoritesKey()) || "[]");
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
    for (const id of seleccionarDestacados(productos)) {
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
        localStorage.setItem(shoesXFavoritesKey(), JSON.stringify(lista));
        actualizar();
      });
      const info = document.createElement("div");
      info.className = "product-info";
      const nombre = document.createElement("h3");
      nombre.textContent = p.nombre;
      const precio = document.createElement("div");
      precio.className = "price";
      const descuento = Number(p.descuento) || 0;

      if (descuento > 0) {
        const precioFinal =
          Math.round(Number(p.precio) * (100 - descuento)) / 100;

        precio.className = "sx-offer-price";

        const original = document.createElement("p");
        original.className = "sx-original-price";
        original.textContent = formatoMXN.format(p.precio) + " MXN";

        const fila = document.createElement("div");
        fila.className = "sx-offer-row";

        const rebajado = document.createElement("span");
        rebajado.className = "sx-discounted-price";
        rebajado.textContent = formatoMXN.format(precioFinal);

        const etiqueta = document.createElement("span");
        etiqueta.className = "sx-discount-badge";
        etiqueta.textContent = `-${descuento}% OFF`;

        fila.append(rebajado, etiqueta);
        precio.append(original, fila);
      } else {
        precio.textContent = formatoMXN.format(p.precio);
      }
      const rating = document.createElement("p");
      rating.className = "rating";
      rating.textContent = `★ ${p.calificacion} / 5`;
      const detalle = document.createElement("a");
      detalle.className = "btn";
      detalle.href = enlace.href;
      detalle.textContent = "Detalles del producto";
      info.append(nombre, precio, rating, detalle);
      const destacado = document.createElement("span");
      destacado.className = "sx-featured-badge";
      destacado.textContent = "★ Destacado";

      tarjeta.append(enlace, favorito, info, destacado);
      contenedor.append(tarjeta);
    }
  } catch (error) {
    contenedor.textContent =
      "No se pudieron cargar los productos. Abre el sitio mediante Live Server.";
    console.error(error);
  }
}
cargarDestacados();


setInterval(() => {
  const periodoActual = periodoDestacados();

  if (periodoActual !== ultimoPeriodo) {
    ultimoPeriodo = periodoActual;
    cargarDestacados();
  }
}, 1000);
