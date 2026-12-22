/**
 * Функция для расчета выручки
 * @param purchase запись о покупке
 * @param _product карточка товара
 * @returns {number}
 */
function calculateSimpleRevenue(purchase, _product) {
    return purchase.sale_price * purchase.quantity * (1 - purchase.discount / 100);
}

/**
 * Функция для расчета бонусов
 * @param index порядковый номер в отсортированном массиве
 * @param total общее число продавцов
 * @param seller карточка продавца
 * @returns {number}
 */
function calculateBonusByProfit(index, total, seller) {
    // Первое место — 15% прибыли, второе и третье — по 10%,
    // предпоследнее — 5%, последнее — 0%.
    let rate;
    if (index === 0) {
        rate = 0.15;
    } else if (index === 1 || index === 2) {
        rate = 0.1;
    } else if (index === total - 2) {
        rate = 0.05;
    } else {
        rate = 0;
    }
    return +(seller.profit * rate).toFixed(2);
}

/**
 * Функция для анализа данных продаж
 * @param data
 * @param options
 * @returns {{revenue, top_products, bonus, name, sales_count, profit, seller_id}[]}
 */
function analyzeSalesData(data, options) {
    // Проверка входных данных
    if (!data || !Array.isArray(data.sellers) || data.sellers.length === 0
        || !Array.isArray(data.products) || data.products.length === 0
        || !Array.isArray(data.purchase_records) || data.purchase_records.length === 0) {
        throw new Error('Некорректные входные данные');
    }

    // Проверка наличия опций
    if (!options || typeof options.calculateRevenue !== 'function'
        || typeof options.calculateBonus !== 'function') {
        throw new Error('Некорректные опции: передайте calculateRevenue и calculateBonus');
    }

    // Индексация продавцов и товаров для быстрого доступа
    const sellersById = new Map(data.sellers.map((seller) => [seller.id, seller]));
    const productsBySku = new Map(data.products.map((product) => [product.sku, product]));

    // Подготовка промежуточных данных для сбора статистики
    const stats = new Map();
    for (const seller of data.sellers) {
        stats.set(seller.id, {
            seller_id: seller.id,
            name: `${seller.first_name} ${seller.last_name}`,
            sales_count: 0,
            revenue: 0,
            profit: 0,
            sold: new Map(),
        });
    }

    // Расчет выручки и прибыли для каждого продавца
    for (const record of data.purchase_records) {
        const sellerStats = stats.get(record.seller_id);
        if (!sellerStats) continue;

        sellerStats.sales_count += 1;

        for (const item of record.items) {
            const product = productsBySku.get(item.sku);
            if (!product) continue;

            const revenue = options.calculateRevenue(item, product);
            const profit = revenue - product.purchase_price * item.quantity;

            sellerStats.revenue += revenue;
            sellerStats.profit += profit;

            sellerStats.sold.set(item.sku, (sellerStats.sold.get(item.sku) || 0) + item.quantity);
        }
    }

    // Сортировка продавцов по прибыли
    const ranked = Array.from(stats.values()).sort((a, b) => b.profit - a.profit);
    const total = ranked.length;

    // Назначение премий и подготовка итоговой коллекции
    return ranked.map((sellerStats, index) => ({
        seller_id: sellerStats.seller_id,
        name: sellerStats.name,
        revenue: +(sellerStats.revenue).toFixed(2),
        profit: +(sellerStats.profit).toFixed(2),
        sales_count: sellerStats.sales_count,
        top_products: Array.from(sellerStats.sold, ([sku, quantity]) => ({ sku, quantity }))
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 10),
        bonus: options.calculateBonus(index, total, sellerStats),
    }));
}
