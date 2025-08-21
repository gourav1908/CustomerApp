import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, BackHandler } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getApp } from '@react-native-firebase/app';
import { getDatabase, ref as dbRef, onValue } from '@react-native-firebase/database';

type Ride = {
  key: string;
  pickupLocation?: string;
  destinationLocation?: string;
  status?: 'Requested' | 'Accepted' | 'Rejected';
  createdAt?: number;
};

type RidesListProps = {
  onBack: () => void;
};

export default function RidesList({ onBack }: RidesListProps) {
  const safeAreaInsets = useSafeAreaInsets();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const app = getApp();
    const db = getDatabase(app);
    const ridesRef = dbRef(db, '/rides');

    const unsubscribe = onValue(ridesRef, snapshot => {
      const value = snapshot.val() || {};
      const list: Ride[] = Object.entries(value).map(([key, val]: [string, any]) => ({
        key,
        pickupLocation: val?.pickupLocation,
        destinationLocation: val?.destinationLocation,
        status: val?.status,
        createdAt: typeof val?.createdAt === 'number' ? val.createdAt : undefined,
      }));

      // Sort by createdAt desc if available
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setRides(list);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleHardwareBack = () => {
      onBack();
      return true; // prevent default behavior (exit screen)
    };
    const subscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => subscription.remove();
  }, [onBack]);

  return (
    <View style={[styles.container, { paddingLeft: 16, paddingRight: 16 }]}>
      <Text style={[styles.title, { position: 'absolute', top: safeAreaInsets.top + 16, left: 0, right: 0 }]}>
        All Rides
      </Text>
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: safeAreaInsets.top + 100 }} />
      ) : rides.length === 0 ? (
        <Text style={[styles.emptyText, { marginTop: safeAreaInsets.top + 100 }]}>No rides found</Text>
      ) : (
        <FlatList
          contentContainerStyle={{
            paddingTop: safeAreaInsets.top + 80,
            paddingBottom: safeAreaInsets.bottom + 16,
          }}
          data={rides}
          keyExtractor={item => item.key}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Pickup: <Text style={styles.cardValue}>{item.pickupLocation || '-'}</Text>
              </Text>
              <Text style={styles.cardTitle}>
                Destination: <Text style={styles.cardValue}>{item.destinationLocation || '-'}</Text>
              </Text>
              <Text style={styles.cardTitle}>
                Status:{' '}
                <Text
                  style={[
                    styles.cardStatus,
                    item.status === 'Accepted'
                      ? styles.statusAccepted
                      : item.status === 'Rejected'
                        ? styles.statusRejected
                        : styles.statusRequested,
                  ]}
                >
                  {item.status || 'Requested'}
                </Text>
              </Text>
              {item.createdAt ? (
                <Text style={styles.cardMeta}>{new Date(item.createdAt).toLocaleString()}</Text>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666666',
  },
  card: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#FAFAFA',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  cardValue: {
    fontWeight: '400',
  },
  cardStatus: {
    fontWeight: '700',
  },
  statusAccepted: {
    color: '#34C759',
  },
  statusRejected: {
    color: '#FF3B30',
  },
  statusRequested: {
    color: '#666666',
  },
  cardMeta: {
    fontSize: 12,
    color: '#666666',
    marginTop: 4,
  },
});
