import AsyncStorage from '@react-native-async-storage/async-storage';

// In-Memory Fallback if first run
const MOCK_TRANSACTIONS = [
  { id: 1, title: 'Initial Deposit', category: 'Salary', amount: 5000, date: new Date().toISOString() }
];

export async function initDB() {
  const existing = await AsyncStorage.getItem('@transactions');
  if (!existing) {
    await AsyncStorage.setItem('@transactions', JSON.stringify(MOCK_TRANSACTIONS));
  }
}

export async function addTransaction(title, category, amount) {
  const dateStr = new Date().toISOString();
  const raw = await AsyncStorage.getItem('@transactions');
  const logs = raw ? JSON.parse(raw) : [];
  logs.push({ id: Date.now(), title, category, amount, date: dateStr });
  await AsyncStorage.setItem('@transactions', JSON.stringify(logs));
}

export async function getTransactions() {
  const raw = await AsyncStorage.getItem('@transactions');
  const logs = raw ? JSON.parse(raw) : MOCK_TRANSACTIONS;
  return logs.sort((a, b) => new Date(b.date) - new Date(a.date));
}
