export interface HealthyReplacement {
  name: string;
  priceEstimate: number;
  nutritionBenefit: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  total: number;
  category: string; // e.g., "Frutas e Vegetais", "Laticínios", "Carnes e Peixes", "Padaria", "Bebidas", "Ultraprocessados e Doces", "Higiene e Limpeza", "Outros"
  isHealthy: boolean;
  unhealthyReason?: string;
  healthyReplacement?: HealthyReplacement;
}

export interface Receipt {
  id: string;
  supermarketName: string;
  date: string; // YYYY-MM-DD
  totalAmount: number;
  totalDiscount: number;
  healthScore: number; // 0 to 10
  healthFeedback: string;
  items: Product[];
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  prepTime: string;
  ingredientsUsed: string[];
  instructions: string[];
}

export interface EconomyStrategy {
  topBoughtItems: Array<{ name: string; count: number; totalSpent: number }>;
  discountsFound: Array<{ item: string; discountAmount: number }>;
  priceInflations: Array<{ name: string; oldPrice: number; newPrice: number; percentChange: number }>;
  generalTips: string[];
  healthSavingTips: Array<{ original: string; replacement: string; estimatedSavings: number; reason: string }>;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  estimatedPrice: number;
  reason: string; // e.g. "Reposição de item saudável consumido", "Para receita X"
  completed: boolean;
}

export interface DBState {
  receipts: Receipt[];
  shoppingList: ShoppingListItem[];
}
