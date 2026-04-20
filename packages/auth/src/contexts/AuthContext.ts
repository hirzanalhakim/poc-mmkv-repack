import React from 'react';

type AuthContextValue = {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  signUp: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue>({
  signIn: async () => {},
  signOut: async () => {},
  signUp: async () => {},
});

const useAuth = () => React.useContext(AuthContext);

export {useAuth, AuthContext};
