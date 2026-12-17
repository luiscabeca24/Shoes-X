(() => {

    const phone = document.getElementById("checkout-phone");
    const button = document.getElementById("phone-country-button");
    const flag = document.getElementById("phone-country-flag");
    const code = document.getElementById("phone-country-code");
    const menu = document.getElementById("phone-country-menu");
    const search = document.getElementById("phone-country-search");
    const list = document.getElementById("phone-country-list");
    const message = document.getElementById("phone-validation-message");
    const selector = button.closest(".sx-phone-selector");

    const library = window.libphonenumber;

    if (!library) {
        phone.setCustomValidity("Validador telefonico no disponible.");
        message.textContent = "No se pudo cargar el selector de paises.";
        button.disabled = true;
        return;
    }

    const countryNames = new Intl.DisplayNames(
        ["es-MX"],
        { type: "region" }
    );

    const countries = library.getCountries()
        .sort()
        .map(iso => ({
            iso,
            name: countryNames.of(iso) || iso,
            dial: library.getCountryCallingCode(iso)
        }));

    let selected = countries.find(country => country.iso === "MX");
    let touched = false;

    function flagPath(iso) {
        return `assets/flags/${iso.toLowerCase()}.svg`;
    }

    function normalizeText(value) {
        return value.toLowerCase()
            .normalize("NFD")
            .replace(/\p{M}/gu, "");
    }

    function validatePhone() {

        const value = phone.value.trim();

        const valid =
            /^[0-9]+$/.test(value) &&
            selected.dial.length + value.length <= 15 &&
            (selected.iso !== "MX" || value.length === 10) &&
            library.isPossiblePhoneNumber(value, selected.iso) &&
            library.isPossiblePhoneNumber(
                "+" + selected.dial + value
            );

        const error = valid
            ? ""
            : `Introduce un numero valido para ${selected.name}.`;

        phone.setCustomValidity(error);
        message.textContent = touched ? error : "";

        return valid;
    }

    window.validateCheckoutPhone = validatePhone;

    function closeMenu() {
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
    }

    function selectCountry(country) {

        selected = country;

        flag.hidden = false;
        flag.src = flagPath(country.iso);
        code.textContent = `${country.iso} +${country.dial}`;

        button.title = country.name;

        phone.placeholder = country.iso === "MX"
            ? "Número de 10 dígitos"
            : "Número telefónico";

        closeMenu();
        validatePhone();

        phone.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        phone.focus();
    }

    function renderCountries(query = "") {

        list.replaceChildren();

        const filter = normalizeText(query.trim());

        const matches = countries.filter(country =>
            normalizeText(
                `${country.iso} ${country.name} +${country.dial}`
            ).includes(filter)
        );

        for (const country of matches) {

            const option = document.createElement("button");

            option.type = "button";
            option.className = "sx-phone-option";
            option.title = country.name;

            option.setAttribute(
                "aria-label",
                `${country.name}, +${country.dial}`
            );

            option.classList.toggle(
                "selected",
                country.iso === selected.iso
            );

            const image = document.createElement("img");

            image.src = flagPath(country.iso);
            image.alt = "";
            image.loading = "lazy";

            image.addEventListener("error", () => {
                image.hidden = true;
            });

            const iso = document.createElement("span");
            iso.textContent = country.iso;

            const dial = document.createElement("span");
            dial.className = "sx-phone-dial";
            dial.textContent = "+" + country.dial;

            option.append(image, iso, dial);

            option.addEventListener("click", () => {
                selectCountry(country);
            });

            list.append(option);
        }

        if (!matches.length) {

            const empty = document.createElement("p");

            empty.className = "sx-phone-empty";
            empty.textContent = "No se encontraron paises.";

            list.append(empty);
        }
    }

    button.addEventListener("click", () => {

        if (!menu.hidden) {
            closeMenu();
            return;
        }

        search.value = "";
        renderCountries();
        menu.hidden = false;

        button.setAttribute("aria-expanded", "true");

        search.focus();
    });

    search.addEventListener("input", () => {
        search.value = search.value
            .normalize("NFC")
            .replace(/[^\p{L}\p{M} ]/gu, "")
            .toLocaleUpperCase("es-MX");

        renderCountries(search.value);
    });

    search.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            list.querySelector("button")?.focus();
        }
    });

    phone.addEventListener("input", () => {

        const raw = phone.value.trim();
        let digits = raw.replace(/[^0-9]/g, "");

        if (raw.startsWith("+") &&
            digits.startsWith(selected.dial)) {

            digits = digits.slice(selected.dial.length);
        }

        phone.value = digits;
        touched = true;

        validatePhone();
    });

    phone.addEventListener("blur", () => {
        touched = true;
        validatePhone();
    });

    document.addEventListener("click", event => {
        if (!selector.contains(event.target)) {
            closeMenu();
        }
    });

    selector.addEventListener("focusout", event => {
        if (event.relatedTarget &&
            !selector.contains(event.relatedTarget)) {

            closeMenu();
        }
    });

    selector.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMenu();
            button.focus();
        }
    });

    flag.addEventListener("error", () => {
        flag.hidden = true;
    });

    button.title = selected.name;
    phone.placeholder = "Número de 10 dígitos";

    validatePhone();

})();