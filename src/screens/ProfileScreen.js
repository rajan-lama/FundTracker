import React from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, SafeAreaView, Dimensions } from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';

export default function ProfileScreen({ setCurrentScreen }) {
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
              <Text style={tw`text-3xl font-extrabold text-on-surface tracking-tight`}>Alex Rivers</Text>
              <Text style={tw`text-on-surface-variant text-lg`}>alex.rivers@emeraldledger.io</Text>
              <View style={tw`mt-3 flex-row items-center gap-2 flex-wrap`}>
                <View style={tw`bg-primary bg-opacity-10 px-3 py-1 rounded-full`}>
                  <Text style={tw`text-primary text-xs font-bold tracking-widest uppercase`}>Premium Member</Text>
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
              <Text style={tw`text-on-surface-variant text-sm`}>Target: $4,500.00</Text>
            </View>
            <View style={tw`items-end`}>
              <Text style={tw`text-3xl font-extrabold text-primary`}>$3,820</Text>
              <Text style={tw`text-primary-container font-bold text-xs uppercase tracking-tighter`}>85% Achieved</Text>
            </View>
          </View>
          
          {/* Custom Data Visualization */}
          <View style={tw`flex-row items-end justify-between h-48 gap-3`}>
            {[30, 55, 85, 0].map((height, i) => (
              <View key={i} style={tw`flex-1 flex-col items-center gap-3 h-full justify-end`}>
                {height > 0 ? (
                  <View style={tw`w-full bg-surface-container-low rounded-t-lg h-[${height}%] relative overflow-hidden`}>
                    <View style={tw`absolute bottom-0 w-full ${i === 2 ? 'bg-primary' : 'bg-primary-container'} h-full rounded-t-lg`} />
                  </View>
                ) : (
                  <View style={tw`w-full bg-surface-container-low rounded-t-lg h-full relative`}>
                    <View style={tw`absolute bottom-0 w-full border-t-2 border-dashed border-outline-variant h-full`} />
                  </View>
                )}
                <Text style={tw`text-[10px] font-bold ${i === 2 ? 'text-primary' : 'text-on-surface-variant'} uppercase`}>Wk {i+1}</Text>
              </View>
            ))}
          </View>

          {/* Ribbon Progress Bar */}
          <View style={tw`mt-8 gap-2`}>
            <View style={tw`flex-row justify-between`}>
              <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant`}>Progress to Milestone</Text>
              <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant`}>$680 to go</Text>
            </View>
            <View style={tw`h-3 w-full bg-primary-fixed-dim bg-opacity-30 rounded-full overflow-hidden`}>
              <View style={tw`h-full w-[85%] bg-primary rounded-full`} />
            </View>
          </View>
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
