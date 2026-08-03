import React, { useState, useEffect } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, SafeAreaView, Dimensions } from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions } from '../database';

export default function ReportScreen({ setCurrentScreen }) {
  const [chartData, setChartData] = useState([]);
  const [totalSpent, setTotalSpent] = useState(0);

  useEffect(() => {
    async function loadStats() {
      const logs = await getTransactions();
      let spent = 0;
      const months = { JAN: 0, FEB: 0, MAR: 0, APR: 0, MAY: 0, JUN: 0, JUL: 0, AUG: 0, SEP: 0, OCT: 0, NOV: 0, DEC: 0 };
      
      logs.forEach(l => {
        spent += l.amount;
        const d = new Date(l.date);
        const m = d.toLocaleString('default', { month: 'short' }).toUpperCase();
        if (months[m] !== undefined) months[m] += l.amount;
      });
      
      setTotalSpent(spent);
      
      // Calculate heights relative to $100 spending budget logic for visual ease
      const normalizedData = Object.keys(months).slice(0, 6).map(m => ({
        m,
        sp: Math.min((months[m] / 100) * 100, 100) || 5, // fallback for empty visual
        s: 100 - (Math.min((months[m] / 100) * 100, 100) || 5)
      }));
      setChartData(normalizedData);
    }
    loadStats();
  }, []);
  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      {/* TopAppBar */}
      <View style={tw`flex-row items-center justify-between px-6 py-4 w-full bg-surface z-50`}>
        <View style={tw`flex-row items-center gap-3`}>
          <View style={tw`w-10 h-10 rounded-full overflow-hidden`}>
            {/* Using a solid color for mock avatar */}
            <View style={tw`w-full h-full bg-primary-container`} />
          </View>
          <Text style={tw`font-bold text-lg tracking-tight text-primary`}>Naturalist Finance</Text>
        </View>
        <TouchableOpacity style={tw`w-10 h-10 flex items-center justify-center rounded-full`}>
          <MaterialIcons name="notifications" size={24} color={tw.color('on-surface-variant')} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={tw`px-6 pt-6 pb-32 max-w-5xl mx-auto`}>
        {/* Hero Section */}
        <View style={tw`mb-12`}>
          <View style={tw`flex-col gap-4`}>
            <View style={tw`gap-1`}>
              <Text style={tw`text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]`}>Fiscal Year 2024</Text>
              <Text style={tw`font-extrabold text-5xl text-on-surface tracking-tighter`}>${totalSpent.toFixed(2)}</Text>
              <Text style={tw`text-on-surface-variant text-sm`}>Total Expenditures</Text>
            </View>
            <View style={tw`flex-row gap-2 mt-4`}>
              <TouchableOpacity style={tw`bg-surface-container-low px-4 py-3 rounded-full justify-center items-center`}>
                <Text style={tw`text-[11px] font-bold uppercase tracking-wider text-on-surface-variant`}>Export PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity style={tw`bg-primary px-6 py-3 rounded-full justify-center items-center shadow-lg`}>
                <Text style={tw`text-[11px] font-bold uppercase tracking-wider text-on-primary`}>Analyze Trends</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Bento Grid Summaries */}
        <View style={tw`gap-6 mb-12 flex-col`}>
          <View style={tw`bg-surface-container-lowest p-8 rounded-xl flex-col justify-between h-48 relative overflow-hidden`}>
            <View>
              <Text style={tw`text-primary font-bold uppercase tracking-wider text-[11px] mb-1`}>Total Saved</Text>
              <Text style={tw`font-bold text-3xl text-on-surface`}>$32,140</Text>
            </View>
            <View style={tw`flex-row items-center gap-2`}>
              <Text style={tw`text-primary font-bold text-sm`}>+12.4%</Text>
              <Text style={tw`text-on-surface-variant text-xs font-medium`}>vs last year</Text>
            </View>
          </View>

          <View style={tw`bg-surface-container-low p-8 rounded-xl flex-col justify-between h-48`}>
            <View>
              <Text style={tw`text-on-surface-variant font-bold uppercase tracking-wider text-[11px] mb-1`}>Peak Outflow</Text>
              <Text style={tw`font-bold text-3xl text-on-surface`}>December</Text>
            </View>
            <View style={tw`flex-col`}>
              <Text style={tw`text-on-surface font-bold text-sm`}>$8,420.00</Text>
              <Text style={tw`text-on-surface-variant text-xs`}>Holiday & Travel focus</Text>
            </View>
          </View>

          <View style={tw`bg-surface-container-lowest p-8 rounded-xl flex-col justify-between h-48`}>
            <View>
              <Text style={tw`text-on-surface-variant font-bold uppercase tracking-wider text-[11px] mb-1`}>Top Velocity Category</Text>
              <View style={tw`flex-row items-center gap-2 mt-2`}>
                <View style={tw`w-8 h-8 rounded-full bg-primary bg-opacity-10 flex items-center justify-center`}>
                  <MaterialIcons name="local-cafe" size={18} color={tw.color('primary')} />
                </View>
                <Text style={tw`font-bold text-2xl text-on-surface`}>Lifestyle</Text>
              </View>
            </View>
            <View>
              <View style={tw`h-2 w-full bg-primary-fixed-dim bg-opacity-30 rounded-full overflow-hidden`}>
                <View style={tw`h-full bg-primary w-2/3`} />
              </View>
              <Text style={tw`text-[10px] uppercase font-bold text-on-surface-variant mt-2 tracking-widest`}>68% OF TRANSACTIONS</Text>
            </View>
          </View>
        </View>

        {/* Main Data Visualization: Yearly Chart */}
        <View style={tw`bg-surface-container-lowest rounded-2xl p-6 mb-12`}>
          <View style={tw`flex-col mb-10`}>
            <View style={tw`gap-1 mb-4`}>
              <Text style={tw`font-bold text-xl text-on-surface`}>Spending vs Savings Overview</Text>
              <Text style={tw`text-on-surface-variant text-sm`}>Monthly performance distribution.</Text>
            </View>
            <View style={tw`flex-row items-center gap-6`}>
              <View style={tw`flex-row items-center gap-2`}>
                <View style={tw`w-3 h-3 rounded-full bg-primary`} />
                <Text style={tw`text-xs font-semibold text-on-surface-variant uppercase tracking-tighter`}>Savings</Text>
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
                <View style={[tw`w-full flex-col-reverse h-[80%] gap-1`]}>
                  <View style={[{ height: `${col.sp}%` }, tw`bg-secondary-fixed-dim w-full rounded-t-sm overflow-hidden mb-1`]} />
                  <View style={[{ height: `${col.s}%` }, tw`bg-primary w-full rounded-t-lg overflow-hidden mb-1`]} />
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
