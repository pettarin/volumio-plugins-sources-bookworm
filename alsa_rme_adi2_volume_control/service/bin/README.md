# `alsa-rme-adi2-volume-control` Service Executable

This directory contains the service executable files (binaries)
`alsa-rme-adi2-volume-control`
for the architectures supported by Volumio 4:

- `amd64` (aka `x86_64`): AMD/Intel 64-bit processors
- `armhf` (aka `arm`, `armv7l`, `armv8l`, `aarch64`, `arm64`): 32-bit user-land for 32-bit or 64-bit ARM processors

```bash
tree .
.
├── amd64
│   └── alsa-rme-adi2-volume-control
├── armhf
│   └── alsa-rme-adi2-volume-control
└── README.md

sha256sum amd64/alsa-rme-adi2-volume-control
b83e714fcaee177aa3163e2e2ed5c01c211e1b16df40a858ca65683cf9201c37  amd64/alsa-rme-adi2-volume-control

file amd64/alsa-rme-adi2-volume-control
amd64/alsa-rme-adi2-volume-control: ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=a2999bb14baf4b524c163f3367fe55d722937f07, for GNU/Linux 3.2.0, not stripped

sha256sum armhf/alsa-rme-adi2-volume-control
b1157b9b648cb4c0e17e775248879cc69da9e74971ae9074885507bfcd09edc9  armhf/alsa-rme-adi2-volume-control

file armhf/alsa-rme-adi2-volume-control
armhf/alsa-rme-adi2-volume-control: ELF 32-bit LSB executable, ARM, EABI5 version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux-armhf.so.3, BuildID[sha1]=87ae1dd6e8551df6f7f34e98d66cac6c2ac225e4, for GNU/Linux 3.2.0, not stripped
```

The binary files have been compiled by the author on suitable machines,
corresponding to the above architectures,
using the source code from the
[alsa-rme-adi2-volume-control GitHub repository](https://github.com/pettarin/alsa-rme-adi2-volume-control),
from the following release:

```bash
alsa-rme-adi2-volume-control --version
alsa-rme-adi2-volume-control 1.2.0 (build 2026-12-01)
```
