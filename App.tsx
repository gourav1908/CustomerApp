/**
 * Customer App
 */

import React, { useState, useEffect } from 'react';
import {
  StatusBar,
  StyleSheet,
  useColorScheme,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import database, {
  firebase,
} from '@react-native-firebase/database';
import messaging from '@react-native-firebase/messaging';
import PushNotification from 'react-native-push-notification';
import RidesList from './src/screens/RidesList';
import { showLocalNotification } from './src/services/NotificationService';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  useEffect(() => {
    let unsubscribeOnMessage: (() => void) | null = null;
    let unsubscribeTokenRefresh: (() => void) | null = null;

    async function initPush() {
      try {
        // Android 13+ notification permission
        const platformVersion =
          typeof Platform.Version === 'string'
            ? parseInt(Platform.Version as any, 10)
            : Platform.Version;

        if (Platform.OS === 'android' && platformVersion >= 33) {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          );
        }

        // Register device
        await messaging().registerDeviceForRemoteMessages();

        const token = await messaging().getToken();
        console.log('✅ FCM token:', token);

        // Foreground messages
        unsubscribeOnMessage = messaging().onMessage(async remoteMessage => {
          console.log('📩 Foreground message:', remoteMessage);
          showLocalNotification(
            remoteMessage.notification?.title ?? 'New Message',
            remoteMessage.notification?.body ?? '',
          );
        });

        // This should run once (e.g. App.tsx)
PushNotification.configure({
  onNotification: function (notification) {
    console.log("LOCAL NOTIFICATION:", notification);
  },
  requestPermissions: Platform.OS === 'android',
});

        // Create channel for Android
        PushNotification.createChannel(
          {
            channelId: 'rides-channel', // unique ID
            channelName: 'Rides Notifications',
            importance: 4,
          },
          created => console.log(`Channel created: ${created}`),
        );

        // Token refresh
        unsubscribeTokenRefresh = messaging().onTokenRefresh(newToken => {
          console.log('♻️ FCM token refreshed:', newToken);
        });
      } catch (err) {
        console.error('❌ Push init error:', err);
      }
    }

    initPush();

    return () => {
      if (unsubscribeOnMessage) unsubscribeOnMessage();
      if (unsubscribeTokenRefresh) unsubscribeTokenRefresh();
    };
  }, []);

  // 👇 Listen for ride status changes in Realtime DB
  useEffect(() => {
    const ridesRef = database().ref('rides');

    ridesRef.on('child_changed', snapshot => {
      const ride = snapshot.val();
      if (ride?.status === 'Accepted' || ride?.status === 'Rejected') {
        showLocalNotification('Ride Update', `Your ride to ${ride.destinationLocation} was ${ride.status}`);
      }
    });

    return () => ridesRef.off('child_changed');
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const safeAreaInsets = useSafeAreaInsets();
  const [pickupLocation, setPickupLocation] = useState('');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [showRides, setShowRides] = useState(false);

  const handleRequestRide = async () => {
    const trimmedPickup = pickupLocation.trim();
    const trimmedDestination = destinationLocation.trim();

    if (!trimmedPickup || !trimmedDestination) {
      Alert.alert('Missing information', 'Please enter both pickup and destination.');
      return;
    }

    try {
      await database().ref('/rides').push({
        pickupLocation: trimmedPickup,
        destinationLocation: trimmedDestination,
        status: 'Requested',
        createdAt: firebase.database.ServerValue.TIMESTAMP,
      });

      setPickupLocation('');
      setDestinationLocation('');
      Alert.alert('✅ Ride requested', 'Your ride request has been submitted.');
    } catch (error) {
      console.error('❌ Ride request error:', error);
      Alert.alert('Error', 'Failed to submit ride request. Please try again later.');
    }
  };

  if (showRides) {
    return <RidesList onBack={() => setShowRides(false)} />;
  }

  return (
    <View
      style={[
        styles.container,
        {
          paddingHorizontal: 16,
          paddingTop: safeAreaInsets.top + 40,
        },
      ]}
    >
      <Text style={styles.title}>🚖 Customer App</Text>

      <Text style={styles.label}>Pickup Location</Text>
      <TextInput
        placeholder="Pickup Location"
        value={pickupLocation}
        onChangeText={setPickupLocation}
        style={styles.input}
      />

      <Text style={styles.label}>Destination</Text>
      <TextInput
        placeholder="Destination"
        value={destinationLocation}
        onChangeText={setDestinationLocation}
        style={styles.input}
      />

      <Pressable onPress={handleRequestRide} style={styles.button}>
        <Text style={styles.buttonText}>Request Ride</Text>
      </Pressable>

      <Pressable
        onPress={() => setShowRides(true)}
        style={[styles.button, { backgroundColor: '#34C759', marginTop: 12 }]}
      >
        <Text style={styles.buttonText}>All Rides</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  title: { fontSize: 30, fontWeight: '700', textAlign: 'center', marginBottom: 40 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  button: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    marginTop: 8,
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});

export default App;
