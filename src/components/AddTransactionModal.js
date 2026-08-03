import React, { useEffect, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import tw from '../../tw';
import { MaterialIcons } from '@expo/vector-icons';
import { addTransaction, updateTransaction, deleteTransaction, getCategoriesByType } from '../database';
import { CATEGORIES } from '../categories';

export default function AddTransactionModal({ visible, transaction, initialType, onClose, onSaved }) {
  const isEdit = !!transaction;
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Other');
  const [type, setType] = useState('expense');
  const [categoryOptions, setCategoryOptions] = useState([]);

  const upperType = type === 'income' ? 'INCOME' : 'EXPENSE';

  useEffect(() => {
    if (!visible) return;
    const initial = transaction?.type || initialType || 'expense';
    setTitle(transaction?.title || '');
    setAmount(transaction ? String(transaction.amount) : '');
    setType(initial);
    setCategory(transaction?.category || '');
    loadCategoryOptions(initial);
  }, [visible, transaction, initialType]);

  const loadCategoryOptions = async (forType) => {
    const upper = forType === 'income' ? 'INCOME' : 'EXPENSE';
    let fromDb = await getCategoriesByType(upper).catch(() => []);
    if (!fromDb.length) {
      fromDb = CATEGORIES.filter((c) => c.type === upper).map((c) => ({
        name: c.name,
        icon: c.icon,
        color: c.color,
      }));
    }
    setCategoryOptions(fromDb);
    setCategory((prev) => {
      if (prev && fromDb.some((c) => c.name === prev)) return prev;
      return fromDb[0]?.name || 'Other';
    });
  };

  const switchType = (next) => {
    setType(next);
    setCategory('');
    loadCategoryOptions(next);
  };

  const handleSave = async () => {
    const parsed = parseFloat(amount);
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please enter a title.');
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a positive amount.');
      return;
    }
    const chosen = category || categoryOptions[0]?.name || 'Other';
    if (isEdit) {
      await updateTransaction(transaction.id, title.trim(), chosen, parsed, type);
    } else {
      await addTransaction(title.trim(), chosen, parsed, type);
    }
    onSaved?.();
    onClose?.();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Transaction',
      `Delete "${transaction?.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteTransaction(transaction.id);
            onSaved?.();
            onClose?.();
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={tw`flex-1 justify-end`}
      >
        <TouchableOpacity style={tw`flex-1 bg-black bg-opacity-40`} onPress={onClose} />
        <View style={tw`bg-surface rounded-t-3xl p-6 pb-10 max-h-[80%]`}>
          <View style={tw`w-12 h-1 bg-outline-variant rounded-full self-center mb-5`} />
          <View style={tw`flex-row items-center justify-between mb-6`}>
            <Text style={tw`text-xl font-extrabold text-on-surface`}>
              {isEdit ? 'Edit Transaction' : 'Add Transaction'}
            </Text>
            <TouchableOpacity onPress={onClose} style={tw`p-2 rounded-full bg-surface-container-low`}>
              <MaterialIcons name="close" size={22} color={tw.color('on-surface-variant')} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Type toggle */}
            <View style={tw`flex-row bg-surface-container-low rounded-full p-1 mb-5`}>
              <TouchableOpacity
                onPress={() => switchType('expense')}
                style={[tw`flex-1 py-3 rounded-full items-center`, type === 'expense' && tw`bg-primary`]}
              >
                <Text style={[tw`font-bold text-sm`, type === 'expense' ? tw`text-on-primary` : tw`text-on-surface-variant`]}>
                  Expense
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => switchType('income')}
                style={[tw`flex-1 py-3 rounded-full items-center`, type === 'income' && tw`bg-primary`]}
              >
                <Text style={[tw`font-bold text-sm`, type === 'income' ? tw`text-on-primary` : tw`text-on-surface-variant`]}>
                  Income
                </Text>
              </TouchableOpacity>
            </View>

            {/* Title */}
            <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2`}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Groceries, Salary"
              placeholderTextColor={tw.color('on-surface-variant')}
              style={tw`bg-surface-container-low rounded-xl px-4 py-4 text-on-surface mb-5 border border-outline-variant border-opacity-20`}
            />

            {/* Amount */}
            <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2`}>Amount</Text>
            <View style={tw`flex-row items-center bg-surface-container-low rounded-xl px-4 border border-outline-variant border-opacity-20 mb-5`}>
              <Text style={tw`text-lg font-bold text-on-surface-variant mr-2`}>$</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                placeholderTextColor={tw.color('on-surface-variant')}
                keyboardType="decimal-pad"
                style={tw`flex-1 py-4 text-on-surface text-lg font-bold`}
              />
            </View>

            {/* Category chips */}
            <Text style={tw`text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2`}>Category</Text>
            <View style={tw`flex-row flex-wrap gap-2 mb-8`}>
              {categoryOptions.map((c) => {
                const active = category === c.name;
                return (
                  <TouchableOpacity
                    key={c.name}
                    onPress={() => setCategory(c.name)}
                    style={[tw`flex-row items-center px-4 py-2 rounded-full border`,
                      active ? tw`bg-primary border-primary` : tw`bg-surface-container-low border-outline-variant border-opacity-30`]}
                  >
                    <MaterialIcons name={c.icon || 'category'} size={16} color={active ? tw.color('on-primary') : tw.color('on-surface-variant')} style={tw`mr-2`} />
                    <Text style={[tw`text-xs font-bold`, active ? tw`text-on-primary` : tw`text-on-surface-variant`]}>{c.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isEdit && (
              <TouchableOpacity onPress={handleDelete} style={tw`flex-row items-center justify-center py-3 rounded-xl bg-error-container mb-4`}>
                <MaterialIcons name="delete" size={18} color={tw.color('on-error-container')} style={tw`mr-2`} />
                <Text style={tw`font-bold text-on-error-container`}>Delete Transaction</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={handleSave} style={tw`bg-primary py-4 rounded-xl items-center shadow-lg`}>
              <Text style={tw`text-on-primary font-bold text-base`}>{isEdit ? 'Save Changes' : 'Add Transaction'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
