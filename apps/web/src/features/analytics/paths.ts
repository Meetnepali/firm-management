export const STOCK_ANALYTICS_PATH = "/analytics/stock-analytics";
export const MATERIALS_PATH = `${STOCK_ANALYTICS_PATH}/materials`;
export const productPath = (productId: string): string => `${MATERIALS_PATH}/${productId}`;
