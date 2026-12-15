/* ========================================
   SHOES X - INDEXEDDB
======================================== */

const ShoesXDB = (() => {

    const DB_NAME = "SHOES_X_DB";
    const DB_VERSION = 1;

    let connection;

    function open() {

        if (connection) return connection;

        connection = new Promise((resolve, reject) => {

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {

                const db = request.result;

                if (!db.objectStoreNames.contains("cart")) {

                    const cart = db.createObjectStore("cart", {
                        keyPath: ["userId", "productId", "size"]
                    });

                    cart.createIndex("userId", "userId", {
                        unique: false
                    });
                }
            };

            request.onsuccess = () => resolve(request.result);

            request.onerror = () => {
                connection = null;
                reject(request.error);
            };
        });

        return connection;
    }

    async function getCart(userId = "guest") {

        const db = await open();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction("cart", "readonly");

            const request = transaction
                .objectStore("cart")
                .index("userId")
                .getAll(userId);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async function addToCart(productId, size, quantity, stock, userId = "guest") {

        productId = Number(productId);
        size = Number(size);
        quantity = Number(quantity);
        stock = Number(stock);

        if (!Number.isInteger(productId) ||
            productId <= 0 ||
            !Number.isFinite(size) ||
            size <= 0 ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            !Number.isInteger(stock) ||
            stock < 0) {

            throw new Error("Datos del producto no validos.");
        }

        const db = await open();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            let result;
            let validationError;

            const request = store.index("userId").getAll(userId);

            request.onsuccess = () => {

                const items = request.result;

                const productItems = items.filter(
                    item => item.productId === productId
                );

                const totalQuantity = productItems.reduce(
                    (total, item) => total + item.quantity, 0
                );

                if (totalQuantity + quantity > stock) {

                    validationError = new Error(
                        "No hay suficientes unidades disponibles."
                    );

                    transaction.abort();
                    return;
                }

                const existing = productItems.find(
                    item => item.size === size
                );

                result = {
                    userId,
                    productId,
                    size,
                    quantity: (existing?.quantity || 0) + quantity,
                    addedAt: existing?.addedAt || Date.now()
                };

                store.put(result);
            };

            transaction.oncomplete = () => resolve(result);

            transaction.onabort = () => reject(
                validationError || transaction.error ||
                new Error("No se pudo guardar el producto.")
            );

            transaction.onerror = () => reject(transaction.error);
        });
    }


    async function updateCartQuantity(
        productId, size, quantity, stock, userId = "guest"
    ) {

        productId = Number(productId);
        size = Number(size);
        quantity = Number(quantity);
        stock = Number(stock);

        if (!Number.isInteger(quantity) || quantity < 1 ||
            !Number.isInteger(stock) || stock < 0) {
            throw new Error("Cantidad no valida.");
        }

        const db = await open();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            let validationError;
            let result;

            const request = store.index("userId").getAll(userId);

            request.onsuccess = () => {

                const items = request.result;

                const current = items.find(item =>
                    item.productId === productId &&
                    item.size === size
                );

                if (!current) {
                    validationError = new Error(
                        "El producto no existe en el carrito."
                    );
                    transaction.abort();
                    return;
                }

                const otherQuantity = items
                    .filter(item =>
                        item.productId === productId &&
                        item.size !== size
                    )
                    .reduce((total, item) =>
                        total + item.quantity, 0
                    );

                if (otherQuantity + quantity > stock) {
                    validationError = new Error(
                        "No hay suficientes unidades disponibles."
                    );
                    transaction.abort();
                    return;
                }

                result = {
                    ...current,
                    quantity
                };

                store.put(result);
            };

            transaction.oncomplete = () => resolve(result);

            transaction.onabort = () => reject(
                validationError ||
                transaction.error ||
                new Error("No se pudo modificar la cantidad.")
            );

            transaction.onerror = () => reject(transaction.error);
        });
    }

    async function removeFromCart(
        productId, size, userId = "guest"
    ) {

        const db = await open();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction("cart", "readwrite");

            const store = transaction.objectStore("cart");

            store.delete([
                userId,
                Number(productId),
                Number(size)
            ]);

            transaction.oncomplete = () => resolve(true);

            transaction.onabort = () => reject(
                transaction.error ||
                new Error("No se pudo eliminar el producto.")
            );

            transaction.onerror = () => reject(transaction.error);
        });
    }
    return {
        open,
        getCart,
        addToCart,
        updateCartQuantity,
        removeFromCart
    };

})();