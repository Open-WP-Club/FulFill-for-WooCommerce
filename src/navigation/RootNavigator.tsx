import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {LoginScreen} from '../screens/auth/LoginScreen';
import {TabNavigator} from './TabNavigator';
import {useAuthStore} from '../stores/authStore';
import type {RootStackParamList} from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const siteUrl = useAuthStore(s => s.siteUrl);
  const consumerKey = useAuthStore(s => s.consumerKey);

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {isAuthenticated ? (
        <Stack.Screen name="Main" navigationKey={`${siteUrl}:${consumerKey}`} component={TabNavigator} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}
