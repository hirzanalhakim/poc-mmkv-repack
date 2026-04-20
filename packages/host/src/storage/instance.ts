type SyncStorage = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
};

let storage: SyncStorage | null | undefined;

export const getStorage = (): SyncStorage | null => {
  if (storage !== undefined) {
    return storage;
  }

  try {
    const {createMMKV} = require('react-native-mmkv');

    storage = createMMKV({
      id: 'super-app.host',
    });
  } catch (error) {
    console.warn('MMKV is unavailable. Falling back to AsyncStorage.', error);
    storage = null;
  }

  return storage ?? null;
};
