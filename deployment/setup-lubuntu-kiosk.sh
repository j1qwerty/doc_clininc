#!/usr/bin/env bash
# Run as the intended non-admin kiosk account after installing Chromium and setting up a restricted Lubuntu session.
set -euo pipefail
url=${1:-}
[[ "$url" =~ ^https?://[a-zA-Z0-9.-]+(:[0-9]+)?/?$ ]] || { echo 'Supply the clinic VM endpoint URL'; exit 1; }
if [ "$(id -u)" -eq 0 ]; then echo 'Run as the dedicated kiosk user, not root'; exit 1; fi
browser=$(command -v chromium || command -v chromium-browser || true)
[ -n "$browser" ] || { echo 'Install Chromium first'; exit 1; }
mkdir -p "$HOME/.local/bin" "$HOME/.config/autostart"
cat > "$HOME/.local/bin/clinic-kiosk" <<SCRIPT
#!/usr/bin/env bash
while true; do
  '$browser' --kiosk --no-first-run --disable-session-crashed-bubble --user-data-dir="\$HOME/.local/share/doc-clinic-browser" '$url'
  sleep 3
done
SCRIPT
chmod 700 "$HOME/.local/bin/clinic-kiosk"
cat > "$HOME/.config/autostart/doc-clinic.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Doc Clinic assistant
Exec=$HOME/.local/bin/clinic-kiosk
Terminal=false
DESKTOP
echo 'Kiosk autostart installed. Configure restricted user autologin, navigation restrictions and trusted CA separately. Do not treat browser kiosk as a security boundary.'
