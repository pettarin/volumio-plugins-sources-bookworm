# Development Of The Plugin "RME ADI-2 Controller"

## Plugin Contents

```
volumio-plugins-sources-bookworm/rme_adi2_controller
├── AGENTS.md                                           <- instructions for coding agents
├── CLAUDE.md                                           <- entry point for Claude Code, pointing to AGENTS.md and VOLUMIO_API.md
├── config.json                                         <- default configuration of the plugin
├── docs                                                <- documentation
│   ├── CHANGELOG.md                                    <- changelog of the plugin
│   ├── DEVELOPMENT.md                                  <- this file
│   └── ROADMAP.md                                      <- roadmap of the development of the plugin
├── i18n                                                <- translation files
...
├── imgs                                                <- images (screenshots) for the README
...
├── index.js                                            <- plugin logic to configure/start/stop the background service
├── install.sh                                          <- install script
├── LICENSE                                             <- full text of the license
├── package.json                                        <- dependencies and scripts only
├── package-lock.json
├── README.md                                           <- README file for the end user
├── res                                                 <- resources for the developer
│   ├── check_uninstall_was_clean.sh                    <- helper script to check that uninstall.sh left no relics
│   └── service_configuration_example.json              <- example of the configuration file accepted by the background service
├── service                                             <- background service
│   ├── bin
│   │   ├── amd64
│   │   │   └── rme-adi2-controller                     <- amd64 (x86_64 64-bit) executable
│   │   ├── armhf
│   │   │   └── rme-adi2-controller                     <- armhf (ARM 32-bit) executable
│   │   └── README.md                                   <- README tracking the provenance of the executable binaries
│   ├── systemd
│   │   ├── 99-rme-adi2-controller.preset               <- preset file for the systemd service
│   │   └── rme-adi2-controller.service                 <- systemd service unit (definition) file
│   └── udev
│       └── 99-rme-adi2-controller.rules                <- udev rules for RME ADI-2 devices
├── test                                                <- tests
│   ├── plugin.test.js                                  <- tests running the plugin as Volumio does
│   └── volumio.js                                      <- fake Volumio used by the tests
├── UIConfig.json                                       <- plugin settings UI
├── uninstall.sh                                        <- uninstall script
├── VERSION                                             <- version of this plugin
├── VOLUMIO_API.md                                      <- description of the Volumio plugin API used by this plugin
└── volumio-plugin.json                                 <- plugin manifest
```

`volumio-plugin.json` describes the plugin: edit it, never `package.json`'s name or version. The package for Volumio is built from it.

## Testing

```bash
# dependencies, for the tests
npm install

# runs the plugin against a fake Volumio instance
npm test

# runs the same checks the store performs on every submission
npx --package=@volumio/plugin-sdk volumio-plugin check .
```

