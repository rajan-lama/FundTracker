import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, SafeAreaView, RefreshControl, Modal, TextInput, Alert } from 'react-native';
import tw from '../../tw';
import Svg, { Circle, LinearGradient, Stop, Defs } from 'react-native-svg';
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions, getSetting, setSetting } from '../database';
import AddTransactionModal from '../components/AddTransactionModal';
import { syncNow, onSyncComplete } from '../sync';
import { categoryIcon } from '../categories';

export default function DashboardScreen({ setCurrentScreen }) {
  const [spent, setSpent] = useState(0);
  const [income, setIncome] = useState(0);
  const [budget, setBudget] = useState(100);
  const [recentLogs, setRecentLogs] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [initialType, setInitialType] = useState('expense');
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const loadData = useCallback(async () => {
    const logs = await getTransactions();
    const b = parseFloat(await getSetting('daily_budget', '100')) || 100;
    setBudget(b);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let spentTotal = 0;
    let incomeTotal = 0;
    const catMap = {};
    logs.forEach(l => {
      const d = new Date(l.date);
      if (d >= monthStart) {
        if (l.type === 'income') incomeTotal += l.amount;
        else spentTotal += l.amount;
      }
      if (l.type !== 'income') {
        catMap[l.category] = (catMap[l.category] || 0) + l.amount;
      }
    });

    const stats = Object.entries(catMap)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
    setCategoryStats(stats);
    setSpent(spentTotal);
    setIncome(incomeTotal);
    setRecentLogs(logs.slice(0, 5));
  }, []);

  useEffect(() => {
    loadData();
    syncNow();
    const unsubscribe = onSyncComplete(loadData);
    return unsubscribe;
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncNow();
    await loadData();
    setRefreshing(false);
  };

  const openAddModal = (type = 'expense') => {
    setEditing(null);
    setInitialType(type);
    setModalVisible(true);
  };

  const openEditModal = (tx) => {
    setEditing(tx);
    setInitialType(tx.type);
    setModalVisible(true);
  };

  const handleSaved = () => {
    loadData();
    syncNow();
  };

  const openBudgetModal = () => {
    setBudgetInput(String(budget));
    setBudgetModalVisible(true);
  };

  const saveBudget = async () => {
    const parsed = parseFloat(budgetInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid Budget', 'Please enter a positive amount.');
      return;
    }
    await setSetting('daily_budget', parsed);
    setBudget(parsed);
    setBudgetModalVisible(false);
    syncNow();
  };

  const percentage = Math.min((spent / budget) * 100, 100);
  const strokeDashoffset = 691 - (691 * (percentage / 100));
  const maxCategory = categoryStats.length ? categoryStats[0].amount : 1;

  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      {/* TopAppBar */}
      <View style={tw`flex-row items-center justify-between px-6 py-4 w-full max-w-lg mx-auto bg-surface z-40`}>
        <TouchableOpacity style={tw`p-2 rounded-full`}>
          <MaterialIcons name="menu" size={24} color={tw.color('primary')} />
        </TouchableOpacity>
        <Text style={tw`font-bold text-primary text-lg`}>Naturalist Finance</Text>
        <View style={tw`w-10 h-10 rounded-full overflow-hidden border-2 border-primary-container`}>
          <Image
            style={tw`w-full h-full`}
            source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAf-muDXMNp0vDNATo_8r1oTfl0h5YztL32QCwLreecZAL9szOlAUZSPamfY0paWWfvNB-X-zI0mXwvSPVoRdBaTaDKDklzq-YCdZhAsN1SrLK_LaPkd6LxIpQCWi-GRX8UAQNrfLciYfPILgNkE3Mg6FZV3eRfztxJuqMtRypEx6PoflgnAJVpAnLk8SmnPlg08WpnvceDK5yWPaEv2f5FE2jLC-7YAw9KI-K9CafTNqef1kDeoA-aYjW7Ux8VgeTajezw6sB4Quqo' }}
          />
        </View>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={tw`px-6 pb-32 pt-4 bg-surface`}
      >
        {/* Dashboard Hero Section */}
        <View style={tw`mb-12 relative flex-col items-center`}>
          <View style={tw`relative w-64 h-64 flex items-center justify-center`}>
            {/* Circular Progress Ring */}
            <Svg width="100%" height="100%" viewBox="0 0 256 256">
              <Defs>
                <LinearGradient id="emerald-gradient" x1="0%" x2="100%" y1="0%" y2="0%">
                  <Stop offset="0%" stopColor={tw.color('primary')} />
                  <Stop offset="100%" stopColor={tw.color('primary-container')} />
                </LinearGradient>
              </Defs>
              <Circle
                cx="128" cy="128" r="110"
                fill="transparent"
                stroke={tw.color('surface-container')}
                strokeWidth="14"
              />
              <Circle
                cx="128" cy="128" r="110"
                fill="transparent"
                stroke="url(#emerald-gradient)"
                strokeDasharray="691"
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                strokeWidth="14"
                origin="128, 128"
                rotation="-90"
              />
            </Svg>
            <View style={tw`absolute flex-col items-center`}>
              <Text style={tw`text-xs uppercase font-semibold text-on-surface-variant`}>Monthly Budget</Text>
              <TouchableOpacity onPress={openBudgetModal}>
                <Text style={tw`text-4xl font-extrabold tracking-tight mt-1 text-on-surface`}>${budget.toFixed(2)}</Text>
              </TouchableOpacity>
              <Text style={tw`text-[10px] uppercase text-primary font-bold mt-2`}>{percentage.toFixed(0)}% Spent</Text>
              <Text style={tw`text-[10px] text-on-surface-variant mt-1`}>Tap to edit</Text>
            </View>
          </View>

          <View style={tw`flex-row gap-8 mt-8 w-full justify-center`}>
            <View style={tw`flex-col items-center`}>
              <Text style={tw`text-[10px] uppercase text-on-surface-variant mb-1`}>Income</Text>
              <Text style={tw`text-xl font-bold text-primary`}>+${income.toFixed(2)}</Text>
            </View>
            <View style={tw`w-[1px] h-10 bg-outline-variant opacity-20`} />
            <View style={tw`flex-col items-center`}>
              <Text style={tw`text-[10px] uppercase text-on-surface-variant mb-1`}>Spent</Text>
              <Text style={tw`text-xl font-bold text-on-surface`}>${spent.toFixed(2)}</Text>
            </View>
            <View style={tw`w-[1px] h-10 bg-outline-variant opacity-20`} />
            <View style={tw`flex-col items-center`}>
              <Text style={tw`text-[10px] uppercase text-on-surface-variant mb-1`}>Remaining</Text>
              <Text style={tw`text-xl font-bold text-primary`}>${Math.max(budget - spent, 0).toFixed(2)}</Text>
            </View>
          </View>
        </View>

        {/* Category Overview: Bento Grid Style */}
        <View style={tw`mb-10`}>
          <View style={tw`flex-row justify-between items-end mb-6`}>
            <Text style={tw`text-xl font-bold text-on-surface`}>Categories</Text>
            <TouchableOpacity onPress={() => setCurrentScreen('transactions')}>
              <Text style={tw`text-xs font-bold text-primary uppercase tracking-wider`}>View Details</Text>
            </TouchableOpacity>
          </View>

          {categoryStats.length === 0 ? (
            <TouchableOpacity onPress={() => openAddModal('expense')} style={tw`w-full bg-surface-container-lowest p-6 rounded-xl border border-dashed border-outline-variant`}>
              <Text style={tw`text-center text-on-surface-variant font-semibold`}>
                No expenses yet. Tap to add your first transaction.
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={tw`flex-row flex-wrap justify-between gap-y-4`}>
              {categoryStats.map((cat, i) => {
                const lastOdd = i === categoryStats.length - 1 && categoryStats.length % 2 === 1;
                const barPct = Math.min((cat.amount / maxCategory) * 100, 100);
                return (
                  <TouchableOpacity
                    key={cat.category}
                    onPress={() => setCurrentScreen('transactions')}
                    style={lastOdd ? tw`w-full bg-surface-container-lowest p-6 rounded-xl flex-row items-center` : tw`w-[48%] bg-surface-container-lowest p-5 rounded-xl`}
                  >
                    <View style={tw`flex-row items-center justify-between mb-4 ${lastOdd ? 'flex-1' : ''}`}>
                      <View style={tw`w-10 h-10 bg-primary-container rounded-lg flex items-center justify-center opacity-30`}>
                        <MaterialIcons name={categoryIcon(cat.category)} size={20} color={tw.color('primary')} />
                      </View>
                      <Text style={tw`text-[10px] font-black text-tertiary`}>-${cat.amount.toFixed(2)}</Text>
                    </View>
                    <View style={tw`${lastOdd ? 'ml-4 flex-1' : ''}`}>
                      <Text style={tw`font-bold text-sm text-on-surface`}>{cat.category}</Text>
                      <View style={tw`w-full bg-primary-fixed-dim bg-opacity-30 h-[6px] rounded-full mt-3 overflow-hidden`}>
                        <View style={[tw`bg-primary h-full rounded-full`, { width: `${barPct}%` }]} />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={tw`flex-row gap-4 mb-8`}>
           <TouchableOpacity onPress={() => openAddModal('income')} style={tw`flex-1 flex-row justify-center items-center bg-primary py-3 rounded-xl shadow-sm`}>
             <MaterialIcons name="trending-up" size={20} color={tw.color('on-primary')} style={tw`mr-2`} />
             <Text style={tw`text-on-primary font-bold text-sm tracking-wide`}>Add Income</Text>
           </TouchableOpacity>
           <TouchableOpacity onPress={() => openAddModal('expense')} style={tw`flex-1 flex-row justify-center items-center bg-surface-container-high py-3 rounded-xl shadow-sm`}>
             <MaterialIcons name="trending-down" size={20} color={tw.color('on-surface')} style={tw`mr-2`} />
             <Text style={tw`text-on-surface font-bold text-sm tracking-wide`}>Add Expense</Text>
           </TouchableOpacity>
        </View>

        {/* Recent Activity */}
        <View style={tw`mb-6`}>
          <Text style={tw`text-xl font-bold mb-6 text-on-surface`}>Recent Activity</Text>
          <View style={tw`gap-4`}>
            {recentLogs.length === 0 ? (
              <Text style={tw`text-on-surface-variant p-4 text-center`}>No transactions yet.</Text>
            ) : (
              recentLogs.map((log) => {
                const isIncome = log.type === 'income';
                return (
                  <TouchableOpacity key={log.id} onPress={() => openEditModal(log)} style={tw`flex-row items-center justify-between p-2`}>
                    <View style={tw`flex-row items-center flex-1`}>
                      <View style={tw`w-12 h-12 bg-surface-container-high rounded-full flex items-center justify-center mr-4`}>
                        <MaterialIcons name={categoryIcon(log.category)} size={24} color={tw.color('on-surface-variant')} />
                      </View>
                      <View style={tw`flex-1`}>
                        <Text style={tw`font-bold text-sm text-on-surface`}>{log.title}</Text>
                        <Text style={tw`text-[11px] text-on-surface-variant`}>{log.category} • {new Date(log.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text>
                      </View>
                    </View>
                    <Text style={[tw`font-bold text-sm`, isIncome ? tw`text-primary` : tw`text-on-surface`]}>
                      {isIncome ? '+' : '-'}${log.amount.toFixed(2)}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity onPress={() => openAddModal('expense')} style={tw`absolute right-6 bottom-28 w-14 h-14 bg-primary rounded-full items-center justify-center z-50 shadow-lg`}>
        <MaterialIcons name="add" size={32} color={tw.color('on-primary')} />
      </TouchableOpacity>

      {/* BottomNavBar */}
      <View style={tw`absolute bottom-0 left-0 w-full flex-row justify-around items-center px-4 pb-8 pt-4 bg-surface-container-lowest border-t border-outline-variant border-opacity-20 z-50 rounded-t-3xl`}>
        <TouchableOpacity onPress={() => setCurrentScreen('dashboard')} style={tw`items-center justify-center bg-surface-container text-primary rounded-2xl px-5 py-2`}>
          <MaterialIcons name="dashboard" size={24} color={tw.color('primary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-primary`}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('transactions')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="receipt-long" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Transactions</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('budget')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="account-balance-wallet" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Budget</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('profile')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="person" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Profile</Text>
        </TouchableOpacity>
      </View>

      <AddTransactionModal
        visible={modalVisible}
        transaction={editing}
        initialType={initialType}
        onClose={() => setModalVisible(false)}
        onSaved={handleSaved}
      />

      {/* Edit Budget Modal */}
      <Modal visible={budgetModalVisible} transparent animationType="fade" onRequestClose={() => setBudgetModalVisible(false)}>
        <View style={tw`flex-1 bg-black bg-opacity-40 items-center justify-center px-8`}>
          <View style={tw`bg-surface rounded-2xl p-6 w-full max-w-sm`}>
            <Text style={tw`text-xl font-extrabold text-on-surface mb-4`}>Monthly Budget</Text>
            <View style={tw`flex-row items-center bg-surface-container-low rounded-xl px-4 border border-outline-variant border-opacity-20 mb-5`}>
              <Text style={tw`text-lg font-bold text-on-surface-variant mr-2`}>$</Text>
              <TextInput
                value={budgetInput}
                onChangeText={setBudgetInput}
                keyboardType="decimal-pad"
                placeholder="1000.00"
                placeholderTextColor={tw.color('on-surface-variant')}
                style={tw`flex-1 py-4 text-on-surface text-lg font-bold`}
              />
            </View>
            <TouchableOpacity onPress={saveBudget} style={tw`bg-primary py-4 rounded-xl items-center shadow-lg`}>
              <Text style={tw`text-on-primary font-bold`}>Save Budget</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
