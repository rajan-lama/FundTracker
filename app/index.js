import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import DashboardScreen from '../src/screens/DashboardScreen';
import TransactionsScreen from '../src/screens/TransactionsScreen';
import ProfileScreen from '../src/screens/ProfileScreen';
import ReportScreen from '../src/screens/ReportScreen';
import LoginScreen from '../src/screens/LoginScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import { initDB } from '../src/database';
import { loadSession, saveSession, clearSession, sessionUsable } from '../src/auth';
import { syncNow } from '../src/sync';
import tw from '../tw';
import { MaterialIcons } from '@expo/vector-icons';

export default function AppIndex() {
  const [currentScreen, setCurrentScreen] = useState('dashboard');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');

  useEffect(() => {
    async function setupApp() {
      await initDB();
      let saved = await loadSession();
      // Migrate away from sessions created by the old sync server (no JWT).
      if (saved && !sessionUsable(saved)) {
        await clearSession();
        saved = null;
      }
      setSession(saved);
      authenticate();
    }
    setupApp();
  }, []);

  const authenticate = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        // Fallback for missing hardware (like Web)
        setIsUnlocked(true);
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to access Naturalist Finance',
        fallbackLabel: 'Use Passcode',
      });

      if (result.success) {
        setIsUnlocked(true);
        setHasError(false);
      } else {
        setHasError(true);
      }
    } catch (e) {
      console.warn('Biometric auth failed', e);
      setIsUnlocked(true); // Fallback
    }
  };

  const handleAuthenticated = (s) => {
    setSession(s);
    syncNow(); // fire-and-forget: push local changes to the server
  };

  const handleLogout = async () => {
    await clearSession();
    setSession(null);
    setAuthMode('login');
  };

  if (!isUnlocked) {
    return (
      <View style={tw`flex-1 bg-surface items-center justify-center p-6`}>
        <View style={tw`w-24 h-24 bg-primary bg-opacity-10 rounded-full items-center justify-center mb-6`}>
          <MaterialIcons name="lock" size={48} color={tw.color('primary')} />
        </View>
        <Text style={tw`text-2xl font-extrabold text-on-surface mb-2 font-headline`}>App Locked</Text>
        <Text style={tw`text-on-surface-variant text-center mb-8`}>
          {hasError ? 'Authentication failed. Please try again.' : 'Use FaceID or TouchID to unlock your financial data.'}
        </Text>
        <TouchableOpacity onPress={authenticate} style={tw`bg-primary px-8 py-4 rounded-full shadow-lg flex-row items-center`}>
          <MaterialIcons name="fingerprint" size={24} color={tw.color('on-primary')} style={tw`mr-2`} />
          <Text style={tw`text-on-primary font-bold tracking-widest uppercase`}>Unlock</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!session) {
    return authMode === 'register' ? (
      <RegisterScreen
        onAuthenticated={handleAuthenticated}
        onSwitch={() => setAuthMode('login')}
      />
    ) : (
      <LoginScreen
        onAuthenticated={handleAuthenticated}
        onSwitch={() => setAuthMode('register')}
        onOffline={async () => {
          const offline = { offline: true };
          await saveSession(offline);
          setSession(offline);
        }}
      />
    );
  }

  let ScreenComponent;
  switch (currentScreen) {
    case 'dashboard': ScreenComponent = DashboardScreen; break;
    case 'transactions': ScreenComponent = TransactionsScreen; break;
    case 'budget': ScreenComponent = ReportScreen; break;
    case 'profile': ScreenComponent = ProfileScreen; break;
    default: ScreenComponent = DashboardScreen;
  }

  return (
    <View style={tw`flex-1`}>
      <ScreenComponent setCurrentScreen={setCurrentScreen} onLogout={handleLogout} />
    </View>
  );
}
