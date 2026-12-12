#!/bin/sh
# Volumio runs this with sh (dash) as root: POSIX sh only, no pipefail.
set -eu

# Name of the plugin
PLUGIN_NAME="rme-adi2-controller"

# Category and plugin directory names under /data/plugins/
PLUGIN_CATEGORY="system_hardware"
PLUGIN_DIRECTORY="rme_adi2_controller"


# ###########################################################################
# DO NOT EDIT BELOW THIS LINE
# ###########################################################################


# ###########################################################################
# CONSTANTS
# ###########################################################################

# Exit codes
EXIT_CODE_OK=0
EXIT_CODE_ERROR=1

# The canonical architecture names in Volumio are "amd64" and "armhf".
#
# Note that on ARM the userspace is always 32-bit,
# even on 64-bit CPUs, hence we set "armhf" for both here.
ARCHITECTURE_CANONICAL_NAME_X86_64="amd64"
ARCHITECTURE_CANONICAL_NAME_ARM="armhf"
ARCHITECTURE_CANONICAL_NAME_AARCH64="armhf"

# Absolute path of the directory containing this script
#SCRIPT_DIRECTORY_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT_DIRECTORY_PATH="/data/plugins/$PLUGIN_CATEGORY/$PLUGIN_DIRECTORY"

# Absolute path of the service/ directory,
# which is expected to contain a child directory
# for each of the canonical architecture names.
SERVICE_DIRECTORY_PATH="$SCRIPT_DIRECTORY_PATH/service"

# Absolute path of the bin/ directory,
# which is expected to contain one sub-directory
# for each of the supported architectures
SERVICE_EXECUTABLE_BIN_DIRECTORY_PATH="$SERVICE_DIRECTORY_PATH/bin"
SERVICE_EXECUTABLE_FILE_NAME="alsa-rme-adi2-volume-control"
SERVICE_EXECUTABLE_FILE_DESTINATION_PATH="/usr/local/bin/$SERVICE_EXECUTABLE_FILE_NAME"

# Absolute path of the service unit file
SERVICE_UNIT_FILE_NAME="alsa-rme-adi2-volume-control.service"
SERVICE_UNIT_FILE_SOURCE_PATH="$SERVICE_DIRECTORY_PATH/systemd/$SERVICE_UNIT_FILE_NAME"
SERVICE_UNIT_FILE_DESTINATION_PATH="/lib/systemd/system/$SERVICE_UNIT_FILE_NAME"
SERVICE_UNIT_FILE_TMP_PATH="/tmp/$SERVICE_UNIT_FILE_NAME"

# Absolute path of the service preset file
SERVICE_PRESET_FILE_NAME="99-alsa-rme-adi2-volume-control.preset"
SERVICE_PRESET_FILE_SOURCE_PATH="$SERVICE_DIRECTORY_PATH/systemd/$SERVICE_PRESET_FILE_NAME"
SERVICE_PRESET_FILE_DESTINATION_PATH="/usr/lib/systemd/system-preset/$SERVICE_PRESET_FILE_NAME"

# Absolute path of the udev rules file
SERVICE_UDEV_RULES_FILE_NAME="99-alsa-rme-adi2-volume-control.rules"
SERVICE_UDEV_RULES_FILE_SOURCE_PATH="$SERVICE_DIRECTORY_PATH/udev/$SERVICE_UDEV_RULES_FILE_NAME"
SERVICE_UDEV_RULES_FILE_DESTINATION_PATH="/etc/udev/rules.d/$SERVICE_UDEV_RULES_FILE_NAME"

# Absolute path of the uninstaller
UNINSTALLER_FILE_PATH="$SCRIPT_DIRECTORY_PATH/uninstall.sh"


# ###########################################################################
# SCRIPT LOGIC STARTS HERE
# ###########################################################################

# Actual exit code
EXIT_CODE=$EXIT_CODE_OK

# Trap for exit codes
on_exit () {
    echo "[INFO] Exit Status: $EXIT_CODE"
    if [ $EXIT_CODE -eq $EXIT_CODE_OK ]
    then
        echo "[INFO] Plugin $PLUGIN_NAME installed correctly"
    else
        # clean up in case of error
        bash "$UNINSTALLER_FILE_PATH"

        echo "[ERRO] Plugin $PLUGIN_NAME failed to install"
    fi
    # required to end the plugin installation
    echo "plugininstallend"
}
trap on_exit EXIT

# Set the correct architecture
ARCHITECTURE=`uname -m`
case "$ARCHITECTURE" in
    amd64|x86_64)
        # 64-bit OS on Intel/AMD 64-bit CPU (PC)
        ARCHITECTURE="$ARCHITECTURE_CANONICAL_NAME_X86_64"
        ;;
    arm|armhf|armv7l|armv8l)
        # 32-bit OS, even on a 64-bit CPU (e.g., Raspberry Pi 3)
        ARCHITECTURE="$ARCHITECTURE_CANONICAL_NAME_ARM"
        ;;
    aarch64|arm64)
        # 64-bit OS on ARM 64-bit CPU (e.g., Raspberry Pi 5)
        ARCHITECTURE="$ARCHITECTURE_CANONICAL_NAME_AARCH64"
        ;;
    *)
        echo "[ERRO] Architecture $ARCHITECTURE has no pre-built executable."
        echo "[ERRO] Supported architectures are: 'amd64', 'armhf'."
        EXIT_CODE=$EXIT_CODE_ERROR
        exit $EXIT_CODE ;
esac
echo "[INFO] Architecture (Volumio): '$ARCHITECTURE'"

echo "[INFO] Uninstall any previous installation ..."
bash "$UNINSTALLER_FILE_PATH"
echo "[INFO] Uninstall any previous installation ... done"

echo "[INFO] Install run dependencies ..."
apt update --yes
apt install --yes --no-install-recommends libasound2 libcjson1
echo "[INFO] Install run dependencies ... done"

echo "[INFO] Copy service executable file ..."
SERVICE_EXECUTABLE_FILE_SOURCE_PATH="$SERVICE_EXECUTABLE_BIN_DIRECTORY_PATH/$ARCHITECTURE/$SERVICE_EXECUTABLE_FILE_NAME"
cp "$SERVICE_EXECUTABLE_FILE_SOURCE_PATH" "$SERVICE_EXECUTABLE_FILE_DESTINATION_PATH"
chmod +x "$SERVICE_EXECUTABLE_FILE_DESTINATION_PATH"
echo "[INFO] Copy service executable file ... done"

echo "[INFO] Install service ..."
cp "$SERVICE_PRESET_FILE_SOURCE_PATH" "$SERVICE_PRESET_FILE_DESTINATION_PATH"
cp "$SERVICE_UNIT_FILE_SOURCE_PATH" "$SERVICE_UNIT_FILE_DESTINATION_PATH"

systemctl daemon-reload
systemctl enable "$SERVICE_UNIT_FILE_NAME"
systemctl disable "$SERVICE_UNIT_FILE_NAME"
echo "[INFO] Install service ... done"

echo "[INFO] Copy udev rules file ..."
cp "$SERVICE_UDEV_RULES_FILE_SOURCE_PATH" "$SERVICE_UDEV_RULES_FILE_DESTINATION_PATH"
udevadm control --reload-rules
udevadm trigger
echo "[INFO] Copy udev rules file ... done"

# The required
# echo "plugininstallend"
# to end the plugin install will be called by the on_exit trap handler
EXIT_CODE=$EXIT_CODE_OK
exit $EXIT_CODE
