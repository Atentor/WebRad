#!/bin/sh
set -eu

mime_dir=/usr/share/mime
mime_file=$mime_dir/packages/webrad-project.xml
icon_dir=/usr/share/icons/hicolor/512x512/mimetypes
icon_file=$icon_dir/application-x-webrad-project.png
resources=/usr/lib/webrad/resources

case "${1:-}" in
  configure|[1-9]*)
    mkdir -p "$mime_dir/packages" "$icon_dir"
    ln -sfn "$resources/webrad-project.xml" "$mime_file"
    ln -sfn "$resources/Icon.png" "$icon_file"
    ;;
  remove|purge|0)
    rm -f "$mime_file" "$icon_file"
    ;;
  *) exit 0 ;;
esac

if command -v update-mime-database >/dev/null 2>&1; then
  update-mime-database "$mime_dir"
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database /usr/share/applications
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -t /usr/share/icons/hicolor || true
fi
