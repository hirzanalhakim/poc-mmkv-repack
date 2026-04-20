const GLOBAL_AUTH_TOKEN_STORAGE_KEY =
  "__SUPER_APP_SHOWCASE_AUTH_TOKEN_STORAGE__";

function createMemoryAuthTokenStorage() {
  let token = null;

  return {
    saveToken: function (value) {
      token = value;
      return Promise.resolve();
    },
    readToken: function () {
      return Promise.resolve(token);
    },
    clearToken: function () {
      token = null;
      return Promise.resolve();
    },
  };
}

function getAuthTokenStorage() {
  if (!globalThis[GLOBAL_AUTH_TOKEN_STORAGE_KEY]) {
    globalThis[GLOBAL_AUTH_TOKEN_STORAGE_KEY] = createMemoryAuthTokenStorage();
  }

  return globalThis[GLOBAL_AUTH_TOKEN_STORAGE_KEY];
}

function setAuthTokenStorage(storage) {
  Object.assign(getAuthTokenStorage(), storage);
}

const authTokenStorage = new Proxy(
  {},
  {
    get: function (_target, propertyName) {
      return getAuthTokenStorage()[propertyName];
    },
  }
);

module.exports = {
  authTokenStorage,
  setAuthTokenStorage,
};
