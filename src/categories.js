// Mirrors the API's default categories (name/icon/color/type) plus legacy app
// categories, so icons/colors render before the first sync completes.
export const CATEGORIES = [
  { name: 'Salary', icon: 'briefcase', color: '#16a34a', type: 'INCOME' },
  { name: 'Freelance', icon: 'code', color: '#0ea5e9', type: 'INCOME' },
  { name: 'Investments', icon: 'trending-up', color: '#8b5cf6', type: 'INCOME' },
  { name: 'Other Income', icon: 'plus-circle', color: '#64748b', type: 'INCOME' },
  { name: 'Groceries', icon: 'shopping-cart', color: '#f59e0b', type: 'EXPENSE' },
  { name: 'Dining', icon: 'coffee', color: '#ef4444', type: 'EXPENSE' },
  { name: 'Transport', icon: 'car', color: '#3b82f6', type: 'EXPENSE' },
  { name: 'Rent', icon: 'home', color: '#10b981', type: 'EXPENSE' },
  { name: 'Utilities', icon: 'zap', color: '#eab308', type: 'EXPENSE' },
  { name: 'Health', icon: 'heart', color: '#ec4899', type: 'EXPENSE' },
  { name: 'Entertainment', icon: 'film', color: '#a855f7', type: 'EXPENSE' },
  { name: 'Shopping', icon: 'shopping-bag', color: '#f97316', type: 'EXPENSE' },
  { name: 'Travel', icon: 'plane', color: '#06b6d4', type: 'EXPENSE' },
  { name: 'Education', icon: 'book', color: '#6366f1', type: 'EXPENSE' },
  { name: 'Food', icon: 'restaurant', color: '#f59e0b', type: 'EXPENSE' },
  { name: 'Housing', icon: 'home', color: '#10b981', type: 'EXPENSE' },
  { name: 'Other', icon: 'category', color: '#6B7280', type: 'EXPENSE' },
];

const DEFAULT_BY_NAME = new Map(CATEGORIES.map((c) => [c.name, c]));

let iconCache = {};
let colorCache = {};

export function categoryIcon(name) {
  if (iconCache[name]) return iconCache[name];
  const match = DEFAULT_BY_NAME.get(name);
  return match ? match.icon : 'category';
}

export function categoryColor(name) {
  if (colorCache[name]) return colorCache[name];
  const match = DEFAULT_BY_NAME.get(name);
  return match ? match.color : '#6B7280';
}

export function defaultCategory(name, type) {
  return DEFAULT_BY_NAME.get(name) || { name, icon: 'tag', color: '#6B7280', type };
}

// Feed this the categories returned by the server so icons/colors follow the
// user's actual categories (call after /categories sync).
export function refreshCategoryCache(categories) {
  if (!Array.isArray(categories)) return;
  const nextIcons = {};
  const nextColors = {};
  categories.forEach((c) => {
    if (c.name) nextIcons[c.name] = c.icon || 'tag';
    if (c.name && c.color) nextColors[c.name] = c.color;
  });
  iconCache = nextIcons;
  colorCache = nextColors;
}
