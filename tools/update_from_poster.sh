#!/usr/bin/env bash
# Refresh the page's copies of the poster and its figures after the poster is rebuilt.
#
#   tools/update_from_poster.sh [POSTER_DIR]     (default: ../Zema_opt/poster)
#
# Writes
#   assets/poster.pdf               the poster itself
#   assets/figures/<name>.svg       the poster's figures, converted with pdftocairo
#   assets/poster-preview.jpg       the whole poster, 1200 px wide
#   assets/social-card.png          title + summary box, 1200 x 630 (og:image)
# Needs poppler (pdftocairo, pdftoppm) and uv (for Pillow, to pad the social card).
# The two implementation figures are not on the poster: see tools/make_figures.py.
set -euo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
POSTER="${1:-$HERE/../Zema_opt/poster}"
POSTER="$(cd "$POSTER" && pwd)"

cp "$POSTER/poster.pdf" "$HERE/assets/poster.pdf"

for f in links evidence pretrain_delta pretrain_final sign finetune; do
  pdftocairo -svg "$POSTER/assets/$f.pdf" "$HERE/assets/figures/$f.svg"
done

pdftoppm -jpeg -jpegopt quality=88 -scale-to-x 1200 -scale-to-y -1 -singlefile \
  "$POSTER/poster.pdf" "$HERE/assets/poster-preview"

# Social card: the poster's top 480 px at 1200 px wide (title, authors and the
# summary box), padded with white to the 1.91:1 shape link previews use.
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pdftoppm -png -scale-to-x 1200 -scale-to-y -1 -x 0 -y 0 -W 1200 -H 480 -singlefile \
  "$POSTER/poster.pdf" "$TMP/top"
uv run --no-project --with pillow python - "$TMP/top.png" "$HERE/assets/social-card.png" <<'EOF'
import sys
from PIL import Image
top = Image.open(sys.argv[1]).convert("RGB")
card = Image.new("RGB", (1200, 630), "white")
card.paste(top, (0, (630 - top.height) // 2))
card.save(sys.argv[2], optimize=True)
EOF

echo "Updated assets from $POSTER"
