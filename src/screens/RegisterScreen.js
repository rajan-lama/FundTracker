import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, SafeAreaView,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { api } from '../api';
import { saveSession } from '../auth';

export default function RegisterScreen({ onAuthenticated, onSwitch }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api('/auth/register', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), password },
      });
      await saveSession(data);
      onAuthenticated(data);
    } catch (e) {
      setError(e.message || 'Unable to create an account. Check your connection.');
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
            <Text style={tw`text-3xl font-extrabold text-on-surface font-headline`}>Create Account</Text>
            <Text style={tw`text-on-surface-variant mt-2 text-center`}>
              Your data stays encrypted and synced across devices.
            </Text>
          </View>

          {error ? (
            <View style={tw`bg-error-container rounded-xl px-4 py-3 mb-4 flex-row items-center`}>
              <MaterialIcons name="error-outline" size={18} color={tw.color('on-error-container')} style={tw`mr-2`} />
              <Text style={tw`text-on-error-container flex-1 text-sm`}>{error}</Text>
            </View>
          ) : null}

          {[
            { icon: 'person-outline', value: name, set: setName, placeholder: 'Full name' },
            { icon: 'mail-outline', value: email, set: setEmail, placeholder: 'Email', keyboard: 'email-address', autoCap: 'none' },
            { icon: 'lock-outline', value: password, set: setPassword, placeholder: 'Password (min 6 chars)', secure: true },
            { icon: 'lock-outline', value: confirm, set: setConfirm, placeholder: 'Confirm password', secure: true },
          ].map((field, i) => (
            <View
              key={i}
              style={tw`bg-surface-container-low rounded-2xl px-4 mb-4 flex-row items-center border border-outline-variant border-opacity-20`}
            >
              <MaterialIcons name={field.icon} size={20} color={tw.color('on-surface-variant')} style={tw`mr-3`} />
              <TextInput
                value={field.value}
                onChangeText={field.set}
                placeholder={field.placeholder}
                placeholderTextColor={tw.color('on-surface-variant')}
                secureTextEntry={field.secure}
                autoCapitalize={field.autoCap || 'words'}
                keyboardType={field.keyboard}
                style={tw`flex-1 py-4 text-on-surface`}
              />
            </View>
          ))}

          <TouchableOpacity
            onPress={handleRegister}
            disabled={loading}
            style={tw`bg-primary py-4 rounded-2xl items-center shadow-lg flex-row justify-center mt-2`}
          >
            {loading ? (
              <ActivityIndicator color={tw.color('on-primary')} />
            ) : (
              <Text style={tw`text-on-primary font-bold text-base`}>Create Account</Text>
            )}
          </TouchableOpacity>

          <View style={tw`flex-row items-center justify-center gap-2 mt-8`}>
            <Text style={tw`text-on-surface-variant`}>Already have an account?</Text>
            <TouchableOpacity onPress={onSwitch}>
              <Text style={tw`text-primary font-bold`}>Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
