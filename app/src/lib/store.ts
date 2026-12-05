import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { api, SNAPSHOT } from './api';
import type { Lens } from './theme';
import type { CityStats, FitResult } from './types';

interface State {
  lens: Lens;
  selected: string | null;
  city: CityStats;
  live: boolean; // true once the backend answered
  fit: FitResult | null; // private vibe match — stays on this phone
  deviceId: string | null;
  rated: Record<string, number>; // hoods this device rated
}

let state: State = { lens: 'crime', selected: null, city: SNAPSHOT, live: false, fit: null, deviceId: null, rated: {} };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const store = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => pick(state), () => pick(state));
}

const K = { fit: 'poopeng.fit', device: 'poopeng.device', rated: 'poopeng.rated' };

export async function boot() {
  const [fitRaw, device, ratedRaw] = await Promise.all([
    AsyncStorage.getItem(K.fit),
    AsyncStorage.getItem(K.device),
    AsyncStorage.getItem(K.rated),
  ]);
  let deviceId = device;
  if (!deviceId) {
    deviceId = Crypto.randomUUID();
    await AsyncStorage.setItem(K.device, deviceId);
  }
  store.set({ fit: fitRaw ? JSON.parse(fitRaw) : null, deviceId, rated: ratedRaw ? JSON.parse(ratedRaw) : {} });
  refreshCity();
}

export async function refreshCity() {
  try {
    const city = await api.city();
    store.set({ city, live: true });
  } catch {
    store.set({ live: false });
  }
}

export async function saveFit(fit: FitResult | null) {
  store.set({ fit });
  if (fit) await AsyncStorage.setItem(K.fit, JSON.stringify(fit));
  else await AsyncStorage.removeItem(K.fit);
}

export async function markRated(hoodId: string, score: number) {
  const rated = { ...state.rated, [hoodId]: score };
  store.set({ rated });
  await AsyncStorage.setItem(K.rated, JSON.stringify(rated));
}
