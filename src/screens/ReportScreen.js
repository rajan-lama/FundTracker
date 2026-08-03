import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, SafeAreaView, RefreshControl } from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions } from '../database';
import { categoryIcon } from '../categories';
import { syncNow, onSyncComplete } from '../sync';

export default function ReportScreen({ setCurrentScreen }) {
  const [chartData, setChartData] = useState([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [peakMonth, setPeakMonth] = useState(null);
  const [topCategory, setTopCategory] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [yearLabel, setYearLabel] = useState('');

  const loadStats = useCallback(async () => {
    const logs = await getTransactions();

    let spent = 0;
    let earned = 0;
    const catMap = {};

    const months = [];
    const now = new Date();
    setYearLabel(now.getFullYear());
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        index: d.getMonth(),
        key: d.toLocaleString('default', { month: 'short' }).toUpperCase(),
        spend: 0,
        income: 0,
      });
    }

    logs.forEach(l => {
      if (l.type === 'income') {
        earned += l.amount;
      } else {
        spent += l.amount;
        catMap[l.category] = (catMap[l.category] || 0) + l.amount;
      }
      const d = new Date(l.date);
      const m = months.find(m => m.index === d.getMonth());
      if (m) {
        if (l.type === 'income') m.income += l.amount;
        else m.spend += l.amount;
      }
    });

    setTotalSpent(spent);
    setTotalIncome(earned);
    setTotalSaved(Math.max(earned - spent, 0));

    const peak = months.reduce((a, b) => (b.spend > a.spend ? b : a), months[0]);
    setPeakMonth(peak && peak.spend > 0 ? { key: peak.key, amount: peak.spend } : null);

    const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    setTopCategory(catEntries.length
      ? { name: catEntries[0][0], amount: catEntries[0][1], pct: Math.round((catEntries[0][1] / spent) * 100) }
      : null);

    const maxVal = Math.max(...months.map(m => Math.max(m.spend, m.income)), 1);
    const normalized = months.map(m => ({
      m: m.key,
      sp: Math.max((m.spend / maxVal) * 100, 1),
      s: Math.max((m.income / maxVal) * 100, 1),
    }));
    setChartData(normalized);
  }, []);

  useEffect(() => {
    loadStats();
    syncNow();
    const unsubscribe = onSyncComplete(loadStats);
    return unsubscribe;
  }, [loadStats]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      {/* TopAppBar */}
      <View style={tw`flex-row items-center justify-between px-6 py-4 w-full bg-surface z-50`}>
        <View style={tw`flex-row items-center gap-3`}>
          <View style={tw`w-10 h-10 rounded-full overflow-hidden`}>
            <View style={tw`w-full h-full bg-primary-container`} />
          </View>
          <Text style={tw`font-bold text-lg tracking-tight text-primary`}>Naturalist Finance</Text>
        </View>
        <TouchableOpacity style={tw`w-10 h-10 flex items-center justify-center rounded-full`}>
          <MaterialIcons name="notifications" size={24} color={tw.color('on-surface-variant')} />
        </TouchableOpacity>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={tw`px-6 pt-6 pb-32 max-w-5xl mx-auto`}
      >
        {/* Hero Section */}
        <View style={tw`mb-12`}>
          <View style={tw`flex-col gap-4`}>
            <View style={tw`gap-1`}>
              <Text style={tw`text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]`}>Year {yearLabel}</Text>
              <Text style={tw`font-extrabold text-5xl text-on-surface tracking-tighter`}>${totalSpent.toFixed(2)}</Text>
              <Text style={tw`text-on-surface-variant text-sm`}>Total Expenditures</Text>
            </View>
          </View>
        </View>

        {/* Summary Cards */}
        <View style={tw`gap-6 mb-12 flex-col`}>
          <View style={tw`bg-surface-container-lowest p-8 rounded-xl flex-col justify-between h-48 relative overflow-hidden`}>
            <View>
              <Text style={tw`text-primary font-bold uppercase tracking-wider text-[11px] mb-1`}>Net Saved</Text>
              <Text style={tw`font-bold text-3xl text-on-surface`}>${totalSaved.toFixed(2)}</Text>
            </View>
            <View style={tw`flex-row items-center gap-2`}>
              <Text style={tw`text-primary font-bold text-sm`}>+${totalIncome.toFixed(2)}</Text>
              <Text style={tw`text-on-surface-variant text-xs font-medium`}>total income</Text>
            </View>
          </View>

          <View style={tw`bg-surface-container-low p-8 rounded-xl flex-col justify-between h-48`}>
            <View>
              <Text style={tw`text-on-surface-variant font-bold uppercase tracking-wider text-[11px] mb-1`}>Peak Outflow</Text>
              <Text style={tw`font-bold text-3xl text-on-surface`}>{peakMonth ? peakMonth.key : '—'}</Text>
            </View>
            <View style={tw`flex-col`}>
              <Text style={tw`text-on-surface font-bold text-sm`}>{peakMonth ? `$${peakMonth.amount.toFixed(2)}` : 'No spending yet'}</Text>
              <Text style={tw`text-on-surface-variant text-xs`}>Highest monthly spend</Text>
            </View>
          </View>

          <View style={tw`bg-surface-container-lowest p-8 rounded-xl flex-col justify-between h-48`}>
            <View>
              <Text style={tw`text-on-surface-variant font-bold uppercase tracking-wider text-[11px] mb-1`}>Top Spending Category</Text>
              <View style={tw`flex-row items-center gap-2 mt-2`}>
                <View style={tw`w-8 h-8 rounded-full bg-primary bg-opacity-10 flex items-center justify-center`}>
                  <MaterialIcons name={topCategory ? categoryIcon(topCategory.name) : 'category'} size={18} color={tw.color('primary')} />
                </View>
                <Text style={tw`font-bold text-2xl text-on-surface`}>{topCategory ? topCategory.name : '—'}</Text>
              </View>
            </View>
            <View>
              <View style={tw`h-2 w-full bg-primary-fixed-dim bg-opacity-30 rounded-full overflow-hidden`}>
                <View style={[tw`h-full bg-primary rounded-full`, { width: `${topCategory ? topCategory.pct : 0}%` }]} />
              </View>
              <Text style={tw`text-[10px] uppercase font-bold text-on-surface-variant mt-2 tracking-widest`}>
                {topCategory ? `${topCategory.pct}% OF SPENDING` : 'NO DATA'}
              </Text>
            </View>
          </View>
        </View>

        {/* Main Data Visualization: 6-Month Chart */}
        <View style={tw`bg-surface-container-lowest rounded-2xl p-6 mb-12`}>
          <View style={tw`flex-col mb-10`}>
            <View style={tw`gap-1 mb-4`}>
              <Text style={tw`font-bold text-xl text-on-surface`}>Income vs Spending</Text>
              <Text style={tw`text-on-surface-variant text-sm`}>Last 6 months, from your transactions.</Text>
            </View>
            <View style={tw`flex-row items-center gap-6`}>
              <View style={tw`flex-row items-center gap-2`}>
                <View style={tw`w-3 h-3 rounded-full bg-primary`} />
                <Text style={tw`text-xs font-semibold text-on-surface-variant uppercase tracking-tighter`}>Income</Text>
              </View>
              <View style={tw`flex-row items-center gap-2`}>
                <View style={tw`w-3 h-3 rounded-full bg-secondary-fixed-dim`} />
                <Text style={tw`text-xs font-semibold text-on-surface-variant uppercase tracking-tighter`}>Spending</Text>
              </View>
            </View>
          </View>

          <View style={tw`h-64 flex-row items-end justify-between px-2 gap-1`}>
            {chartData.length > 0 ? chartData.map(col => (
              <View key={col.m} style={tw`flex-1 flex-col items-center gap-2 h-full justify-end`}>
                <View style={tw`w-full flex-col-reverse h-[80%] gap-1`}>
                  <View style={[tw`bg-secondary-fixed-dim w-full rounded-t-sm overflow-hidden mb-1`, { height: `${col.sp}%` }]} />
                  <View style={[tw`bg-primary w-full rounded-t-lg overflow-hidden mb-1`, { height: `${col.s}%` }]} />
                </View>
                <Text style={tw`text-[10px] font-bold text-on-surface-variant uppercase`}>{col.m}</Text>
              </View>
            )) : <Text style={tw`text-center w-full mt-10 text-on-surface-variant`}>Loading Data...</Text>}
          </View>
        </View>
      </ScrollView>

      {/* BottomNavBar */}
      <View style={tw`absolute bottom-0 left-0 w-full flex-row justify-around items-center px-4 pb-8 pt-4 bg-surface-container-lowest border-t border-outline-variant border-opacity-20 z-50 rounded-t-3xl`}>
        <TouchableOpacity onPress={() => setCurrentScreen('dashboard')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="dashboard" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('transactions')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="receipt-long" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Transactions</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('budget')} style={tw`items-center justify-center bg-surface-container text-primary rounded-2xl px-5 py-2`}>
          <MaterialIcons name="account-balance-wallet" size={24} color={tw.color('primary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-primary`}>Budget</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('profile')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="person" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
