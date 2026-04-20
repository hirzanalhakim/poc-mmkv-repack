import React from 'react';
import RNBootSplash from 'react-native-bootsplash';
import {NavigationContainer} from '@react-navigation/native';
import MainNavigator from './navigation/MainNavigator';
import SplashScreen from './components/SplashScreen';
import ErrorBoundary from './components/ErrorBoundary';
import {initializeStorage} from './storage';

const AuthProvider = React.lazy(() => import('auth/AuthProvider'));
const SignInScreen = React.lazy(() => import('auth/SignInScreen'));

initializeStorage();

type AuthData = {
  isSignout: boolean;
  isLoading: boolean;
};

const AuthGate = ({authData}: {authData: AuthData}) => {
  console.log("AUTH DATA", authData);
  React.useEffect(() => {
    if (!authData.isLoading) {
      RNBootSplash.hide({fade: true});
    }
  }, [authData.isLoading]);

  if (authData.isLoading) {
    return <SplashScreen />;
  }

  if (authData.isSignout) {
    return (
      <React.Suspense fallback={<SplashScreen />}>
        <SignInScreen />
      </React.Suspense>
    );
  }

  return (
    <NavigationContainer onReady={() => RNBootSplash.hide({fade: true})}>
      <MainNavigator />
    </NavigationContainer>
  );
};

const App = () => {
  return (
    <ErrorBoundary name="AuthProvider">
      <React.Suspense fallback={<SplashScreen />}>
        <AuthProvider>
          {(authData: AuthData) => <AuthGate authData={authData} />}
        </AuthProvider>
      </React.Suspense>
    </ErrorBoundary>
  );
};

export default App;
