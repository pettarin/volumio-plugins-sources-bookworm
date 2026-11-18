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
2ffe5dff8acc790a3243801930516ae20bf1920f622c4bb2685c5c8a716014c0  amd64/alsa-rme-adi2-volume-control

file amd64/alsa-rme-adi2-volume-control
amd64/alsa-rme-adi2-volume-control: ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=aec0cbb82af0f87df5c6178732c50f707d370ff6, for GNU/Linux 3.2.0, not stripped

sha256sum armhf/alsa-rme-adi2-volume-control
bc18faa7ba61f68b7769de47ba7993772353940f2eca92ff8d3af90de76e0262  armhf/alsa-rme-adi2-volume-control

file armhf/alsa-rme-adi2-volume-control
armhf/alsa-rme-adi2-volume-control: ELF 32-bit LSB executable, ARM, EABI5 version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux-armhf.so.3, BuildID[sha1]=3703ad7b501983414a218e5af8c63ba63f170fee, for GNU/Linux 3.2.0, not stripped
```

The binary files have been compiled by the author on suitable machines,
corresponding to the above architectures,
using the source code from the
[alsa-rme-adi2-volume-control GitHub repository](https://github.com/pettarin/alsa-rme-adi2-volume-control),
from the following release:

```bash
alsa-rme-adi2-volume-control --version
alsa-rme-adi2-volume-control 1.0.2 (build 2026-11-18)
```
