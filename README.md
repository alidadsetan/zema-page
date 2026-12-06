# Project page: ZEMA: Confidence-Calibrated Signed Descent with Only One State

Static project page for the OPT 2026 (NeurIPS 2026 workshop) paper by Ali Dadsetan,
Domenic Rosati and Frank Rudzicz, served at <https://alidadsetan.github.io/zema-page/>.

- Paper: [OpenReview (OPT 2026)](https://openreview.net/forum?id=lW3IYfdGWk) · [arXiv:2611.04987](https://arxiv.org/abs/2611.04987)
- Code: <https://github.com/alidadsetan/zema>
- Poster: [assets/poster.pdf](assets/poster.pdf)

The page is a single `index.html` (no build step). It follows the poster's blocks and its
Paul Tol "vibrant" palette, and adds two illustrated sections on the implementation
(rank-local pooling, Appendix E.2; overlapping the reduction with the backward pass,
Appendix E.4). Math is rendered with KaTeX from a CDN.

## Updating the assets

- After rebuilding the poster (`../Zema_opt/poster`), run `tools/update_from_poster.sh`.
  It copies `poster.pdf`, converts the poster figures to SVG (`pdftocairo -svg`), and
  re-renders `assets/poster-preview.jpg` and the link-preview image `assets/social-card.png`.
- The two implementation figures are not on the poster. Regenerate them with
  `uv run --no-project --with matplotlib --with numpy python tools/make_figures.py`.
