#!/bin/bash

echo ""
ls /etc/udev/rules.d/*alsa-rme*

echo ""
ls /usr/local/bin/*alsa-rme-*

echo ""
ls /lib/systemd/system/*alsa-rme*

echo ""
ls /usr/lib/systemd/system-preset/*alsa-rme*

echo ""
systemctl status rme-adi2-controller.service
