'use strict';

const { execFile } = require('child_process');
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
const SERVICE_CONFIG_FILE_PATH = '/tmp/rme_adi2_controller.json';

// The systemd unit of the background service, installed by install.sh.
const SERVICE_UNIT_NAME = 'rme-adi2-controller.service';

// The plugin runs as the volumio user, which may run systemctl as root
// without a password: -n makes sudo fail at once instead of asking for one.
const SUDO_FILE_PATH = '/usr/bin/sudo';
const SYSTEMCTL_FILE_PATH = '/bin/systemctl';
const SYSTEMCTL_TIMEOUT_MILLISECONDS = 5000;

// The lowest volume, in dB, that the background service accepts
// as the minimum or the maximum volume of an output.
const LOWEST_VOLUME_DB = '-93.8';

// A placeholder at the end of config.json: not a setting.
const DUMMY_SETTING_KEY = 'zzzzzz_dummy_last_item_ignore_me';

// The switches of the settings page that show the opposite of the setting
// they store: the settings have the names and the meaning of the options
// of the background service ("do not lock the card"), the settings page
// asks the positive question ("lock the card").
// Each key is the id of a field in UIConfig.json,
// each value is the key of its setting in config.json.
const INVERTED_SETTING_OF_FIELD = {
  line12_active: 'no_line12',
  phones34_active: 'no_phones34',
  lock_card: 'no_lock_card'
};

// Volumio creates one instance with `new` and calls the methods below.
// Every method Volumio calls returns a kew promise (libQ): Volumio rejects
// async functions and native Promises ("does not return adequate promise").
module.exports = class RmeAdi2Controller {

  constructor(context) {
    this.context = context;
    this.commandRouter = context.coreCommand;
    this.logger = context.logger;
    this.serviceConfigFilePath = SERVICE_CONFIG_FILE_PATH;
    // Runs a program: the tests replace it.
    this.execFile = execFile;
  }

  // Volumio copies these files to /data/configuration/<type>/<id>/
  // on first start.
  getConfigurationFiles() {
    return ['config.json'];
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
  // Plugin Life Cycle Handlers
  // //////////////////////////////////////////////////////////////////////////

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

  // Writes the configuration file of the background service, then starts
  // the service when it is switched on (service_active).
  // A service that cannot be started, as when the RME ADI-2 device is off,
  // does not fail the plugin: the settings page stays reachable.
  onStart() {
    const defer = libQ.defer();
    this.logConfiguration();
    this.strings = this.loadStrings();
    // Both writeServiceConfigFile() and controlBackgroundService() log their errors.
    this.writeServiceConfigFile().then(
      () => {
        if (!this.config.get('service_active')) {
          defer.resolve();
          return;
        }
        this.controlBackgroundService('start').then(
          () => defer.resolve(),
          () => defer.resolve()
        );
      },
      (error) => defer.reject(error)
    );
    return defer.promise;
  }

  // Stops the background service, whether it is switched on or not.
  // The plugin is stopped even when the service cannot be.
  onStop() {
    const defer = libQ.defer();
    // controlBackgroundService() logs its errors.
    this.controlBackgroundService('stop').then(
      () => defer.resolve(),
      () => defer.resolve()
    );
    return defer.promise;
  }


  // //////////////////////////////////////////////////////////////////////////
  // Plugin Settings
  // //////////////////////////////////////////////////////////////////////////

  // Sets the value of a field of the settings page to the saved one.
  // The id of a field is the key of its setting in config.json,
  // except for the switches in INVERTED_SETTING_OF_FIELD, which show
  // the opposite of their setting;
  // a field without a saved setting keeps the value in UIConfig.json.
  fillInSavedValue(field) {
    const inverted = Object.hasOwn(INVERTED_SETTING_OF_FIELD, field.id);
    const key = inverted ? INVERTED_SETTING_OF_FIELD[field.id] : field.id;
    if (!this.config.has(key)) {
      return;
    }
    const saved = this.config.get(key);
    if (field.element === 'switch') {
      field.value = inverted ? !saved : Boolean(saved);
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

  // Stores the values of the given fields of the settings page,
  // writes the configuration file of the background service again,
  // restarts the service so that it reads the file,
  // and tells the user how it went.
  // The service is not restarted while it is switched off
  // (service_active): a restart would start it.
  // A field that is not in data keeps its saved value.
  // afterStoring, when given, is called once the values are stored
  // and before anything else: it may change them.
  saveSettings(data, fieldIds, afterStoring) {
    const defer = libQ.defer();
    this.storeFieldValues(data, fieldIds);
    if (afterStoring) {
      afterStoring();
    }
    this.logConfiguration();
    const toast = (type, key) => {
      this.commandRouter.pushToastMessage(
        type,
        this.strings.RAC_PLUGIN_NAME,
        this.strings[key]
      );
      defer.resolve();
    };
    // Both writeServiceConfigFile() and controlBackgroundService() log their errors.
    this.writeServiceConfigFile().then(
      () => {
        if (!this.config.get('service_active')) {
          toast('success', 'RAC_SETTINGS_SAVED');
          return;
        }
        this.controlBackgroundService('restart').then(
          () => toast('success', 'RAC_SETTINGS_SAVED'),
          () => toast('error', 'RAC_SERVICE_NOT_RESTARTED')
        );
      },
      () => toast('error', 'RAC_SETTINGS_NOT_APPLIED')
    );
    return defer.promise;
  }

  // Stores the values of the given fields of the settings page.
  // A field that is not in data keeps its saved value.
  storeFieldValues(data, fieldIds) {
    for (const fieldId of fieldIds) {
      if (data && data[fieldId] !== undefined && data[fieldId] !== null) {
        this.saveFieldValue(fieldId, data[fieldId]);
      }
    }
  }

  // Stores the value of a field of the settings page: the opposite
  // of fillInSavedValue().
  // A switch sends true or false, a select sends its { value, label } pair.
  saveFieldValue(fieldId, fieldValue) {
    const inverted = Object.hasOwn(INVERTED_SETTING_OF_FIELD, fieldId);
    const key = inverted ? INVERTED_SETTING_OF_FIELD[fieldId] : fieldId;
    const value =
      typeof fieldValue === 'object' ? fieldValue.value : fieldValue;
    if (typeof value === 'boolean') {
      this.config.set(key, inverted ? !value : value);
    } else {
      this.config.set(key, String(value));
    }
  }


  // //////////////////////////////////////////////////////////////////////////
  // Apply Settings Callbacks
  // //////////////////////////////////////////////////////////////////////////

  // Each handler is the onSave method of a section of UIConfig.json,
  // called with { <field id>: value } for the fields of that section.

  // Stores the switch and starts or stops the background service with it.
  // Starting writes the configuration file of the service first,
  // so that the service reads the saved settings.
  applyServiceActive(data) {
    const defer = libQ.defer();
    this.storeFieldValues(data, ['service_active']);
    this.logConfiguration();
    const active = Boolean(this.config.get('service_active'));
    const toast = (type, key) => {
      this.commandRouter.pushToastMessage(
        type,
        this.strings.RAC_PLUGIN_NAME,
        this.strings[key]
      );
      defer.resolve();
    };
    // Both writeServiceConfigFile() and controlBackgroundService()
    // log their errors.
    if (active) {
      this.writeServiceConfigFile().then(
        () => {
          this.controlBackgroundService('start').then(
            () => toast('success', 'RAC_SERVICE_STARTED'),
            () => toast('error', 'RAC_SERVICE_NOT_STARTED')
          );
        },
        () => toast('error', 'RAC_SETTINGS_NOT_APPLIED')
      );
    } else {
      this.controlBackgroundService('stop').then(
        () => toast('success', 'RAC_SERVICE_STOPPED'),
        () => toast('error', 'RAC_SERVICE_NOT_STOPPED')
      );
    }
    return defer.promise;
  }

  applyServiceSettingsGeneral(data) {
    return this.saveSettings(
      data,
      [
        'device_name',
        'card_number',
        'lock_card',
        'verbose_log'
      ]
    );
  }

  applyServiceSettingsStateSynchronization(data) {
    return this.saveSettings(
      data,
      [
        'synchronize_state',
        'initialize_state_from_device',
        'bound_device_volume',
        'enforce_alsa_volume'
      ]
    );
  }

  applyServiceSettingsLine12(data) {
    return this.saveOutputSettings(data, 'line12', 'phones34');
  }

  applyServiceSettingsPhones34(data) {
    return this.saveOutputSettings(data, 'phones34', 'line12');
  }

  // Saves the section of an output ('line12' or 'phones34'),
  // then puts right what the background service would refuse:
  // see keepOneOutputControlled() and keepVolumeRangeValid().
  // The settings page shows what was stored when it is opened again.
  saveOutputSettings(data, output, otherOutput) {
    const previousMinDb = this.config.get(`${output}_min_db`);
    const previousMaxDb = this.config.get(`${output}_max_db`);
    return this.saveSettings(
      data,
      [
        `${output}_active`,
        `${output}_min_db`,
        `${output}_max_db`,
        `${output}_volume`
      ],
      () => {
        this.keepOneOutputControlled(output, otherOutput);
        this.keepVolumeRangeValid(output, previousMinDb, previousMaxDb);
      }
    );
  }

  // The background service controls at least one output: when the user
  // switches off the control of an output while the other one is off
  // already, the output just saved stays controlled.
  keepOneOutputControlled(output, otherOutput) {
    if (
      this.config.get(`no_${output}`) && this.config.get(`no_${otherOutput}`)
    ) {
      this.config.set(`no_${output}`, false);
      this.logger.warn(
        `rme_adi2_controller: ${output} stays controlled: ${otherOutput} is not controlled already`
      );
    }
  }

  // The minimum volume of an output is lower than its maximum volume:
  // otherwise the minimum becomes the lowest volume there is.
  // When the maximum is that lowest volume too, no minimum is lower:
  // both go back to what they were before the save.
  keepVolumeRangeValid(output, previousMinDb, previousMaxDb) {
    const minDb = this.toNumberOrNull(this.config.get(`${output}_min_db`));
    const maxDb = this.toNumberOrNull(this.config.get(`${output}_max_db`));
    if (minDb === null || maxDb === null || minDb < maxDb) {
      return;
    }
    if (Number(LOWEST_VOLUME_DB) < maxDb) {
      this.config.set(`${output}_min_db`, LOWEST_VOLUME_DB);
    } else {
      this.config.set(`${output}_min_db`, previousMinDb);
      this.config.set(`${output}_max_db`, previousMaxDb);
    }
    this.logger.warn(
      `rme_adi2_controller: ${output} minimum volume ${minDb} dB is not lower than its maximum volume ${maxDb} dB: using ${this.config.get(`${output}_min_db`)} dB and ${this.config.get(`${output}_max_db`)} dB`
    );
  }


  // //////////////////////////////////////////////////////////////////////////
  // Background Service Control
  // //////////////////////////////////////////////////////////////////////////

  // Runs "systemctl <action>" on the unit of the background service, as root.
  // The action is 'start', 'stop' or 'restart'.
  controlBackgroundService(action) {
    const defer = libQ.defer();
    const args = ['-n', SYSTEMCTL_FILE_PATH, action, SERVICE_UNIT_NAME];
    this.logger.info(
      `rme_adi2_controller: systemctl ${action} ${SERVICE_UNIT_NAME} ...`
    );
    this.execFile(
      SUDO_FILE_PATH,
      args,
      { timeout: SYSTEMCTL_TIMEOUT_MILLISECONDS },
      (error, stdout, stderr) => {
        if (error) {
          const reason = String(stderr || '').trim() || error.message;
          this.logger.error(
            `rme_adi2_controller: systemctl ${action} ${SERVICE_UNIT_NAME} ... failed: ${reason}`
          );
          defer.reject(error);
          return;
        }
        this.logger.info(
          `rme_adi2_controller: systemctl ${action} ${SERVICE_UNIT_NAME} ... done`
        );
        defer.resolve();
      }
    );
    return defer.promise;
  }


  // //////////////////////////////////////////////////////////////////////////
  // Service Configuration Log
  // //////////////////////////////////////////////////////////////////////////

  // Logs every setting of the plugin with its saved value, one per line,
  // in alphabetical order: when the plugin starts, and each time
  // the settings are saved.
  // The settings are those of the config.json that ships with the plugin;
  // one that the saved configuration does not have, as when a previous
  // version of the plugin saved it, is logged with its default.
  logConfiguration() {
    let defaults = {};
    try {
      defaults = JSON.parse(
        fs.readFileSync(this.getFilePath('config.json'), 'utf8')
      );
    } catch (error) {
      this.logger.error(
        `rme_adi2_controller: cannot read the default configuration: ${error.message}`
      );
    }
    const keys = Object.keys(defaults)
      .filter((key) => key !== DUMMY_SETTING_KEY)
      .sort();
    const width = Math.max(0, ...keys.map((key) => key.length)) + 1;
    this.logger.info('rme_adi2_controller: Configuration');
    for (const key of keys) {
      const value = this.config.get(key, defaults[key].value);
      this.logger.info(
        `rme_adi2_controller:   ${`${key}:`.padEnd(width)} ${value}`
      );
    }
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
  // no_uninstall_on_exit, verbose) is applied when true.
  //
  // The settings that are not in the settings page are read with
  // their default: a configuration saved by a previous version
  // of the plugin does not have them.
  mapPluginConfigToServiceConfig() {
    const config = this.config;
    const cardNumber = config.get('card_number');
    const deviceId = config.get('device_id', 'autodetect');
    const cardNumberValueId = (
      cardNumber === 'autodetect'
      ? null
      : this.toNumberOrNull(cardNumber)
    );
    const deviceIdValue = (
      deviceId === 'autodetect' ? null : this.toNumberOrNull(deviceId)
    );
    return {
      card: {
        card_number: cardNumberValueId
      },
      device: {
        device_name: config.get('device_name'),
        device_id: deviceIdValue
      },
      midi: {
        midi_device: config.get('midi_device', 'autodetect')
      },
      alsa_controls: {
        add_db_metadata: Boolean(config.get('add_db_metadata')),
        line12_switch: Boolean(config.get('line12_switch', true)),
        line12_volume: this.toNumberOrNull(config.get('line12_volume')),
        line12_min_db: this.toNumberOrNull(config.get('line12_min_db')),
        line12_max_db: this.toNumberOrNull(config.get('line12_max_db')),
        no_phones34: Boolean(config.get('no_phones34')),
        no_line12: Boolean(config.get('no_line12')),
        phones34_switch: Boolean(config.get('phones34_switch', true)),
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
        ignore_card_errors: Boolean(config.get('ignore_card_errors', false)),
        ignore_midi_errors: Boolean(config.get('ignore_midi_errors', false)),
        no_lock_card: Boolean(config.get('no_lock_card')),
        no_uninstall_on_exit: Boolean(
          config.get('no_uninstall_on_exit', false)
        ),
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
