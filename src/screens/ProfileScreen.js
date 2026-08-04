import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { getTransactions, getSetting, setSetting, getSyncMeta } from '../database';
import { loadSession } from '../auth';
import { syncNow, onSyncComplete } from '../sync';

export default function ProfileScreen({ setCurrentScreen, onLogout }) {
  const [user, setUser] = useState(null);
  const [weekData, setWeekData] = useState([0, 0, 0, 0]);
  const [monthlyNet, setMonthlyNet] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [goal, setGoal] = useState(4500);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [lastSync, setLastSync] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const loadStats = useCallback(async () => {
    const session = await loadSession();
    setUser(session?.user || null);
    const logs = await getTransactions();
    const g = parseFloat(await getSetting('savings_goal', '4500')) || 4500;
    setGoal(g);
    const ls = await getSyncMeta('last_synced_at', null);
    setLastSync(ls);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const weeks = [0, 0, 0, 0];
    let monthNet = 0;
    let allTimeSaved = 0;

    logs.forEach(l => {
      const delta = l.type === 'income' ? l.amount : -l.amount;
      allTimeSaved += delta;
      const d = new Date(l.date);
      if (d >= monthStart && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        monthNet += delta;
        const week = Math.min(Math.floor((d.getDate() - 1) / 7), 3);
        weeks[week] += delta;
      }
    });

    setWeekData(weeks);
    setMonthlyNet(monthNet);
    setTotalSaved(Math.max(allTimeSaved, 0));
  }, []);

  useEffect(() => {
    loadStats();
    syncNow();
    const unsubscribe = onSyncComplete(loadStats);
    return unsubscribe;
  }, [loadStats]);

  const openGoalModal = () => {
    setGoalInput(String(goal));
    setGoalModalVisible(true);
  };

  const saveGoal = async () => {
    const parsed = parseFloat(goalInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid Goal', 'Please enter a positive amount.');
      return;
    }
    await setSetting('savings_goal', parsed);
    setGoal(parsed);
    setGoalModalVisible(false);
  };

  const handleSync = async () => {
    setSyncing(true);
    const res = await syncNow();
    if (res.status === 'synced') setLastSync(res.serverTime);
    setSyncing(false);
    Alert.alert(
      res.status === 'synced' ? 'Sync Complete' : 'Offline',
      res.status === 'synced'
        ? 'Your data is up to date with the server.'
        : 'Could not reach the server. Your changes are saved locally and will sync when you are back online.',
    );
    loadStats();
  };

  const progressPct = Math.min((monthlyNet / goal) * 100, 100);
  const remaining = Math.max(goal - monthlyNet, 0);
  const maxWeek = Math.max(...weekData.map(Math.abs), goal / 4, 1);

  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      {/* TopAppBar */}
      <View style={tw`flex-row items-center justify-between px-6 py-4 w-full bg-surface/80 z-50`}>
        <Text style={tw`text-xl font-extrabold text-primary tracking-tighter font-headline`}>Naturalist Finance</Text>
        <View style={tw`flex-row items-center gap-4`}>
          <TouchableOpacity style={tw`p-2 rounded-full`}>
            <MaterialIcons name="notifications" size={24} color={tw.color('on-surface-variant')} />
          </TouchableOpacity>
          <View style={tw`w-10 h-10 rounded-full overflow-hidden border-2 border-primary-container`}>
            <Image
              style={tw`w-full h-full`}
              source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAdlYZn8_9nNlycVtjlMrAnZv1gRtjw5t8JGwVkc5J88_7hRMGetrqX9rGC8LwWEPVSfa1rSelpXUrsA1pxzXDmE9P8HwDZqYmsY4EHc4i01VCd0idwUycwhjatQIfDngMtrvjobVWMiO3aGKU2wCWF0QShHBwAABTK5PcJjOf5N7xL_ingUlvDQSgXFsSxttjtsIwPTg3HKGY2hkd0iXD-E3C10nggYJ6QrVOSZt9ronLQGgXYnT38RF_r1P130z7io-eTTQNTVvqQ' }}
            />
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={tw`px-6 pt-4 pb-32 max-w-5xl mx-auto gap-8`}>
        {/* User Profile Hero Section */}
        <View style={tw`relative flex-col items-center justify-between bg-surface-container-low p-8 rounded-xl overflow-hidden`}>
          <View style={tw`z-10 flex-row items-center gap-6 w-full mb-6`}>
            <View style={tw`w-24 h-24 rounded-xl overflow-hidden shadow-xl`}>
              <Image
                style={tw`w-full h-full`}
                source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuASP2Ekel4mFr8fZj_SfKteJtMExLdv1tYwDLE8zxRRFOPhk_DTEFbUzMWxhnxUkTbf88aO49rrLpkWVi4OYO7FLJCRttN8ZVT3vgrxyzIHJypMdQ_ZQem4weQpsYwGq_XLib90j-HKAaxgBA9_zFw07quhvn_9Ou_oh1ZGqdbI-JfCjIViGb035Vx_QVTGnfuzFO1Zu8KCREViDg-Sjw5BRs27ZcJJvJCYUxwu5dM8W6CHzscFpgM0C8FZcUVWVf94QcPlWZZ7zc5p' }}
              />
            </View>
            <View>
              <Text style={tw`text-3xl font-extrabold text-on-surface tracking-tight`}>{user?.name || 'Naturalist User'}</Text>
              <Text style={tw`text-on-surface-variant text-lg`}>{user?.email || ''}</Text>
              <View style={tw`mt-3 flex-row items-center gap-2 flex-wrap`}>
                <View style={tw`bg-primary bg-opacity-10 px-3 py-1 rounded-full`}>
                  <Text style={tw`text-primary text-xs font-bold tracking-widest uppercase`}>Synced Member</Text>
                </View>
                <View style={tw`bg-secondary-container bg-opacity-50 px-3 py-1 rounded-full`}>
                  <Text style={tw`text-on-secondary-container text-xs font-bold tracking-widest uppercase`}>Investor</Text>
                </View>
              </View>
            </View>
          </View>
          <TouchableOpacity style={tw`z-10 bg-primary px-8 py-3 rounded-full shadow-lg w-full items-center`}>
            <Text style={tw`text-on-primary font-semibold`}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Bento Grid Layout - Monthly Savings Goal */}
        <View style={tw`bg-surface-container-lowest p-8 rounded-xl border border-outline-variant border-opacity-10 mt-6`}>
          <View style={tw`flex-row items-center justify-between mb-8`}>
            <View>
              <Text style={tw`font-bold text-xl text-on-surface`}>Monthly Savings Goal</Text>
              <Text style={tw`text-on-surface-variant text-sm`}>Target: ${goal.toFixed(2)}</Text>
              <Text style={tw`text-on-surface-variant text-xs mt-1`}>All-time saved: ${totalSaved.toFixed(2)}</Text>
            </View>
            <View style={tw`items-end`}>
              <Text style={tw`text-3xl font-extrabold text-primary`}>${Math.max(monthlyNet, 0).toFixed(2)}</Text>
              <Text style={tw`text-primary-container font-bold text-xs uppercase tracking-tighter`}>{progressPct.toFixed(0)}% Achieved</Text>
            </View>
          </View>

          {/* Weekly Savings Bars */}
          <View style={tw`flex-row items-end justify-between h-48 gap-3`}>
            {weekData.map((value, i) => {
              const pct = value > 0 ? Math.min((value / maxWeek) * 100, 100) : 0;
              return (
                <View key={i} style={tw`flex-1 flex-col items-center gap-3 h-full justify-end`}>
                  {pct > 0 ? (
                    <View style={tw`w-full bg-surface-container-low rounded-t-lg h-full relative overflow-hidden`}>
                      <View style={[tw`absolute bottom-0 w-full bg-primary h-full rounded-t-lg`, { height: `${pct}%` }]} />
                    </View>
                  ) : (
                    <View style={tw`w-full bg-surface-container-low rounded-t-lg h-full relative`}>
                      <View style={tw`absolute bottom-0 w-full border-t-2 border-dashed border-outline-variant h-full`} />
                    </View>
                  )}
                  <Text style={tw`text-[10px] font-bold text-on-surface-variant uppercase`}>Wk {i+1}</Text>
                </View>
              );
            })}
          </View>

          {/* Ribbon Progress Bar */}
          <View style={tw`mt-8 gap-2`}>
            <View style={tw`flex-row justify-between`}>
              <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant`}>Progress to Milestone</Text>
              <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant`}>${remaining.toFixed(2)} to go</Text>
            </View>
            <View style={tw`h-3 w-full bg-primary-fixed-dim bg-opacity-30 rounded-full overflow-hidden`}>
              <View style={[tw`h-full bg-primary rounded-full`, { width: `${progressPct}%` }]} />
            </View>
          </View>

          <TouchableOpacity onPress={openGoalModal} style={tw`mt-6 flex-row items-center justify-center py-3 rounded-xl bg-surface-container-low`}>
            <MaterialIcons name="edit" size={18} color={tw.color('primary')} style={tw`mr-2`} />
            <Text style={tw`font-bold text-primary`}>Edit Goal</Text>
          </TouchableOpacity>
        </View>

        {/* Data Sync */}
        <View style={tw`bg-surface-container-lowest p-6 rounded-xl border border-outline-variant border-opacity-10 mt-6`}>
          <View style={tw`flex-row items-center justify-between mb-4`}>
            <View style={tw`flex-row items-center gap-3`}>
              <View style={tw`w-10 h-10 rounded-xl bg-primary-container bg-opacity-30 items-center justify-center`}>
                <MaterialIcons name="cloud-sync" size={20} color={tw.color('primary')} />
              </View>
              <View>
                <Text style={tw`font-bold text-on-surface`}>Data Sync</Text>
                <Text style={tw`text-xs text-on-surface-variant`}>
                  Last synced: {lastSync ? new Date(lastSync).toLocaleString() : 'Never'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleSync} disabled={syncing} style={tw`bg-primary px-4 py-2 rounded-full`}>
              <Text style={tw`text-on-primary text-xs font-bold uppercase tracking-wider`}>
                {syncing ? 'Syncing...' : 'Sync Now'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={tw`text-xs text-on-surface-variant`}>
            Works offline. Your transactions and budget sync to your account when you are back online.
          </Text>
        </View>

        {/* Quick Links / Settings */}
        <View style={tw`flex-col gap-4 mt-6`}>
          <Text style={tw`text-lg font-bold text-on-surface px-2`}>Account Settings</Text>
          {[
            { icon: 'payments', title: 'Payment Methods', sub: '2 cards connected' },
            { icon: 'notifications-active', title: 'Notifications', sub: 'Alerts & Weekly Reports' },
            { icon: 'verified-user', title: 'Security', sub: 'FaceID & 2FA Active' }
          ].map((item, i) => (
            <TouchableOpacity key={i} style={tw`flex-row items-center justify-between p-5 bg-surface-container-low rounded-xl`}>
              <View style={tw`flex-row items-center gap-4`}>
                <View style={tw`w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm`}>
                  <MaterialIcons name={item.icon} size={24} color={tw.color('primary')} />
                </View>
                <View>
                  <Text style={tw`font-bold text-on-surface`}>{item.title}</Text>
                  <Text style={tw`text-xs text-on-surface-variant`}>{item.sub}</Text>
                </View>
              </View>
              <MaterialIcons name="chevron-right" size={24} color={tw.color('outline')} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity onPress={onLogout} style={tw`flex-row items-center justify-center py-4 rounded-xl bg-error-container mt-6`}>
          <MaterialIcons name="logout" size={18} color={tw.color('on-error-container')} style={tw`mr-2`} />
          <Text style={tw`font-bold text-on-error-container`}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Goal Modal */}
      <Modal visible={goalModalVisible} transparent animationType="fade" onRequestClose={() => setGoalModalVisible(false)}>
        <View style={tw`flex-1 bg-black bg-opacity-40 items-center justify-center px-8`}>
          <View style={tw`bg-surface rounded-2xl p-6 w-full max-w-sm`}>
            <Text style={tw`text-xl font-extrabold text-on-surface mb-4`}>Monthly Savings Goal</Text>
            <View style={tw`flex-row items-center bg-surface-container-low rounded-xl px-4 border border-outline-variant border-opacity-20 mb-5`}>
              <Text style={tw`text-lg font-bold text-on-surface-variant mr-2`}>$</Text>
              <TextInput
                value={goalInput}
                onChangeText={setGoalInput}
                keyboardType="decimal-pad"
                placeholder="4500"
                placeholderTextColor={tw.color('on-surface-variant')}
                style={tw`flex-1 py-4 text-on-surface text-lg font-bold`}
              />
            </View>
            <TouchableOpacity onPress={saveGoal} style={tw`bg-primary py-4 rounded-xl items-center shadow-lg`}>
              <Text style={tw`text-on-primary font-bold`}>Save Goal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
        <TouchableOpacity onPress={() => setCurrentScreen('budget')} style={tw`items-center justify-center px-5 py-2`}>
          <MaterialIcons name="account-balance-wallet" size={24} color={tw.color('secondary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-secondary`}>Budget</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCurrentScreen('profile')} style={tw`items-center justify-center bg-surface-container text-primary rounded-2xl px-5 py-2`}>
          <MaterialIcons name="person" size={24} color={tw.color('primary')} />
          <Text style={tw`text-[11px] font-medium tracking-wide uppercase mt-1 text-primary`}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
