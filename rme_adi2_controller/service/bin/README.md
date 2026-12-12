# `rme-adi2-controller` Service Executable

This directory contains the service executable files (binaries)
`rme-adi2-controller`
for the architectures supported by Volumio 4:

- `amd64` (aka `x86_64`): AMD/Intel 64-bit processors
- `armhf` (aka `arm`, `armv7l`, `armv8l`, `aarch64`, `arm64`): 32-bit user-land for 32-bit or 64-bit ARM processors

```bash
tree .
.
├── amd64
│   └── rme-adi2-controller
├── armhf
│   └── rme-adi2-controller
└── README.md

sha256sum amd64/rme-adi2-controller
5ab78f5429f914ce42bd04edde8773bdd97cd6a2eae901a3dcc1fc31d2400237  amd64/rme-adi2-controller

file amd64/rme-adi2-controller
amd64/rme-adi2-controller: ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=4a331141f76e67ac51594aaf13cec6b919b435c1, for GNU/Linux 3.2.0, not stripped

sha256sum armhf/rme-adi2-controller
03985ff0314c72db53c1e9950264a5847b42c888dda677e2eb89b8fd73ff2cbd  armhf/rme-adi2-controller

file armhf/rme-adi2-controller
armhf/rme-adi2-controller: ELF 32-bit LSB executable, ARM, EABI5 version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux-armhf.so.3, BuildID[sha1]=d8ab79951e6618a178e35bf2ceb163deff3276b9, for GNU/Linux 3.2.0, not stripped
```

The binary files have been compiled by the author on suitable machines,
corresponding to the above architectures,
using the source code from the
[alsa-rme-adi2-volume-control GitHub repository](https://github.com/pettarin/alsa-rme-adi2-volume-control),
from the following release:

```bash
rme-adi2-controller --version
rme-adi2-controller 4.0.0 (build 2026-12-10)
```
