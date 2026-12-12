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
        for (const section of uiconf.sections) {
          for (const field of section.content) {
            this.fillInSavedValue(field);
          }
        }
        return uiconf;
      });
  }

  // Sets the value of a field of the settings page to the saved one.
  // The id of a field is the key of its setting in config.json;
  // a field without a saved setting keeps the value in UIConfig.json.
  fillInSavedValue(field) {
    if (!this.config.has(field.id)) {
      return;
    }
    const saved = this.config.get(field.id);
    if (field.element === 'switch') {
      field.value = Boolean(saved);
    } else if (field.element === 'select') {
      // A select shows a { value, label } pair: the option saved,
      // or the saved value itself when no option matches it.
      const value = String(saved);
      const option = (field.options || []).find((o) => o.value === value);
      field.value = option
        ? { value: option.value, label: option.label }
        : { value, label: value };
    } else {
      field.value = saved;
    }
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


  // //////////////////////////////////////////////////////////////////////////
  // Apply Settings Handlers
  // //////////////////////////////////////////////////////////////////////////

  saveSettings(data) {
    // TODO this.config.set('greeting', data.greeting);
    this.commandRouter.pushToastMessage(
      'success',
      this.strings.RAC_PLUGIN_NAME,
      this.strings.RAC_SETTINGS_SAVED
    );
    return libQ.resolve();
  }

  applyServiceActive(data) {
    this.logger.info("DEBUG: called applyServiceActive");
    this.logger.info("DEBUG: data: " + data);
    return this.saveSettings(data);
  }

  // //////////////////////////////////////////////////////////////////////////
  // Service Configuration File
  // //////////////////////////////////////////////////////////////////////////

  // The value of a plugin setting as a number,
  // or null (the service uses its own default) when it is not one.
  toNumberOrNull(value) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  // Maps the plugin configuration (v-conf) to the configuration file
  // of the background service, whose schema is shown by
  // res/service_configuration_example.json
  //
  // Each key is the long name of a command line option of the service.
  // A null value leaves the option alone, so the service uses its default.
  // An option that takes no value (no_line12, no_phones34, no_lock_card,
  // verbose) is applied when true.
  mapPluginConfigToServiceConfig() {
    const config = this.config;
    const cardNumber = config.get('card_number');
    return {
      card: {
        card_number:
          cardNumber === 'autodetect'
            ? null
            : this.toNumberOrNull(cardNumber)
      },
      device: {
        device_name: config.get('device_name'),
        device_id: null
      },
      midi: {
        midi_device: 'autodetect'
      },
      alsa_controls: {
        add_db_metadata: Boolean(config.get('add_db_metadata')),
        line12_switch: true,
        line12_volume: this.toNumberOrNull(config.get('line12_volume')),
        line12_min_db: this.toNumberOrNull(config.get('line12_min_db')),
        line12_max_db: this.toNumberOrNull(config.get('line12_max_db')),
        no_phones34: !config.get('phones34_active'),
        no_line12: !config.get('line12_active'),
        phones34_switch: true,
        phones34_volume: this.toNumberOrNull(config.get('phones34_volume')),
        phones34_min_db: this.toNumberOrNull(config.get('phones34_min_db')),
        phones34_max_db: this.toNumberOrNull(config.get('phones34_max_db'))
      },
      sync: {
        bound_device_volume: Boolean(config.get('bound_device_volume')),
        enforce_alsa_volume: Boolean(config.get('enforce_alsa_volume')),
        initialize_state_from_device: Boolean(
          config.get('initialize_state_from_device')
        ),
        synchronize_state: Boolean(config.get('synchronize_state'))
      },
      misc: {
        ignore_card_errors: false,
        ignore_midi_errors: false,
        no_lock_card: !config.get('lock_card'),
        no_uninstall_on_exit: null,
        verbose: Boolean(config.get('verbose_log'))
      }
    };
  }

  // Writes the configuration file of the background service,
  // from the plugin configuration.
  writeServiceConfigFile() {
    const defer = libQ.defer();
    const serviceConfig = this.mapPluginConfigToServiceConfig();

    this.logger.info(
      `rme_adi2_controller: writing ${this.serviceConfigFilePath} ...`
    );
    fs.writeFile(
      this.serviceConfigFilePath,
      `${JSON.stringify(serviceConfig, null, 2)}\n`,
      'utf8',
      (error) => {
        if (error) {
          this.logger.error(
            `rme_adi2_controller: writing ${this.serviceConfigFilePath} ... failed: ${error.message}`
          );
          defer.reject(error);
          return;
        }
        this.logger.info(
          `rme_adi2_controller: writing ${this.serviceConfigFilePath} ... done`
        );
        defer.resolve();
      }
    );
    return defer.promise;
  }

};
