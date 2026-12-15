"use strict";
const $ = (id) => document.getElementById(id);
const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const params = new URLSearchParams(location.search);
const key = "shoesx-favoritos";
let products = [];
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

function updateBrands() {
  const category = $("category").value;
  const previousBrand = $("brand").value;

  const availableBrands = products
    .filter((p) => !category || p.categoria === category)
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
    element("p", "sx-price", money.format(p.precio)),
    element("p", "sx-rating", `★ ${p.calificacion} / 5`),
    detail,
  );
  item.append(photo, heart, info);
  return item;
}
function render() {
  const q = normalize($("search").value.trim());
  const min = $("min").value === "" ? 0 : Number($("min").value);
  const max = $("max").value === "" ? Infinity : Number($("max").value);
  const favs = favorites();
  let list = products.filter(
    (p) =>
      (!q || normalize(`${p.nombre} ${p.marca} ${p.categoria}`).includes(q)) &&
      (!$("category").value || p.categoria === $("category").value) &&
      (!$("brand").value || p.marca === $("brand").value) &&
      (!$("size").value ||
        p.tallas?.some((t) => Number(t) === Number($("size").value))) &&
      p.precio >= min &&
      p.precio <= max &&
      (!$("fav").checked || favs.includes(Number(p.id))),
  );
  const sort = $("sort").value;
  if (sort === "asc") list.sort((a, b) => a.precio - b.precio);
  if (sort === "desc") list.sort((a, b) => b.precio - a.precio);
  if (sort === "rating") list.sort((a, b) => b.calificacion - a.calificacion);
  if (sort === "name")
    list.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  $("heading").textContent = $("fav").checked
    ? "Tus favoritos"
    : "Explora la colección";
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
      products.map((p) => p.categoria),
    );
    options(
      "size",
      products.flatMap((p) => p.tallas || []),
    );
    const category = [...$("category").options].find(
      (o) => normalize(o.value) === normalize(params.get("categoria")),
    );
    if (category) $("category").value = category.value;
    updateBrands();
    $("fav").checked = params.get("favoritos") === "1";
    if (params.get("ofertas") === "1")
      $("notice").textContent =
        "Por ahora no hay descuentos configurados. Consulta la colección completa.";
    for (const id of ["search", "min", "max"])
      $(id).addEventListener("input", render);
      $("category").addEventListener("change", () => {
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
