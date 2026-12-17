/* SHOES X - AUTENTICACION LOCAL */

const ShoesXAuth = (() => {

    const ITERATIONS = 600000;
    const SESSION_KEY = "shoesx-user-id";

    function toHex(bytes) {
        return Array.from(bytes, byte =>
            byte.toString(16).padStart(2, "0")
        ).join("");
    }

    function fromHex(hex) {
        return Uint8Array.from(
            hex.match(/.{2}/g),
            value => parseInt(value, 16)
        );
    }

    async function hashPassword(password, salt) {
        const key = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
        );

        const result = await crypto.subtle.deriveBits({
            name: "PBKDF2",
            salt: fromHex(salt),
            iterations: ITERATIONS,
            hash: "SHA-256"
        }, key, 256);

        return toHex(new Uint8Array(result));
    }

    function normalizeEmail(email) {
        return email.trim().toLowerCase();
    }

    function validEmail(email) {
        if (!email || email.length > 150 || /\s/.test(email)) {
            return false;
        }

        const parts = email.split("@");

        if (parts.length !== 2) return false;

        const [local, domain] = parts;

        if (!local || local.length > 64 || !domain) {
            return false;
        }

        if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
            return false;
        }

        if (local.startsWith(".") ||
            local.endsWith(".") ||
            local.includes("..")) {
            return false;
        }

        const labels = domain.split(".");

        if (labels.length < 2) return false;

        if (!labels.every(label =>
            /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label)
        )) return false;

        return /^[a-zA-Z]{2,63}$/.test(labels.at(-1));
    }

    function normalizeName(name) {
        return name.normalize("NFC").trim().replace(/ +/g, " ");
    }

    function validName(name) {
        return /^\p{L}[\p{L}\p{M} ]*$/u.test(name);
    }

    async function findUser(email) {
        const db = await ShoesXDB.open();

        return new Promise((resolve, reject) => {
            const request = db.transaction("users", "readonly")
                .objectStore("users")
                .index("email")
                .get(normalizeEmail(email));

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async function getCurrentUser() {
        const id = sessionStorage.getItem(SESSION_KEY);

        if (!id) return null;

        const db = await ShoesXDB.open();

        const user = await new Promise((resolve, reject) => {
            const request = db.transaction("users", "readonly")
                .objectStore("users").get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });

        if (!user) {
            sessionStorage.removeItem(SESSION_KEY);
            return null;
        }

        return user;
    }

    async function writeUser(user, method = "add") {
        const db = await ShoesXDB.open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction("users", "readwrite");

            tx.objectStore("users")[method](user);

            tx.oncomplete = () => resolve(user);
            tx.onabort = () => reject(
                tx.error || new Error("No se pudo guardar la cuenta.")
            );
        });
    }

    async function register(name, email, password) {
        if (!validEmail(normalizeEmail(email))) {
            throw new Error("Introduce un correo electrónico válido.");
        }
        name = normalizeName(name);
        email = normalizeEmail(email);

        if (!validName(name)) {
            throw new Error("Introduce un nombre valido.");
        }

        if (password.length < 6 || password.length > 128) {
            throw new Error("La contraseña debe tener entre 6 y 128 caracteres.");
        }

        if (await findUser(email)) {
            throw new Error("Este correo ya esta registrado.");
        }

        const salt = toHex(
            crypto.getRandomValues(new Uint8Array(16))
        );

        const passwordHash = await hashPassword(password, salt);

        try {
            return await writeUser({
                id: crypto.randomUUID(),
                name,
                email,
                salt,
                passwordHash,
                role: "cliente",
                iterations: ITERATIONS,
                createdAt: new Date().toISOString()
            });

        } catch (error) {
            if (error.name === "ConstraintError") {
                throw new Error("Este correo ya esta registrado.");
            }

            throw error;
        }
    }

    async function login(email, password) {
        if (!validEmail(normalizeEmail(email))) {
            throw new Error("Introduce un correo electrónico válido.");
        }
        const user = await findUser(email);

        if (!user) {
            throw new Error("Usuario o contraseña no válidos.");
        }

        const hash = await hashPassword(password, user.salt);

        if (hash !== user.passwordHash) {
            throw new Error("Usuario o contraseña no válidos.");
        }

        const previousUser = sessionStorage.getItem(SESSION_KEY);

        const transfer = previousUser
            ? { moved: 0, adjusted: [] }
            : await ShoesXDB.mergeGuestCart(user.id);

        if (!transfer.moved || previousUser) {
            sessionStorage.removeItem("shoesx-coupon");
        }

        sessionStorage.removeItem("shoesx-order-completed");
        sessionStorage.setItem(SESSION_KEY, user.id);

        if (transfer.adjusted.length) {
            alert(
                "Ajustamos tu carrito según el inventario disponible:\n" +
                transfer.adjusted.join("\n")
            );
        }

        return user;
    }

    function logout() {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem("shoesx-coupon");
        sessionStorage.removeItem("shoesx-order-completed");
    }

    async function updateName(name) {
        const user = await getCurrentUser();

        if (!user) throw new Error("Inicia sesion nuevamente.");

        name = normalizeName(name);

        if (!validName(name)) {
            throw new Error("Introduce un nombre valido.");
        }

        return writeUser({ ...user, name }, "put");
    }

    return {
        register,
        login,
        logout,
        getCurrentUser,
        validEmail,
        validName: name => validName(normalizeName(name)),
        updateName
    };
})();

function initAuthForm() {
    const registerForm = document.getElementById("register-form");
    const loginForm = document.getElementById("login-form");
    const form = registerForm || loginForm;

    if (!form) return;

    const continueCheckout =
        new URLSearchParams(location.search).get("next") === "checkout";

    if (continueCheckout) {
        const switchLink = form.querySelector(".account-switch a");

        if (switchLink) {
            switchLink.href = registerForm
                ? "login.html?next=checkout"
                : "registro.html?next=checkout";
        }
    }

    const status = document.getElementById("auth-status");
    const button = form.querySelector('button[type="submit"]');

    function showStatus(text, success = false) {
        status.textContent = text;
        status.className = "account-status " +
            (success ? "success" : "error");

        if (loginForm &&
            text === "Usuario o contraseña no válidos.") {

            status.append(
                document.createElement("br"),
                "Quizá aún no tienes una cuenta de SHOES X."
            );
        }

        status.hidden = false;
    }


    const nameInput = form.elements.namedItem("name");
    const emailInput = form.elements.namedItem("email");
    const passwordInput = form.elements.namedItem("password");
    const confirmInput = form.elements.namedItem("confirm");

    let processing = false;

    function updateAuthButton() {
        const emailValid = ShoesXAuth.validEmail(emailInput.value);

        const passwordValid =
            passwordInput.value.length >= 6 &&
            passwordInput.value.length <= 128;

        const nameValid = !registerForm ||
            ShoesXAuth.validName(nameInput.value);

        const confirmValid = !registerForm ||
            passwordInput.value === confirmInput.value;

        const valid = emailValid &&
            passwordValid &&
            nameValid &&
            confirmValid &&
            form.checkValidity();

        button.disabled = processing || !valid;

        return valid;
    }

    if (nameInput) {
        nameInput.addEventListener("input", () => {
            nameInput.value = nameInput.value
                .normalize("NFC")
                .replace(/[^\p{L}\p{M} ]/gu, "");
        });
    }

    const toggle = form.querySelector("[data-show-password]");

    const passwords = [
        ...form.querySelectorAll('input[type="password"]')
    ];

    toggle.addEventListener("change", () => {
        passwords.forEach(input => {
            input.type = toggle.checked ? "text" : "password";
        });
    });

    if (loginForm &&
        new URLSearchParams(location.search).has("registrado")) {

        showStatus(
            "Cuenta creada correctamente. Ya puedes iniciar sesion.",
            true
        );
    }

    form.addEventListener("input", updateAuthButton);
    form.addEventListener("change", updateAuthButton);
    window.addEventListener("pageshow", updateAuthButton);

    updateAuthButton();

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (processing || !updateAuthButton() || !form.reportValidity()) return;

        processing = true;

        button.disabled = true;
        status.hidden = true;

        const originalText = button.textContent;
        button.textContent = "PROCESANDO...";

        try {
            const email = form.elements.email.value;
            const password = form.elements.password.value;

            if (registerForm) {
                if (password !== form.elements.confirm.value) {
                    throw new Error("Las contraseñas no coinciden.");
                }

                await ShoesXAuth.register(
                    nameInput.value,
                    email,
                    password
                );

                form.reset();
                location.replace(
                    "login.html?registrado=1" +
                    (continueCheckout ? "&next=checkout" : "")
                );

            } else {
                await ShoesXAuth.login(email, password);

                form.reset();
                location.replace(
                    continueCheckout ? "checkout.html" : "perfil.html"
                );
            }

        } catch (error) {
            showStatus(error.message);
            processing = false;
           updateAuthButton();
            button.textContent = originalText;
        }
    });
}

initAuthForm();