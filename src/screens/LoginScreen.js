import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, SafeAreaView,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { api } from '../api';
import { saveSession } from '../auth';

export default function LoginScreen({ onAuthenticated, onSwitch, onOffline }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      await saveSession(data);
      onAuthenticated(data);
    } catch (e) {
      setError(e.message || 'Unable to sign in. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={tw`flex-1 bg-surface`}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={tw`flex-1`}
      >
        <ScrollView contentContainerStyle={tw`flex-grow justify-center px-6 py-10 max-w-md w-full mx-auto`} keyboardShouldPersistTaps="handled">
          <View style={tw`items-center mb-10`}>
            <View style={tw`w-20 h-20 bg-primary bg-opacity-10 rounded-full items-center justify-center mb-4`}>
              <MaterialIcons name="account-balance-wallet" size={40} color={tw.color('primary')} />
            </View>
            <Text style={tw`text-3xl font-extrabold text-on-surface font-headline`}>Welcome Back</Text>
            <Text style={tw`text-on-surface-variant mt-2 text-center`}>
              Sign in to sync your finances across devices.
            </Text>
          </View>

          {error ? (
            <View style={tw`bg-error-container rounded-xl px-4 py-3 mb-4 flex-row items-center`}>
              <MaterialIcons name="error-outline" size={18} color={tw.color('on-error-container')} style={tw`mr-2`} />
              <Text style={tw`text-on-error-container flex-1 text-sm`}>{error}</Text>
            </View>
          ) : null}

          <View style={tw`bg-surface-container-low rounded-2xl px-4 mb-4 flex-row items-center border border-outline-variant border-opacity-20`}>
            <MaterialIcons name="mail-outline" size={20} color={tw.color('on-surface-variant')} style={tw`mr-3`} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={tw.color('on-surface-variant')}
              autoCapitalize="none"
              keyboardType="email-address"
              style={tw`flex-1 py-4 text-on-surface`}
            />
          </View>

          <View style={tw`bg-surface-container-low rounded-2xl px-4 mb-6 flex-row items-center border border-outline-variant border-opacity-20`}>
            <MaterialIcons name="lock-outline" size={20} color={tw.color('on-surface-variant')} style={tw`mr-3`} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={tw.color('on-surface-variant')}
              secureTextEntry
              style={tw`flex-1 py-4 text-on-surface`}
            />
          </View>

          <TouchableOpacity
            onPress={handleLogin}
            disabled={loading}
            style={tw`bg-primary py-4 rounded-2xl items-center shadow-lg flex-row justify-center`}
          >
            {loading ? (
              <ActivityIndicator color={tw.color('on-primary')} />
            ) : (
              <Text style={tw`text-on-primary font-bold text-base`}>Sign In</Text>
            )}
          </TouchableOpacity>

          <View style={tw`flex-row items-center justify-center gap-2 mt-8`}>
            <Text style={tw`text-on-surface-variant`}>No account?</Text>
            <TouchableOpacity onPress={onSwitch}>
              <Text style={tw`text-primary font-bold`}>Create one</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onOffline} style={tw`items-center mt-6`}>
            <Text style={tw`text-on-surface-variant text-sm underline`}>Continue offline for now</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
