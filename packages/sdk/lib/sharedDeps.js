/**
 * Collect shared dependencies from the SDK and expose them
 * for the ModuleFederationPluginV1.
 *
 * @param {{ eager: boolean }} options Options for the shared dependencies. Use eager: false if using in a mini-app.
 * @returns Shared dependencies object.
 */
function getSharedDependencies(options) {
  const resolvedOptions = options || {};
  const eager =
    resolvedOptions.eager === undefined ? true : resolvedOptions.eager;
  const dependencies = require("./dependencies.json");
  const shared = {};

  Object.keys(dependencies).forEach(function (dep) {
    const props = dependencies[dep];

    if (props.shared === false) {
      return;
    }

    shared[dep] = {
      singleton: true,
      eager,
      version: props.version,
      requiredVersion: props.version,
    };
  });

  return shared;
}

module.exports = getSharedDependencies;
