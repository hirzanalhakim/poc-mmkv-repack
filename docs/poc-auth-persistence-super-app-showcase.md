# POC Documentation: Login Persistence in Super App Showcase

## Overview

This document explains the login persistence POC in the `super-app-showcase`
project. The main goal is to keep an already signed-in user inside the app after
the application is closed and opened again, unless the user explicitly logs out.

This POC involves three main areas:

1. The host app as the owner of the primary storage layer.
2. The auth remote as the login/logout feature.
3. The internal SDK as a shared bridge so the host and remote can share the
   storage contract.

## Initial Problem

Before these changes, the login token was stored in memory or in a storage path
that was not consistently reused when the app started again. As a result, after
the app was closed and reopened, `AuthProvider` read the token as `null`, and the
host displayed `SignInScreen`.

There were also several implementation constraints:

1. A static import from auth to `host/storage` could create a startup cycle:
   `host -> auth -> host`.
2. Some SDK files used modern JavaScript syntax that was transpiled into SWC
   helper imports such as `@swc/helpers/_/_object_spread`,
   `@swc/helpers/_/_async_to_generator`, and
   `@swc/helpers/_/_sliced_to_array`.
3. Production remote builds failed when `code-signing.pem` was not available in
   the local checkout.
4. Native MMKV could fail at runtime if the native app had not been rebuilt after
   adding the dependency.

## POC Target

The expected flow is:

1. The user opens the app.
2. `AuthProvider` restores the token.
3. If a token exists, the user goes directly to the main app.
4. If no token exists, the user sees `SignInScreen`.
5. When the user taps Login, the token is saved.
6. When the app is closed and opened again, the token is still available.
7. When the user taps Logout, the token is removed and the user returns to
   `SignInScreen`.

## Architecture

### Host App

The host is responsible for initializing storage and providing a token storage
wrapper.

Main files:

- `packages/host/src/storage/keys.ts`
- `packages/host/src/storage/instance.ts`
- `packages/host/src/storage/index.ts`
- `packages/host/src/App.tsx`

The host defines the token key:

```ts
export const STORAGE_KEYS = {
  authToken: 'auth.token',
} as const;
```

The host tries to use MMKV lazily:

```ts
const {createMMKV} = require('react-native-mmkv');

storage = createMMKV({
  id: 'super-app.host',
});
```

If MMKV is not available because the native app has not been rebuilt, the host
falls back to `AsyncStorage` so the app does not crash before
`AppRegistry.registerComponent` runs.

The host wrapper provides three functions:

```ts
saveToken(token: string): Promise<void>
readToken(): Promise<string | null>
clearToken(): Promise<void>
```

### Internal SDK

The SDK was added as a shared singleton dependency so the host and remote can use
the same storage contract.

Main files:

- `packages/sdk/index.js`
- `packages/sdk/index.d.ts`
- `packages/sdk/lib/storage.js`
- `packages/sdk/lib/sharedDeps.js`
- `packages/sdk/lib/dependencies.json`

The SDK exposes:

```ts
authTokenStorage
setAuthTokenStorage
```

The host calls `setAuthTokenStorage(...)` to register its storage functions:

```ts
setAuthTokenStorage({
  saveToken,
  readToken,
  clearToken,
});
```

`super-app-showcase-sdk` was also added to `dependencies.json` so Module
Federation treats it as a singleton shared module.

### Auth Remote

The auth remote uses `AuthService` to read, save, and remove the token.

Main files:

- `packages/auth/src/services/AuthService.ts`
- `packages/auth/src/providers/AuthProvider.tsx`
- `packages/auth/src/contexts/AuthContext.ts`
- `packages/auth/src/screens/SignInScreen.tsx`
- `packages/auth/src/screens/AccountScreen.tsx`

`AuthService` now stores the token in two places:

1. `authTokenStorage` from the SDK, which can point to host storage.
2. Local auth `AsyncStorage` as a persistent fallback.

The fallback exists because, at remote runtime, importing directly from
`host/storage` can fail depending on startup order and dev-server URLs. With the
persistent fallback, the login still survives app restarts.

## Step-by-Step Implementation

### 1. Add MMKV Dependency to the Host

The host added these dependencies:

```json
"react-native-mmkv": "^4.3.1",
"react-native-nitro-modules": "^0.35.4"
```

After adding native dependencies, the native app must be rebuilt. For iOS, run
pods in the host package before running the app.

### 2. Create the Storage Key

File: `packages/host/src/storage/keys.ts`

```ts
export const STORAGE_KEYS = {
  authToken: 'auth.token',
} as const;
```

### 3. Create the Lazy MMKV Instance

File: `packages/host/src/storage/instance.ts`

MMKV is not imported at the top level. This keeps the app able to register even
if the native module is not ready yet.

```ts
export const getStorage = (): SyncStorage | null => {
  try {
    const {createMMKV} = require('react-native-mmkv');
    return createMMKV({id: 'super-app.host'});
  } catch (error) {
    console.warn('MMKV is unavailable. Falling back to AsyncStorage.', error);
    return null;
  }
};
```

### 4. Create the Host Token Wrapper

File: `packages/host/src/storage/index.ts`

The wrapper handles:

1. Saving the token to MMKV when available.
2. Reading the token from MMKV when available.
3. Clearing the token from MMKV when available.
4. Falling back to `AsyncStorage` when MMKV is not available.
5. Registering the wrapper to the SDK through `setAuthTokenStorage`.

### 5. Initialize Storage Before AuthProvider Loads

File: `packages/host/src/App.tsx`

```ts
initializeStorage();
```

This is called in the host module scope so the storage registry is ready before
the remote `AuthProvider` restores the token.

### 6. Update AuthProvider

File: `packages/auth/src/providers/AuthProvider.tsx`

The initial state starts in loading mode:

```ts
isLoading: true,
isSignout: true,
```

This prevents the UI from immediately rendering either the main app or the sign
in screen before token restoration completes.

During restore:

```ts
userToken = await AuthService.shared.getCredentials();
dispatch({type: ActionTypes.RESTORE_TOKEN, payload: !userToken});
```

If a token exists, `isSignout` becomes `false` and the host renders the main
navigator. If no token exists, `isSignout` becomes `true` and the host renders
`SignInScreen`.

### 7. Update signIn and signOut

`signIn` now waits until the token has been saved before dispatching `SIGN_IN`.

```ts
await AuthService.shared.setCredentials(authToken);
dispatch({type: ActionTypes.SIGN_IN});
```

`signOut` waits until the token has been removed before dispatching `SIGN_OUT`.

```ts
await AuthService.shared.removeCredentials();
dispatch({type: ActionTypes.SIGN_OUT});
```

### 8. Type AuthContext as an Async API

File: `packages/auth/src/contexts/AuthContext.ts`

The context was updated so `signIn`, `signOut`, and `signUp` return
`Promise<void>`.

```ts
type AuthContextValue = {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  signUp: () => Promise<void>;
};
```

### 9. Add Persistent Fallback in AuthService

File: `packages/auth/src/services/AuthService.ts`

`AuthService` reads the token from `authTokenStorage`. If that returns empty, it
reads the fallback value from `AsyncStorage`.

On login:

1. Save to `authTokenStorage`.
2. Save to `AsyncStorage`.

On logout:

1. Clear from `authTokenStorage`.
2. Clear from `AsyncStorage`.

### 10. Avoid Startup Deadlock

Static imports like this are avoided:

```ts
import {readToken} from 'host/storage';
```

The reason is that while the host is loading the auth remote, auth can try to load
the host remote again. This can make startup hang on Suspense/loading.

### 11. Fix BootSplash on the SignIn Path

Previously, `RNBootSplash.hide()` was only called when `NavigationContainer` was
ready. However, when the user was not logged in, the host did not render
`NavigationContainer`; it rendered `SignInScreen`.

The fix hides the splash screen when auth loading completes:

```ts
React.useEffect(() => {
  if (!authData.isLoading) {
    RNBootSplash.hide({fade: true});
  }
}, [authData.isLoading]);
```

### 12. Fix SWC Helper Build Issues

Build errors that appeared:

```text
Cannot find module @swc/helpers/_/_object_spread
Cannot find module @swc/helpers/_/_async_to_generator
Cannot find module @swc/helpers/_/_sliced_to_array
```

The cause was SDK runtime code being transpiled into SWC helper imports. The SDK
runtime files were rewritten as simpler CommonJS code so those helpers are not
generated.

Changes included:

1. Removing object spread from `packages/sdk/index.js`.
2. Removing `async` and arrow functions from `packages/sdk/lib/storage.js`.
3. Removing destructuring, nullish coalescing, and arrow callbacks from
   `packages/sdk/lib/sharedDeps.js`.

### 13. Prevent Code Signing From Blocking Local Builds

Remote production bundles previously failed when `code-signing.pem` did not
exist.

The `CodeSigningPlugin` configuration now enables signing only when the key file
exists:

```ts
enabled: mode === 'production' && fs.existsSync(codeSigningPrivateKeyPath)
```

This change was applied to these remotes:

1. Auth
2. Booking
3. Dashboard
4. Shopping

## Runtime Flow After the Changes

### When the App Opens

1. The host runs `initializeStorage()`.
2. The host registers storage functions with the SDK.
3. The host loads `AuthProvider` from the auth remote.
4. `AuthProvider` restores the token.
5. `AuthService.getCredentials()` reads the token.
6. If a token exists, the user enters the app.
7. If no token exists, the user sees `SignInScreen`.

### During Login

1. The user taps the Login button on `SignInScreen`.
2. `signIn()` is called from `AuthContext`.
3. `AuthService.setCredentials('dummy-auth-token')` runs.
4. The token is saved to shared storage and fallback persistent storage.
5. `SIGN_IN` is dispatched.
6. The host displays the main navigator.

### During Logout

1. The user taps Logout on `AccountScreen`.
2. `signOut()` is called.
3. `AuthService.removeCredentials()` runs.
4. The token is removed from shared storage and fallback persistent storage.
5. `SIGN_OUT` is dispatched.
6. The host displays `SignInScreen` again.

## Manual Testing

1. Start all bundlers:

```sh
pnpm start
```

2. Run the host app:

```sh
pnpm run:host:ios
```

or:

```sh
pnpm run:host:android
```

3. On the login screen, tap Login.
4. Confirm that the app enters the main app.
5. Fully close the app.
6. Open the app again.
7. Expected result: the user goes directly to the main app and does not see
   `SignInScreen`.
8. Tap Logout.
9. Close and open the app again.
10. Expected result: the user sees `SignInScreen`.

## Build Verification Already Performed

Commands that were run during the POC:

```sh
pnpm --filter auth exec tsc --noEmit
pnpm --filter auth bundle:ios
pnpm --filter auth bundle:android
pnpm --filter host bundle:ios
pnpm --filter host bundle:android
```

The builds passed with some existing warnings from optional packages such as icon
and worklets packages, but those warnings did not block bundling.

## Troubleshooting

### The App Still Opens SignInScreen After Login

Possible causes:

1. The bundler was not restarted after the changes.
2. The app was reinstalled, which removed old app storage.
3. Logout was already triggered, so the token was intentionally removed.
4. The running auth remote is still using an old bundle.

Checks:

1. Stop all bundlers.
2. Run `pnpm start` again.
3. Rebuild or reload the app.
4. Log in one more time.
5. Close and open the app without reinstalling it.

### Error: `host has not been registered`

The common cause is a module failing to load before
`AppRegistry.registerComponent` runs. In this POC, top-level MMKV imports are
avoided so an unavailable native module does not immediately crash app startup.

### Error: `Cannot find module @swc/helpers/...`

The cause was SDK files being transpiled into SWC helper imports. The solution was
to rewrite the runtime SDK files using simpler CommonJS syntax.

### Error: Missing `code-signing.pem`

For local builds, code signing is conditional. If the key file does not exist,
the plugin is disabled. For a real production release, the key file still needs
to be provided according to the release process.

## Important Notes

1. This POC uses a dummy token: `dummy-auth-token`.
2. For production, the token must come from the real login API.
3. The auth `AsyncStorage` fallback exists to keep the POC persistent even when
   the shared MMKV path is not fully reliable in the development runtime.
4. MMKV is still prepared in the host as the primary storage target.
5. Do not test persistence by reinstalling the app, because reinstalling can
   clear application storage.

## Relevant Files

Host:

- `packages/host/src/App.tsx`
- `packages/host/src/storage/index.ts`
- `packages/host/src/storage/instance.ts`
- `packages/host/src/storage/keys.ts`
- `packages/host/rspack.config.ts`
- `packages/host/package.json`

Auth:

- `packages/auth/src/contexts/AuthContext.ts`
- `packages/auth/src/providers/AuthProvider.tsx`
- `packages/auth/src/services/AuthService.ts`
- `packages/auth/src/screens/SignInScreen.tsx`
- `packages/auth/src/screens/AccountScreen.tsx`
- `packages/auth/rspack.config.ts`

SDK:

- `packages/sdk/index.js`
- `packages/sdk/index.d.ts`
- `packages/sdk/lib/storage.js`
- `packages/sdk/lib/sharedDeps.js`
- `packages/sdk/lib/dependencies.json`
- `packages/sdk/package.json`

Other remotes:

- `packages/booking/rspack.config.ts`
- `packages/dashboard/rspack.config.ts`
- `packages/shopping/rspack.config.ts`

## Conclusion

This POC proves that login state in a host-and-remote super app architecture can
be persisted through a shared storage layer. The host prepares MMKV as the primary
storage, the SDK provides the shared storage contract, and the auth remote uses a
login/logout service that stores the token persistently. With this flow, a user
who has already logged in does not need to see `SignInScreen` again when the app
opens, unless the user logs out.
