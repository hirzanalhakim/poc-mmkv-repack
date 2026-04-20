const storage = require("./lib/storage");

module.exports = {
  getSharedDependencies: require("./lib/sharedDeps"),
  authTokenStorage: storage.authTokenStorage,
  setAuthTokenStorage: storage.setAuthTokenStorage,
};
