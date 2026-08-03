export const CATEGORIES = [
  { name: 'Food', icon: 'restaurant' },
  { name: 'Transport', icon: 'commute' },
  { name: 'Shopping', icon: 'shopping-bag' },
  { name: 'Housing', icon: 'home' },
  { name: 'Entertainment', icon: 'movie' },
  { name: 'Utilities', icon: 'bolt' },
  { name: 'Health', icon: 'favorite' },
  { name: 'Salary', icon: 'payments' },
  { name: 'Other', icon: 'category' },
];

export function categoryIcon(name) {
  const match = CATEGORIES.find((c) => c.name === name);
  return match ? match.icon : 'category';
}
