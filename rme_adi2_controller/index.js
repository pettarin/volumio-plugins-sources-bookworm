'use strict';

const fs = require('fs');
const path = require('path');
const libQ = require('kew');

// v-conf is GPL-3.0: the plugin loads Volumio's copy rather than ship one.
// The tests use the devDependency.
const VConf = (() => {
  try {
    return require('/volumio/node_modules/v-conf');
  } catch {
    return require('v-conf');
  }
})();

// The configuration file the background service reads at start
// (the -c option in its systemd unit).
const SERVICE_CONFIG_FILE_PATH = '/tmp/rme_adi2_controller.config.json';

// Volumio creates one instance with `new` and calls the methods below.
// Every method Volumio calls returns a kew promise (libQ): Volumio rejects
// async functions and native Promises ("does not return adequate promise").
module.exports = class RmeAdi2Controller {
  constructor(context) {
    this.context = context;
    this.commandRouter = context.coreCommand;
    this.logger = context.logger;
    this.serviceConfigFilePath = SERVICE_CONFIG_FILE_PATH;
  }

  // Volumio copies these files to /data/configuration/<type>/<id>/
  // on first start.
  getConfigurationFiles() {
    return ['config.json'];
  }

  onVolumioStart() {
    this.config = new VConf();
    this.config.loadFile(
      this.commandRouter.pluginManager.getConfigurationFile(
        this.context,
        'config.json'
      )
    );
    return libQ.resolve();
  }

  onStart() {
    this.strings = this.loadStrings();
    // TODO this.logger.info(`rme_adi2_controller: ${this.config.get('greeting')}`);
    this.logger.info('rme_adi2_controller: onStart');
    return this.writeServiceConfigFile();
  }

  onStop() {
    return libQ.resolve();
  }

  // The settings page: UIConfig.json, translated,
  // with the saved values filled in.
  getUIConfig() {
    const lang = this.commandRouter.sharedVars.get('language_code');
    return this.commandRouter
      .i18nJson(
          this.getFilePath(`i18n/strings_${lang}.json`),
          this.getFilePath('i18n/strings_en.json'),
          this.getFilePath('UIConfig.json')
      ).then((uiconf) => {
        uiconf.sections[0].content[0].value = this.config.get('greeting');
        return uiconf;
      });
  }

  // Called by the Save button of the settings page (onSave in UIConfig.json).
  saveSettings(data) {
    // TODO this.config.set('greeting', data.greeting);
    this.commandRouter.pushToastMessage(
      'success',
      this.strings.RAC_PLUGIN_NAME,
      this.strings.RAC_SETTINGS_SAVED
    );
    return libQ.resolve();
  }

  // The plugin's own strings in the user's language,
  // English for any missing key.
  loadStrings() {
    const read = (lang) => {
      try {
        return JSON.parse(
          fs.readFileSync(
            this.getFilePath(`i18n/strings_${lang}.json`),
            'utf8'
          )
        );
      } catch {
        return {};
      }
    };
    return {
      ...read('en'),
      ...read(this.commandRouter.sharedVars.get('language_code'))
    };
  }

  getFilePath(name) {
    return path.join(__dirname, name);
  }

  // Writes the configuration file of the background service.
  // TODO dump the plugin configuration instead of an empty dictionary.
  writeServiceConfigFile() {
    const defer = libQ.defer();
    const serviceConfig = {};
    fs.writeFile(
      this.serviceConfigFilePath,
      `${JSON.stringify(serviceConfig, null, 2)}\n`,
      'utf8',
      (error) => {
        if (error) {
          this.logger.error(
            `rme_adi2_controller: cannot write ${this.serviceConfigFilePath}: ${error.message}`
          );
          defer.reject(error);
          return;
        }
        this.logger.info(
          `rme_adi2_controller: written ${this.serviceConfigFilePath}`
        );
        defer.resolve();
      }
    );
    return defer.promise;
  }

  applyServiceActive(data) {
    this.logger.info("DEBUG: called applyServiceActive");
    this.logger.info("DEBUG: data: " + data);
    return this.saveSettings(data);
  }

};
