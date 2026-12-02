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
9ec100c690be86f39f6fd5612ca8db187311ec860ba242cb3df094906a5ff210  amd64/alsa-rme-adi2-volume-control

file amd64/alsa-rme-adi2-volume-control
amd64/alsa-rme-adi2-volume-control: ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=bacc2511e478c0531b979cb620e0bf035963dabc, for GNU/Linux 3.2.0, not stripped

sha256sum armhf/alsa-rme-adi2-volume-control
aae98a30cfa625ad36a7a6520f05675f51e857253f9d4ce7fe5aec6bd59646fd  armhf/alsa-rme-adi2-volume-control

file armhf/alsa-rme-adi2-volume-control
armhf/alsa-rme-adi2-volume-control: ELF 32-bit LSB executable, ARM, EABI5 version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux-armhf.so.3, BuildID[sha1]=cc382f4309748ea0411cdc65bfd849be23ffb979, for GNU/Linux 3.2.0, not stripped
```

The binary files have been compiled by the author on suitable machines,
corresponding to the above architectures,
using the source code from the
[alsa-rme-adi2-volume-control GitHub repository](https://github.com/pettarin/alsa-rme-adi2-volume-control),
from the following release:

```bash
alsa-rme-adi2-volume-control --version
alsa-rme-adi2-volume-control 2.0.0 (build 2026-12-02)
```
