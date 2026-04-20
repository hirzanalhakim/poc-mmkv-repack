import AsyncStorage from '@react-native-async-storage/async-storage';
import {authTokenStorage} from 'super-app-showcase-sdk';

class AuthService {
  TOKEN_KEY = 'super-app.auth.token';

  async getCredentials(): Promise<string | null> {
    const token = await authTokenStorage.readToken();

    if (token) {
      return token;
    }

    return AsyncStorage.getItem(this.TOKEN_KEY);
  }

  async setCredentials(token: string): Promise<void> {
    await authTokenStorage.saveToken(token);
    await AsyncStorage.setItem(this.TOKEN_KEY, token);
  }

  async removeCredentials(): Promise<void> {
    await authTokenStorage.clearToken();
    await AsyncStorage.removeItem(this.TOKEN_KEY);
  }

  static shared = new AuthService();
}

export default AuthService;
