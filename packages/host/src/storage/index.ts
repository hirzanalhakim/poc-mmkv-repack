import AsyncStorage from '@react-native-async-storage/async-storage';
import {setAuthTokenStorage} from 'super-app-showcase-sdk';
import {getStorage} from './instance';
import {STORAGE_KEYS} from './keys';

export const saveToken = async (token: string): Promise<void> => {
  const storage = getStorage();

  if (storage) {
    storage.set(STORAGE_KEYS.authToken, token);
    return;
  }

  await AsyncStorage.setItem(STORAGE_KEYS.authToken, token);
};

export const readToken = async (): Promise<string | null> => {
  const storage = getStorage();

  if (storage) {
    return storage.getString(STORAGE_KEYS.authToken) ?? null;
  }

  return AsyncStorage.getItem(STORAGE_KEYS.authToken);
};

export const clearToken = async (): Promise<void> => {
  const storage = getStorage();

  if (storage) {
    storage.remove(STORAGE_KEYS.authToken);
    return;
  }

  await AsyncStorage.removeItem(STORAGE_KEYS.authToken);
};

export const initializeStorage = () => {
  setAuthTokenStorage({
    saveToken,
    readToken,
    clearToken,
  });
};
