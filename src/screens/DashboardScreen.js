import React, { useState, useEffect } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, SafeAreaView, Alert } from 'react-native';
import tw from '../../tw';
import Svg, { Circle, LinearGradient, Stop, Defs } from 'react-native-svg';
// NOTE: we will install 'expo-vector-icons' or 'react-native-svg' in the package.json if needed
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions, addTransaction } from '../database';

export default function DashboardScreen({ setCurrentScreen }) {
  const [spent, setSpent] = useState(0);
  const [recentLogs, setRecentLogs] = useState([]);
  const budget = 100; // Hardcoded daily budget

  const loadData = async () => {
    const logs = await getTransactions();
    setRecentLogs(logs.slice(0, 3));
    
    const today = new Date().toDateString();
    let totalSpent = 0;
    logs.forEach(l => {
      if (new Date(l.date).toDateString() === today) totalSpent += l.amount;
    });
    setSpent(totalSpent);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddTransaction = async (type) => {
    if (type === 'Invoice') {
      await addTransaction('Client Invoice', 'Income', Math.floor(Math.random() * 500) + 100);
      Alert.alert('Invoice Created', 'A new invoice has been generated.');
    } else {
      await addTransaction('Payment Entry', 'Expense', Math.floor(Math.random() * 50) + 10);
      Alert.alert('Payment Recorded', 'Your payment entry was logged.');
    }
    loadData();
  };

  const percentage = Math.min((spent / budget) * 100, 100);
  const strokeDashoffset = 691 - (691 * (percentage / 100));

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

      <ScrollView contentContainerStyle={tw`px-6 pb-32 pt-4 bg-surface`}>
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
              <Text style={tw`text-xs uppercase font-semibold text-on-surface-variant`}>Daily Budget</Text>
              <Text style={tw`text-4xl font-extrabold tracking-tight mt-1 text-on-surface`}>${budget.toFixed(2)}</Text>
              <Text style={tw`text-[10px] uppercase text-primary font-bold mt-2`}>{percentage.toFixed(0)}% Spent</Text>
            </View>
          </View>

          <View style={tw`flex-row gap-8 mt-8 w-full justify-center`}>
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
            <TouchableOpacity>
              <Text style={tw`text-xs font-bold text-primary uppercase tracking-wider`}>View Details</Text>
            </TouchableOpacity>
          </View>

          <View style={tw`flex-row flex-wrap justify-between gap-y-4`}>
            {/* Dining Card */}
            <TouchableOpacity style={tw`w-[48%] bg-surface-container-lowest p-5 rounded-xl`}>
              <View style={tw`flex-row justify-between items-start mb-4`}>
                <View style={tw`w-10 h-10 bg-primary-container z-0 rounded-lg flex items-center justify-center opacity-20 absolute`} />
                <View style={tw`w-10 h-10 rounded-lg flex items-center justify-center`}>
                  <MaterialIcons name="restaurant" size={20} color={tw.color('primary')} />
                </View>
                <Text style={tw`text-[10px] font-black text-tertiary`}>-$24</Text>
              </View>
              <Text style={tw`font-bold text-sm text-on-surface`}>Dining</Text>
              <View style={tw`w-full bg-primary-fixed-dim bg-opacity-30 h-[6px] rounded-full mt-3 overflow-hidden`}>
                <View style={tw`bg-primary h-full rounded-full w-[75%]`} />
              </View>
            </TouchableOpacity>

            {/* Travel Card */}
            <TouchableOpacity style={tw`w-[48%] bg-surface-container-lowest p-5 rounded-xl`}>
              <View style={tw`flex-row justify-between items-start mb-4`}>
                <View style={tw`w-10 h-10 bg-secondary-container rounded-lg flex items-center justify-center opacity-30 absolute`} />
                <View style={tw`w-10 h-10 rounded-lg flex items-center justify-center`}>
                  <MaterialIcons name="commute" size={20} color={tw.color('secondary')} />
                </View>
                <Text style={tw`text-[10px] font-black text-on-surface-variant`}>-$12</Text>
              </View>
              <Text style={tw`font-bold text-sm text-on-surface`}>Travel</Text>
              <View style={tw`w-full bg-primary-fixed-dim bg-opacity-30 h-[6px] rounded-full mt-3 overflow-hidden`}>
                <View style={tw`bg-primary h-full rounded-full w-[40%]`} />
              </View>
            </TouchableOpacity>

            {/* Shopping Card */}
            <TouchableOpacity style={tw`w-full bg-surface-container-low p-6 rounded-xl flex-row items-center`}>
              <View style={tw`w-14 h-14 bg-surface-container-lowest rounded-full flex items-center justify-center mr-6`}>
                <MaterialIcons name="shopping-bag" size={24} color={tw.color('primary')} />
              </View>
              <View style={tw`flex-1`}>
                <View style={tw`flex-row justify-between items-center mb-1`}>
                  <Text style={tw`font-bold text-on-surface`}>Shopping</Text>
                  <Text style={tw`text-xs font-semibold text-on-surface-variant`}>$85.00 Left</Text>
                </View>
                <View style={tw`w-full bg-primary-fixed-dim bg-opacity-40 h-2 rounded-full overflow-hidden`}>
                  <View style={tw`bg-primary h-full rounded-full w-[15%]`} />
                </View>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={tw`flex-row gap-4 mb-8`}>
           <TouchableOpacity onPress={() => handleAddTransaction('Invoice')} style={tw`flex-1 flex-row justify-center items-center bg-primary py-3 rounded-xl shadow-sm`}>
             <MaterialIcons name="request-quote" size={20} color={tw.color('on-primary')} style={tw`mr-2`} />
             <Text style={tw`text-on-primary font-bold text-sm tracking-wide`}>New Invoice</Text>
           </TouchableOpacity>
           <TouchableOpacity onPress={() => handleAddTransaction('Payment')} style={tw`flex-1 flex-row justify-center items-center bg-surface-container-high py-3 rounded-xl shadow-sm`}>
             <MaterialIcons name="payment" size={20} color={tw.color('on-surface')} style={tw`mr-2`} />
             <Text style={tw`text-on-surface font-bold text-sm tracking-wide`}>Payment Entry</Text>
           </TouchableOpacity>
        </View>

        {/* Daily Log */}
        <View style={tw`mb-6`}>
          <Text style={tw`text-xl font-bold mb-6 text-on-surface`}>Recent Spend</Text>
          <View style={tw`gap-4`}>
            {recentLogs.map((log) => (
              <View key={log.id} style={tw`flex-row items-center justify-between p-2`}>
                <View style={tw`flex-row items-center`}>
                  <View style={tw`w-12 h-12 bg-surface-container-high rounded-full flex items-center justify-center mr-4`}>
                    <MaterialIcons name="local-cafe" size={24} color={tw.color('on-surface-variant')} />
                  </View>
                  <View>
                    <Text style={tw`font-bold text-sm text-on-surface`}>{log.title}</Text>
                    <Text style={tw`text-[11px] text-on-surface-variant`}>{log.category} • {new Date(log.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Text>
                  </View>
                </View>
                <Text style={tw`font-bold text-sm text-on-surface`}>-${log.amount.toFixed(2)}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity onPress={() => handleAddTransaction('Payment')} style={tw`absolute right-6 bottom-28 w-14 h-14 bg-primary rounded-full items-center justify-center z-50 shadow-lg`}>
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
    </SafeAreaView>
  );
}
