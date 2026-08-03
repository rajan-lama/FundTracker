import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, SafeAreaView, TextInput, RefreshControl } from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions, getCategories } from '../database';
import AddTransactionModal from '../components/AddTransactionModal';
import { syncNow, onSyncComplete } from '../sync';
import { categoryIcon } from '../categories';

export default function TransactionsScreen({ setCurrentScreen }) {
  const [logs, setLogs] = useState([]);
  const [filterCategories, setFilterCategories] = useState(['All']);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [initialType, setInitialType] = useState('expense');

  const loadLogs = useCallback(async () => {
    const [data, cats] = await Promise.all([getTransactions(), getCategories()]);
    setLogs(data);
    setFilterCategories([
      'All',
      ...cats
        .filter((c) => c.type === 'EXPENSE')
        .map((c) => c.name),
    ]);
  }, []);

  useEffect(() => {
    loadLogs();
    syncNow();
    const unsubscribe = onSyncComplete(loadLogs);
    return unsubscribe;
  }, [loadLogs]);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncNow();
    await loadLogs();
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
    loadLogs();
    syncNow();
  };

  const filteredLogs = logs.filter((log) => {
    const matchesSearch = log.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      log.category.toLowerCase().includes(search.trim().toLowerCase());
    const matchesFilter = activeFilter === 'All' || log.category === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const expenseTotal = filteredLogs
    .filter((l) => l.type !== 'income')
    .reduce((sum, l) => sum + l.amount, 0);
  const incomeTotal = filteredLogs
    .filter((l) => l.type === 'income')
    .reduce((sum, l) => sum + l.amount, 0);

  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      <View style={tw`flex-row items-center justify-between px-6 py-4 w-full bg-surface z-50`}>
        <TouchableOpacity style={tw`p-2 rounded-xl`}>
          <MaterialIcons name="menu" size={24} color={tw.color('primary')} />
        </TouchableOpacity>
        <Text style={tw`font-bold text-primary text-lg`}>Naturalist Finance</Text>
        <View style={tw`w-10 h-10 rounded-full overflow-hidden bg-surface-container-highest`}>
          <View style={tw`w-full h-full bg-primary-container`} />
        </View>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={tw`px-6 pb-32`}
      >
        {/* Quick Actions */}
        <View style={tw`flex-row gap-4 mt-6 mb-2`}>
           <TouchableOpacity onPress={() => openAddModal('income')} style={tw`flex-1 items-center justify-center bg-primary py-3 rounded-xl`}>
             <Text style={tw`text-on-primary font-semibold text-sm`}>Add Income</Text>
           </TouchableOpacity>
           <TouchableOpacity onPress={() => openAddModal('expense')} style={tw`flex-1 items-center justify-center bg-surface-container-high py-3 rounded-xl`}>
             <Text style={tw`text-on-surface font-semibold text-sm`}>Add Expense</Text>
           </TouchableOpacity>
        </View>

        {/* Search & Filter Section */}
        <View style={tw`mt-4 mb-6`}>
          <View style={tw`flex-col gap-4`}>
            <View style={tw`relative flex-row items-center bg-surface-container-low rounded-2xl py-4 pl-4 pr-4 border border-outline-variant border-opacity-10`}>
              <MaterialIcons name="search" size={24} color={tw.color('on-surface-variant')} style={tw`mr-3`} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search transactions..."
                placeholderTextColor={tw.color('on-surface-variant')}
                style={tw`flex-1 text-on-surface`}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <MaterialIcons name="close" size={20} color={tw.color('on-surface-variant')} />
                </TouchableOpacity>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={tw`flex-row gap-2 py-2`}>
              {filterCategories.map(cat => {
                const active = activeFilter === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setActiveFilter(cat)}
                    style={[tw`px-5 py-2 rounded-full mr-2`, active ? tw`bg-primary` : tw`bg-surface-container-low`]}
                  >
                    <Text style={[tw`text-[11px] font-bold tracking-widest uppercase`, active ? tw`text-on-primary` : tw`text-on-surface-variant`]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* Totals */}
        <View style={tw`flex-row gap-4 mb-6`}>
          <View style={tw`flex-1 bg-surface-container-low rounded-xl p-4`}>
            <Text style={tw`text-[10px] uppercase font-bold text-on-surface-variant mb-1`}>Income</Text>
            <Text style={tw`font-bold text-lg text-primary`}>+${incomeTotal.toFixed(2)}</Text>
          </View>
          <View style={tw`flex-1 bg-surface-container-low rounded-xl p-4`}>
            <Text style={tw`text-[10px] uppercase font-bold text-on-surface-variant mb-1`}>Expenses</Text>
            <Text style={tw`font-bold text-lg text-on-surface`}>-${expenseTotal.toFixed(2)}</Text>
          </View>
        </View>

        {/* Transactions Feed */}
        <View style={tw`gap-8`}>
          <View>
            <View style={tw`flex-row justify-between items-end mb-4 px-1`}>
              <Text style={tw`font-bold text-on-surface tracking-tight text-xl`}>All Transactions</Text>
              <Text style={tw`text-[11px] font-semibold text-primary uppercase tracking-widest`}>{filteredLogs.length} Total</Text>
            </View>

            <View style={tw`gap-4`}>
              {filteredLogs.length === 0 ? (
                <Text style={tw`text-on-surface-variant p-4 text-center`}>No transactions found.</Text>
              ) : (
                filteredLogs.map((log) => {
                  const isIncome = log.type === 'income';
                  return (
                    <TouchableOpacity
                      key={log.id}
                      onPress={() => openEditModal(log)}
                      style={tw`flex-row items-center justify-between p-5 bg-surface-container-lowest rounded-2xl`}
                    >
                      <View style={tw`flex-row items-center flex-1`}>
                        <View style={tw`w-12 h-12 flex items-center justify-center bg-surface-container-low rounded-xl mr-4`}>
                          <MaterialIcons name={categoryIcon(log.category)} size={24} color={tw.color('primary')} />
                        </View>
                        <View style={tw`flex-1`}>
                          <Text style={tw`font-semibold text-on-surface`}>{log.title}</Text>
                          <Text style={tw`text-sm text-on-surface-variant`}>{log.category} • {new Date(log.date).toLocaleDateString()}</Text>
                        </View>
                      </View>
                      <View style={tw`items-end`}>
                        <Text style={[tw`font-bold text-on-surface text-lg`, isIncome && tw`text-primary`]}>
                          {isIncome ? '+' : '-'}${log.amount.toFixed(2)}
                        </Text>
                        <Text style={tw`text-[10px] text-on-surface-variant uppercase`}>{new Date(log.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity onPress={() => openAddModal('expense')} style={tw`absolute right-6 bottom-28 w-14 h-14 bg-primary rounded-full items-center justify-center z-50 shadow-lg`}>
        <MaterialIcons name="add" size={24} color={tw.color('on-primary')} />
      </TouchableOpacity>

      {/* BottomNavBar */}
      <View style={tw`absolute bottom-0 left-0 w-full flex-row justify-around items-center px-4 pb-8 pt-4 bg-surface-container-lowest border-t border-outline-variant border-opacity-20 z-50 rounded-t-3xl`}>
        <TouchableOpacity onPress={() => setCurrentScreen('dashboard')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="dashboard" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('transactions')} style={tw`items-center justify-center bg-surface-container text-primary rounded-2xl px-5 py-2`}>
          <MaterialIcons name="receipt-long" size={24} color={tw.color('primary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-primary`}>Transactions</Text>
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
    </SafeAreaView>
  );
}
