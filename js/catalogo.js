"use strict";
const $ = (id) => document.getElementById(id);
const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const params = new URLSearchParams(location.search);
const key = shoesXFavoritesKey();
let products = [];
let offersOnly = params.get("ofertas") === "1";
function favorites() {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list) ? list.map(Number) : [];
  } catch {
    return [];
  }
}
function normalize(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
function element(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function options(id, values) {
  for (const value of [...new Set(values)].sort((a, b) =>
    typeof a === "number" ? a - b : String(a).localeCompare(String(b), "es"),
  )) {
    const option = element("option", "", String(value));
    option.value = value;
    $(id).append(option);
  }
}

function matchesCategory(p, category) {
  if (!category) return true;

  if (category === "Ofertas") {
    return Number(p.descuento) > 0;
  }

  return p.categoria === category;
}

function updateBrands() {
  const category = $("category").value;
  const previousBrand = $("brand").value;

  const availableBrands = products
    .filter((p) => matchesCategory(p, category))
    .map((p) => p.marca);

  $("brand").replaceChildren();

  const all = element("option", "", "Todas");
  all.value = "";
  $("brand").append(all);

  options("brand", availableBrands);

  $("brand").value = availableBrands.includes(previousBrand)
    ? previousBrand
    : "";
}

function finalPrice(p) {
  const discount = Number(p.descuento) || 0;
  return Math.round(Number(p.precio) * (100 - discount)) / 100;
}

function renderPrice(p) {
  const discount = Number(p.descuento) || 0;

  if (discount <= 0) {
    return element("p", "sx-price", money.format(p.precio));
  }

  const container = element("div", "sx-offer-price");

  const original = element(
    "p",
    "sx-original-price",
    money.format(p.precio) + " MXN"
  );

  const row = element("div", "sx-offer-row");

  const price = element(
    "span",
    "sx-discounted-price",
    money.format(finalPrice(p))
  );

  const badge = element(
    "span",
    "sx-discount-badge",
    `-${discount}% OFF`
  );

  row.append(price, badge);
  container.append(original, row);

  return container;
}

function card(p) {
  const item = element("article", "sx-card");
  const href = `producto.html?id=${encodeURIComponent(p.id)}`;
  const photo = element("a", "sx-photo");
  photo.href = href;
  const img = element("img");
  img.src = p.imagen;
  img.alt = p.nombre;
  img.loading = "lazy";
  photo.append(img);
  const heart = element("button", "sx-heart");
  heart.type = "button";
  const active = favorites().includes(Number(p.id));
  heart.textContent = active ? "♥" : "♡";
  heart.setAttribute("aria-pressed", String(active));
  heart.setAttribute(
    "aria-label",
    `${active ? "Quitar de" : "Agregar a"} favoritos: ${p.nombre}`,
  );
  heart.addEventListener("click", () => {
    const list = favorites();
    const id = Number(p.id);
    try {
      localStorage.setItem(
        key,
        JSON.stringify(
          list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
        ),
      );
      render();
      const next = document.getElementById(`fav-${id}`);
      if (next) next.focus();
    } catch {
      $("notice").textContent = "No se pudieron guardar los favoritos.";
    }
  });
  heart.id = `fav-${p.id}`;
  const info = element("div", "sx-info");
  const detail = element("a", "sx-detail", "Detalles del producto");
  detail.href = href;
  info.append(
    element("p", "sx-brand", `${p.marca} · ${p.categoria}`),
    element("h3", "", p.nombre),
    renderPrice(p),
    element("p", "sx-rating", `★ ${p.calificacion} / 5`),
    detail,
  );
  item.append(photo, heart, info);

  const destacados = rotarCatalogo(products)
    .slice(0, 4)
    .map(producto => Number(producto.id));

  if (destacados.includes(Number(p.id))) {
    const badge = element(
      "span",
      "sx-featured-badge",
      "★ Destacado"
    );

    item.append(badge);
  }
  return item;
}
const INTERVALO_CATALOGO = 3 * 60 * 60 * 1000;

function periodoCatalogo() {
  return Math.floor(Date.now() / INTERVALO_CATALOGO);
}

function rotarCatalogo(productos) {
  let semilla = periodoCatalogo() >>> 0;

  function aleatorio() {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return semilla / 4294967296;
  }

  const lista = [...productos];

  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }

  return lista;
}

let ultimoPeriodoCatalogo = periodoCatalogo();

function render() {
  document.title = offersOnly && $("fav").checked
    ? "SHOES X | Favoritos en oferta"
    : offersOnly
      ? "SHOES X | Ofertas"
      : $("fav").checked
        ? "SHOES X | Favoritos"
        : "SHOES X | Catálogo";

  document.getElementById("nav-catalogo")
    .classList.toggle("active", !offersOnly && !$("fav").checked);

  document.getElementById("nav-ofertas")
    .classList.toggle("active", offersOnly);

  document.querySelector('header a[href="catalogo.html?favoritos=1"]')
    ?.classList.toggle("active", $("fav").checked);

  const q = normalize($("search").value.trim());
  const min = $("min").value === "" ? 0 : Number($("min").value);
  const max = $("max").value === "" ? Infinity : Number($("max").value);
  const favs = favorites();
  let list = rotarCatalogo(products).filter(
    (p) =>
      (!q || normalize(`${p.nombre} ${p.marca} ${p.categoria}`).includes(q)) &&
      matchesCategory(p, $("category").value) &&
      (!$("brand").value || p.marca === $("brand").value) &&
      (!$("size").value ||
        p.tallas?.some((t) => Number(t) === Number($("size").value))) &&
      finalPrice(p) >= min &&
      finalPrice(p) <= max &&
      (!offersOnly || Number(p.descuento) > 0) &&
      (!$("fav").checked || favs.includes(Number(p.id))),
  );
  const sort = $("sort").value;
  if (sort === "asc") list.sort((a, b) => finalPrice(a) - finalPrice(b));
  if (sort === "desc") list.sort((a, b) => finalPrice(b) - finalPrice(a));
  if (sort === "rating") list.sort((a, b) => b.calificacion - a.calificacion);
  if (sort === "name")
    list.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  $("heading").textContent = $("fav").checked
    ? "Tus favoritos"
    : offersOnly ? "Ofertas especiales" : "Explora la colección";
  $("count").textContent = `${list.length} de ${products.length} productos`;
  $("products").replaceChildren(
    ...(list.length
      ? list.map(card)
      : [
          element(
            "p",
            "sx-empty",
            min > max
              ? "El precio mínimo no puede superar el máximo."
              : "No encontramos productos con estos filtros.",
          ),
        ]),
  );
}
async function init() {
  try {
    const response = await fetch("data/productos.json");
    if (!response.ok) throw Error("HTTP " + response.status);
    const data = await response.json();
    products = Array.isArray(data) ? data : data.value;
    if (!Array.isArray(products)) throw Error("Formato de catálogo inválido");
    options(
      "category",
      [...products.map((p) => p.categoria), "Ofertas"],
    );
    options(
      "size",
      products.flatMap((p) => p.tallas || []),
    );
    const category = [...$("category").options].find(
      (o) => normalize(o.value) === normalize(params.get("categoria")),
    );
    if (category) $("category").value = category.value;

    if (offersOnly) $("category").value = "Ofertas";

    offersOnly = $("category").value === "Ofertas";
    updateBrands();
    const requestedBrand = params.get("marca");

    if (requestedBrand) {
        const brandOption = [...$("brand").options].find(
            (o) => normalize(o.value) === normalize(requestedBrand)
        );

        if (brandOption) $("brand").value = brandOption.value;
    }

    $("fav").checked = params.get("favoritos") === "1";
    if (params.get("ofertas") === "1")
      $("notice").textContent =
        "Descubre nuestros descuentos del 10% al 30%.";
    for (const id of ["search", "min", "max"])
      $(id).addEventListener("input", render);
      $("category").addEventListener("change", () => {
         offersOnly = $("category").value === "Ofertas";

         $("notice").textContent = offersOnly
           ? "Descubre nuestros descuentos del 10% al 30%."
           : "";

         const url = new URL(location.href);

         url.searchParams.delete("categoria");

         if (offersOnly) {
           url.searchParams.set("ofertas", "1");
         } else {
           url.searchParams.delete("ofertas");

           if ($("category").value) {
             url.searchParams.set("categoria", $("category").value);
           }
         }

         history.replaceState(null, "", url);
        updateBrands();
        render();
      });
      for (const id of ["brand", "size", "sort", "fav"])
        $(id).addEventListener("change", render);
        $("reset").addEventListener("click", () => {
          for (const id of ["search", "min", "max", "category", "brand", "size"])
          $(id).value = "";
          $("sort").value = "default";
          $("fav").checked = false;
          offersOnly = false;
          $("notice").textContent = "";
          history.replaceState(null, "", location.pathname);
          updateBrands();
          render();          
        });
    window.addEventListener("storage", (e) => {
      if (e.key === key) render();
    });
    render();
  } catch (error) {
    $("count").textContent =
      "No se pudo cargar el catálogo. Abre la página mediante Live Server.";
    console.error(error);
  }
}
init();


setInterval(() => {
  const periodoActual = periodoCatalogo();

  if (periodoActual !== ultimoPeriodoCatalogo) {
    ultimoPeriodoCatalogo = periodoActual;

    if (products.length > 0) {
      render();
    }
  }
}, 1000);


/* ACCESO DIRECTO AL BUSCADOR */

if (new URLSearchParams(location.search).get("buscar") === "1") {
    requestAnimationFrame(() => {
        const search = document.getElementById("search");

        if (search) {
            search.focus();
            search.select();
        }
    });
}
