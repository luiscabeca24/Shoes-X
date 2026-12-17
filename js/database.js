function shoesXCurrentUserId() {
    return sessionStorage.getItem("shoesx-user-id") || "guest";
}

/* ========================================
   SHOES X - INDEXEDDB
======================================== */

const ShoesXDB = (() => {

    const DB_NAME = "SHOES_X_DB";
    const DB_VERSION = 4;

    let connection;

    function open() {

        if (connection) return connection;

        connection = new Promise((resolve, reject) => {

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {

                const db = request.result;

                if (!db.objectStoreNames.contains("supportMessages")) {
                    db.createObjectStore("supportMessages", {
                        keyPath: "id"
                    });
                }

                if (!db.objectStoreNames.contains("users")) {
                    const users = db.createObjectStore("users", {
                        keyPath: "id"
                    });

                    users.createIndex("email", "email", {
                        unique: true
                    });
                }

                if (!db.objectStoreNames.contains("orders")) {
                    const orders = db.createObjectStore("orders", {
                        keyPath: "id"
                    });

                    orders.createIndex("userId", "userId", {
                        unique: false
                    });
                }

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

    async function getCart(userId = shoesXCurrentUserId()) {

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

    async function addToCart(productId, size, quantity, stock, userId = shoesXCurrentUserId()) {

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

                const totalQuantity = productItems.filter(item => item.size === size).reduce(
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

            transaction.oncomplete = () => {
                resolve(result);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                validationError || transaction.error ||
                new Error("No se pudo guardar el producto.")
            );

            transaction.onerror = () => reject(transaction.error);
        });
    }


    async function updateCartQuantity(
        productId, size, quantity, stock, userId = shoesXCurrentUserId()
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

                if (quantity > stock && quantity >= current.quantity) {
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

            transaction.oncomplete = () => {
                resolve(result);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                validationError ||
                transaction.error ||
                new Error("No se pudo modificar la cantidad.")
            );

            transaction.onerror = () => reject(transaction.error);
        });
    }

    async function removeFromCart(
        productId, size,
        userId = shoesXCurrentUserId(),
        returnRemoved = false
    ) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            const key = [
                userId,
                Number(productId),
                Number(size)
            ];

            let removed = null;

            const request = store.get(key);

            request.onsuccess = () => {
                removed = request.result || null;

                if (removed) {
                    store.delete(key);
                }
            };

            transaction.oncomplete = () => {
                resolve(returnRemoved ? removed : true);
                window.dispatchEvent(
                    new Event("shoesx-cart-changed")
                );
            };

            transaction.onabort = () => reject(
                transaction.error ||
                new Error("No se pudo eliminar el producto.")
            );

            transaction.onerror = () => reject(
                transaction.error
            );
        });
    }

    async function updateCartSize(
        productId, oldSize, newSize, allowedSizes, stock,
        userId = shoesXCurrentUserId()
    ) {
        productId = Number(productId);
        oldSize = Number(oldSize);
        newSize = Number(newSize);
        stock = Number(stock);

        if (!Array.isArray(allowedSizes) ||
            !allowedSizes.map(Number).includes(newSize) ||
            !Number.isInteger(stock) || stock < 0) {
            throw new Error("Talla no disponible.");
        }

        if (oldSize === newSize) return true;

        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            let validationError;
            let result;

            const request = store.index("userId").getAll(userId);

            request.onsuccess = () => {
                const items = request.result.filter(
                    item => item.productId === productId
                );

                const current = items.find(
                    item => item.size === oldSize
                );

                if (!current) {
                    validationError = new Error(
                        "El producto no existe en el carrito."
                    );
                    transaction.abort();
                    return;
                }

                const total = items.filter(item => item.size === oldSize || item.size === newSize).reduce(
                    (sum, item) => sum + item.quantity, 0
                );

                if (total > stock) {
                    validationError = new Error(
                        "No hay suficientes unidades disponibles."
                    );
                    transaction.abort();
                    return;
                }

                const existing = items.find(
                    item => item.size === newSize
                );

                result = {
                    ...current,
                    size: newSize,
                    quantity: current.quantity +
                        (existing?.quantity || 0),
                    addedAt: Math.min(
                        current.addedAt,
                        existing?.addedAt || current.addedAt
                    )
                };

                store.delete([userId, productId, oldSize]);
                store.put(result);
            };

            transaction.oncomplete = () => {
                resolve(result);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                validationError || transaction.error ||
                new Error("No se pudo cambiar la talla.")
            );
        });
    }

    async function removeCartItems(items, userId = shoesXCurrentUserId()) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            for (const item of items) {
                store.delete([
                    userId,
                    Number(item.productId),
                    Number(item.size)
                ]);
            }

            transaction.oncomplete = () => {
                resolve(true);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                transaction.error ||
                new Error("No se pudieron eliminar los productos.")
            );
        });
    }

    async function clearCart(userId = shoesXCurrentUserId()) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");

            const request = store.index("userId").openCursor(userId);

            request.onsuccess = () => {
                const cursor = request.result;

                if (cursor) {
                    cursor.delete();
                    cursor.continue();
                }
            };

            transaction.oncomplete = () => {
                resolve(true);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                transaction.error ||
                new Error("No se pudo vaciar el carrito.")
            );
        });
    }

    async function saveCartSizes(changes, userId = shoesXCurrentUserId()) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction("cart", "readwrite");
            const store = transaction.objectStore("cart");
            const request = store.index("userId").getAll(userId);

            let validationError;

            request.onsuccess = () => {
                try {
                    const items = request.result;
                    const merged = new Map();

                    for (const change of changes) {
                        const current = items.find(item =>
                            item.productId === change.productId &&
                            item.size === change.oldSize
                        );

                        if (!current ||
                            !change.allowedSizes.includes(change.newSize) ||
                            (change.expectedQuantity !== undefined &&
                             current.quantity !== change.expectedQuantity) ||
                            (change.quantity !== undefined &&
                             (!Number.isInteger(change.quantity) ||
                              change.quantity < 1))) {
                            throw new Error("Cambio de talla no valido.");
                        }

                        
                    }

                    for (const item of items) {
                        const change = changes.find(c =>
                            c.productId === item.productId &&
                            c.oldSize === item.size
                        );

                        const updated = {
                            ...item,
                            size: change ? change.newSize : item.size,
                            quantity: change?.quantity ?? item.quantity
                        };

                        const key = `${updated.productId}:${updated.size}`;

                        if (merged.has(key)) {
                            merged.get(key).quantity += updated.quantity;
                        } else {
                            merged.set(key, updated);
                        }
                    }

                    for (const change of changes) {
                        const key = `${change.productId}:${change.newSize}`;
                        const total = merged.get(key)?.quantity || 0;
                        const stock = Number(change.stock);

                        if (!Number.isInteger(stock) ||
                            stock < 0 || total > stock) {
                            throw new Error(
                                `Stock insuficiente para la talla ${change.newSize} MX.`
                            );
                        }
                    }

for (const item of items) {
                        store.delete([
                            userId,
                            item.productId,
                            item.size
                        ]);
                    }

                    for (const item of merged.values()) {
                        store.put(item);
                    }

                } catch (error) {
                    validationError = error;
                    transaction.abort();
                }
            };

            transaction.oncomplete = () => {
                resolve(true);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                validationError || transaction.error ||
                new Error("No se pudo guardar la edicion.")
            );
        });
    }

    async function mergeGuestCart(userId) {
        const result = { moved: 0, adjusted: [] };

        if (!userId || userId === "guest") {
            throw new Error("Cuenta no válida.");
        }

        if (!(await getCart("guest")).length) return result;

        const response = await fetch("data/productos.json");

        if (!response.ok) {
            throw new Error("No se pudo actualizar el inventario.");
        }

        const data = await response.json();
        const products = Array.isArray(data) ? data : data.value;

        if (!Array.isArray(products)) {
            throw new Error("Inventario no disponible.");
        }

        const db = await open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(
                ["cart", "orders"], "readwrite"
            );

            const cart = tx.objectStore("cart");
            const index = cart.index("userId");

            const soldRequest = tx.objectStore("orders").getAll();
            const userRequest = index.getAll(userId);
            const guestRequest = index.getAll("guest");

            let validationError;

            guestRequest.onsuccess = () => {
                try {
                    const sold = calculatePeriodSales(
                        soldRequest.result,
                        inventoryPeriod(Date.now())
                    );

                    const existing = new Map(
                        userRequest.result.map(item => [
                            inventoryKey(item.productId, item.size),
                            item
                        ])
                    );

                    for (const item of guestRequest.result) {
                        const key = inventoryKey(
                            item.productId, item.size
                        );

                        const previous = existing.get(key);

                        const product = products.find(p =>
                            Number(p.id) === Number(item.productId)
                        );

                        const stock = Number(
                            product?.stockPorTalla?.[
                                String(Number(item.size))
                            ]
                        );

                        const available = Number.isInteger(stock)
                            ? Math.max(0, stock - (sold.get(key) || 0))
                            : 0;

                        const requested =
                            (previous?.quantity || 0) + item.quantity;

                        const quantity = Math.min(requested, available);

                        if (quantity < requested) {
                            result.adjusted.push(
                                (product?.nombre || "Producto") +
                                ", talla " + item.size +
                                ": " + quantity + " disponibles."
                            );
                        }

                        if (quantity > 0) {
                            cart.put({
                                ...item,
                                userId,
                                quantity,
                                addedAt: previous?.addedAt || item.addedAt
                            });
                        } else if (previous) {
                            cart.delete([
                                userId, item.productId, item.size
                            ]);
                        }

                        cart.delete([
                            "guest", item.productId, item.size
                        ]);

                        result.moved++;
                    }
                } catch (error) {
                    validationError = error;
                    tx.abort();
                }
            };

            tx.oncomplete = () => {
                resolve(result);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };
            tx.onabort = () => reject(
                validationError || tx.error ||
                new Error("No se pudo conservar tu carrito.")
            );
        });
    }

    async function confirmOrder(order, userId = shoesXCurrentUserId()) {
        if (userId === "guest" || userId !== shoesXCurrentUserId()) {
            throw new Error("Inicia sesión antes de realizar la compra.");
        }
        const response = await fetch("data/productos.json");

        if (!response.ok) {
            throw new Error("No se pudo verificar el inventario.");
        }

        const data = await response.json();
        const baseProducts = Array.isArray(data) ? data : data.value;

        if (!Array.isArray(baseProducts)) {
            throw new Error("Inventario no disponible.");
        }

        const db = await open();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(
                ["cart", "orders"], "readwrite"
            );

            const cart = transaction.objectStore("cart");
            const orders = transaction.objectStore("orders");

            const soldRequest = orders.getAll();
            const request = cart.index("userId").getAll(userId);

            let validationError;
            let savedOrder;

            request.onsuccess = () => {
                try {
                    const items = request.result;

                    if (!items.length) {
                        throw new Error("El carrito esta vacio.");
                    }

                    const expected = new Map(
                        order.items.map(item => [
                            `${item.productId}:${item.size}`,
                            item.quantity
                        ])
                    );

                    if (items.length !== expected.size ||
                        items.some(item =>
                            expected.get(
                                `${item.productId}:${item.size}`
                            ) !== item.quantity
                        )) {
                        throw new Error(
                            "El carrito cambio. Revisa nuevamente tu pedido."
                        );
                    }

                    /* VALIDACION FINAL DEL INVENTARIO */

                    const couponCode = order.couponCode || null;

                    if (order.couponDiscount > 0 && !couponCode) {
                        throw new Error("Falta el codigo del cupon.");
                    }

                    if (couponCode && soldRequest.result.some(previous =>
                        previous.status === "confirmed" &&
                        previous.simulated === true &&
                        previous.couponCode === couponCode
                    )) {
                        throw new Error("Este cupon ya fue utilizado.");
                    }

                    const confirmedAt = new Date();

                    const sold = calculatePeriodSales(
                        soldRequest.result,
                        inventoryPeriod(confirmedAt.getTime())
                    );

                    for (const item of items) {

                        const product = baseProducts.find(p =>
                            Number(p.id) === Number(item.productId)
                        );

                        const originalStock = Number(
                            product?.stockPorTalla?.[
                                String(Number(item.size))
                            ]
                        );

                        const key = inventoryKey(
                            item.productId,
                            item.size
                        );

                        const available = Math.max(
                            0,
                            originalStock - (sold.get(key) || 0)
                        );

                        if (!product ||
                            !Number.isInteger(originalStock) ||
                            originalStock < 0 ||
                            !Number.isInteger(item.quantity) ||
                            item.quantity < 1 ||
                            item.quantity > available) {

                            throw new Error(
                                "Existencias insuficientes para " +
                                (product?.nombre || "el producto") +
                                ", talla " + item.size + "."
                            );
                        }
                    }

                    const firstPurchase = !soldRequest.result.some(previousOrder =>
                        previousOrder.userId === userId &&
                        previousOrder.status === "confirmed" &&
                        previousOrder.simulated === true
                    );

                    const winsReward =
                        firstPurchase || Math.random() < 0.10;

                    const unavailableCodes = new Set();

                    for (const previous of soldRequest.result) {
                        if (previous.status !== "confirmed" ||
                            previous.simulated !== true) continue;

                        if (previous.couponCode) {
                            unavailableCodes.add(previous.couponCode);
                        }

                        if (previous.rewardCoupon?.codigo) {
                            unavailableCodes.add(previous.rewardCoupon.codigo);
                        }
                    }

                    if (couponCode) unavailableCodes.add(couponCode);

                    const rewardPool = (order.rewardCandidates || []).filter(
                        coupon => !unavailableCodes.has(coupon.codigo)
                    );

                    const selectedReward =
                        winsReward && rewardPool.length > 0
                            ? rewardPool[Math.floor(Math.random() * rewardPool.length)]
                            : null;

                    savedOrder = {
                        id: "SX-" + crypto.randomUUID(),
                        userId,
                        createdAt: confirmedAt.toISOString(),
                        status: "confirmed",
                        simulated: true,
                        paymentMethod: order.paymentMethod,
                        rewardCoupon: selectedReward
                            ? {
                                codigo: selectedReward.codigo,
                                descuento: Number(selectedReward.descuento)
                            }
                            : null,
                        items: order.items.map(item => ({
                            productId: item.productId,
                            size: item.size,
                            quantity: item.quantity,
                            name: item.name,
                            image: item.image,
                            lineTotal: item.lineTotal
                        })),
                        subtotal: order.subtotal,
                        shipping: order.shipping,
                        savings: order.savings,
                        couponCode,
                        couponDiscount: order.couponDiscount,
                        total: order.total,
                        units: order.units
                    };

                    orders.add(savedOrder);

                    for (const item of items) {
                        cart.delete([
                            userId,
                            item.productId,
                            item.size
                        ]);
                    }

                } catch (error) {
                    validationError = error;
                    transaction.abort();
                }
            };

            transaction.oncomplete = () => {
                resolve(savedOrder);
                window.dispatchEvent(new Event("shoesx-cart-changed"));
            };

            transaction.onabort = () => reject(
                validationError || transaction.error ||
                new Error("No se pudo registrar el pedido.")
            );
        });
    }

    /* INVENTARIO DINAMICO */

    const INVENTORY_INTERVAL = 3 * 60 * 60 * 1000;

    function inventoryPeriod(time = Date.now()) {
        return Math.floor(time / INVENTORY_INTERVAL);
    }

    function inventoryKey(productId, size) {
        return `${Number(productId)}:${Number(size)}`;
    }

    function calculatePeriodSales(orders, period = inventoryPeriod()) {

        const sold = new Map();

        for (const order of orders) {

            if (order.status !== "confirmed" ||
                order.simulated !== true) {
                continue;
            }

            const orderPeriod = inventoryPeriod(
                Date.parse(order.createdAt)
            );

            if (orderPeriod !== period) continue;

            for (const item of order.items || []) {

                const key = inventoryKey(
                    item.productId,
                    item.size
                );

                sold.set(
                    key,
                    (sold.get(key) || 0) + Number(item.quantity)
                );
            }
        }

        return sold;
    }

    async function getProductsWithInventory(products) {

        const db = await open();

        const orders = await new Promise((resolve, reject) => {

            const request = db.transaction("orders", "readonly")
                .objectStore("orders")
                .getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });

        const sold = calculatePeriodSales(orders);

        return products.map(product => {

            const stockPorTalla = {};

            for (const [size, stock] of Object.entries(
                product.stockPorTalla || {}
            )) {

                const key = inventoryKey(product.id, size);

                stockPorTalla[size] = Math.max(
                    0,
                    Number(stock) - (sold.get(key) || 0)
                );
            }

            return {
                ...product,
                stockPorTalla,
                stock: Object.values(stockPorTalla)
                    .reduce((sum, stock) => sum + stock, 0)
            };
        });
    }

    return {
        open,
        getCart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        updateCartSize,
        removeCartItems,
        clearCart,
        saveCartSizes,
        mergeGuestCart,
        confirmOrder,
        inventoryPeriod,
        getProductsWithInventory
    };

})();

/* VALIDACION DE CUPONES UTILIZADOS */

async function shoesXCouponWasUsed(code) {
    if (!code) return false;

    const db = await ShoesXDB.open();

    return new Promise((resolve, reject) => {
        const request = db.transaction("orders", "readonly")
            .objectStore("orders").getAll();

        request.onsuccess = () => resolve(
            request.result.some(order =>
                order.status === "confirmed" &&
                order.simulated === true &&
                order.couponCode === code
            )
        );

        request.onerror = () => reject(request.error);
    });
}
