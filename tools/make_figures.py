#!/usr/bin/env python3
"""Draw the two implementation figures of the project page (not on the poster).

    uv run --no-project --with matplotlib --with numpy python tools/make_figures.py

writes assets/figures/rank_local.svg and assets/figures/overlap.svg. Style, fonts
and colours follow the poster's make_figures.py (Paul Tol "vibrant", Lato), and the
figures are drawn at the poster figures' width (27 cm), so they share their scale.

Both are schematics of Appendix E of the paper:
  * rank_local (E.2): a simulated batch of 4 ranks x 8 examples; the degrees of
    freedom and the relative errors (255 / 4.43%, 252 / 4.45%) are those of the
    paper's setting, B = 256 on W = 4 ranks.
  * overlap (E.4): one optimizer step on one GPU, with toy timings (forward 1 unit
    per layer, backward 2, sending one layer's S1 or S2 0.6, buckets of two layers).
"""

import os
import subprocess
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, Rectangle

OUT = Path(__file__).resolve().parent.parent / "assets" / "figures"
OUT.mkdir(parents=True, exist_ok=True)
CM = 1 / 2.54

MEAN = "#009988"     # S1, the mean (it is the gradient AdamW also reduces)   teal
DISP = "#ee3377"     # S2 / M2, the dispersion: ZEMA's extra statistic        magenta
MAXC = "#ee7733"     # the MAX round of exact pooling                         orange
WAIT = "#cc3311"     # GPU idle, waiting for the network                      red
FWD = "#e2e2e2"
BWD = "#8a8a8a"
GRID = "#bbbbbb"
TEXT = "#242424"
TEXT2 = "#666666"


def _use_lato():
    family = "DejaVu Sans"
    for name in ("Lato-Regular.ttf", "Lato-Bold.ttf"):
        try:
            path = subprocess.run(["kpsewhich", name], capture_output=True,
                                  text=True, check=False).stdout.strip()
        except FileNotFoundError:
            path = ""
        if path:
            font_manager.fontManager.addfont(path)
            family = "Lato"
    return family


plt.rcParams.update({
    "font.family": _use_lato(),
    "mathtext.fontset": "dejavusans",
    "font.size": 16,
    "axes.titlesize": 17,
    "axes.labelsize": 16,
    "xtick.labelsize": 15,
    "ytick.labelsize": 15,
    "axes.edgecolor": "#9a9a9a",
    "axes.linewidth": 1.1,
    "axes.labelcolor": TEXT,
    "xtick.color": TEXT2,
    "ytick.color": TEXT2,
    "axes.titlecolor": TEXT,
    "text.color": TEXT,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "legend.frameon": False,
    "svg.fonttype": "path",
    "savefig.facecolor": "white",
})


def save(fig, name):
    path = OUT / f"{name}.svg"
    fig.savefig(path, bbox_inches="tight", pad_inches=0.06, metadata={"Date": None})
    if os.environ.get("PREVIEW_DIR"):          # optional PNG copies, for checking
        fig.savefig(Path(os.environ["PREVIEW_DIR"]) / f"{name}.png", dpi=110,
                    bbox_inches="tight", pad_inches=0.06)
    plt.close(fig)
    print("wrote", path)


def box(ax, x, y, w, h, label, color, fs=15):
    """Rounded box in a light tint of `color`, with a coloured edge and dark text."""
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.09",
                                facecolor=matplotlib.colors.to_rgba(color, 0.16),
                                edgecolor=color, linewidth=2.2))
    ax.text(x + w / 2, y + h / 2, label, ha="center", va="center", fontsize=fs)


def arrow(ax, x0, x1, y, label=None):
    ax.add_patch(FancyArrowPatch((x0, y), (x1, y), arrowstyle="-|>", mutation_scale=16,
                                 color=TEXT2, linewidth=1.6, shrinkA=0, shrinkB=0))
    if label:
        ax.text((x0 + x1) / 2, y + 0.2, label, ha="center", va="bottom", fontsize=13,
                color=TEXT2)


# ------------------------------------------------ E.2 rank-local pooling ---
def fig_rank_local():
    W, n = 4, 8
    rng = np.random.default_rng(11)
    g = 0.6 + rng.standard_normal((W, n))      # i.i.d. examples, shuffled onto ranks
    g = np.sort(g, axis=1)
    m = g.mean()
    gw = g.mean(axis=1)
    off = np.linspace(-0.27, 0.27, n)

    fig = plt.figure(figsize=(27 * CM, 13.2 * CM))
    gs = fig.add_gridspec(2, 2, height_ratios=[3.0, 1.55], hspace=0.12, wspace=0.06,
                          left=0.07, right=0.995, top=0.8, bottom=0.0)
    titles = [("Exact pooling", "spread around the global mean"),
              ("Rank-local pooling (ours)", "spread around each GPU's own mean")]
    for k in range(2):
        ax = fig.add_subplot(gs[0, k])
        for w in range(W):
            x = w + off
            ref = np.full(n, m) if k == 0 else np.full(n, gw[w])
            ax.vlines(x, ref, g[w], color=DISP, linewidth=2.2, alpha=0.85, zorder=2)
            ax.plot(x, g[w], "o", color=TEXT2, markersize=7.5, markeredgecolor="white",
                    markeredgewidth=1.0, zorder=3)
            if k == 1:
                ax.plot([w - 0.36, w + 0.36], [gw[w], gw[w]], color=MEAN, linewidth=3.2,
                        solid_capstyle="butt", zorder=4)
                ax.plot([w + 0.41, w + 0.41], [m, gw[w]], color=GRID, linewidth=6,
                        solid_capstyle="butt", zorder=1)
        if k == 0:
            ax.plot([-0.45, W - 0.55], [m, m], color=MEAN, linewidth=3.2, zorder=4)
            ax.text(W - 0.48, m, "global\nmean $m$", color=MEAN, fontsize=14.5,
                    va="center", ha="left", linespacing=1.0)
            ax.set_ylabel("per-example gradient $g^{(n)}$\n(one coordinate)",
                          linespacing=1.1)
        else:
            ax.plot([-0.45, W - 0.55], [m, m], color=TEXT2, linewidth=1.4,
                    linestyle=(0, (4, 3)), zorder=1)
            ax.text(W - 0.48, m, "$m$", color=TEXT2, fontsize=14.5, va="center")
            j = int(np.argmax(np.abs(gw - m)))
            ax.annotate("between GPUs:\ndropped", xy=(j + 0.45, (m + gw[j]) / 2),
                        xytext=(j + 0.62, m - 1.75), fontsize=14, color=TEXT2,
                        ha="left", va="center", linespacing=1.0,
                        arrowprops=dict(arrowstyle="-", color=TEXT2, linewidth=1.1))
            ax.text(0.33, gw[0] + 0.14, r"$\bar g_w$", color=MEAN, fontsize=15,
                    va="bottom", ha="left")
            ax.tick_params(labelleft=False)
        ax.text(0.0, 1.13, titles[k][0], transform=ax.transAxes, fontsize=16,
                fontweight="bold", va="bottom")
        ax.text(0.0, 1.03, titles[k][1], transform=ax.transAxes, fontsize=14.5,
                color=TEXT2, va="bottom")
        ax.set_xticks(range(W), [f"GPU {w}" for w in range(W)])
        ax.tick_params(axis="x", length=0, labelcolor=TEXT)
        ax.set_xlim(-0.55, W + 0.35)
        ax.set_ylim(-2.1, 3.2)
        ax.set_yticks([])
        ax.spines["left"].set_visible(False)
        ax.grid(False)

    # the collectives each estimator needs, and what it costs in degrees of freedom
    for k in range(2):
        ax = fig.add_subplot(gs[1, k])
        ax.set_xlim(0, 10)
        ax.set_ylim(0, 3.0)
        ax.axis("off")
        if k == 0:
            box(ax, 0.1, 1.55, 2.6, 1.0, "SUM means", MEAN)
            arrow(ax, 2.75, 3.65, 2.05, "wait")
            box(ax, 3.7, 1.55, 2.6, 1.0, "MAX scale", MAXC)
            arrow(ax, 6.35, 7.25, 2.05, "wait")
            box(ax, 7.3, 1.55, 2.6, 1.0, "SUM $M_2$", DISP)
            ax.text(0.1, 0.75, "3 chained rounds per step", fontsize=14.5, va="center")
            ax.text(0.1, 0.15, r"$\nu = 255$ degrees of freedom, $\sigma$ error 4.43%",
                    fontsize=14.5, va="center", color=TEXT2)
        else:
            box(ax, 0.1, 1.55, 2.6, 1.0, "SUM $S_1$", MEAN)
            ax.text(3.2, 2.05, r"$\parallel$", fontsize=20, ha="center", va="center", color=TEXT2)
            box(ax, 3.7, 1.55, 2.6, 1.0, "SUM $S_2$", DISP)
            ax.text(6.55, 2.05, "no dependency:\nboth leave at once", fontsize=13,
                    va="center", ha="left", color=TEXT2, linespacing=1.05)
            ax.text(0.1, 0.75, r"2 independent rounds;  $M_2 = S_2 - S_1^2\,W/B$ locally",
                    fontsize=14.5, va="center")
            ax.text(0.1, 0.15, r"$\nu = 252$ degrees of freedom, $\sigma$ error 4.45%",
                    fontsize=14.5, va="center", color=TEXT2)

    h = [plt.Line2D([], [], marker="o", color=TEXT2, linestyle="none", markersize=7.5,
                    markeredgecolor="white"),
         plt.Line2D([], [], color=MEAN, linewidth=3.2),
         plt.Line2D([], [], color=DISP, linewidth=2.2),
         plt.Line2D([], [], color=GRID, linewidth=6)]
    fig.legend(h, ["one example", "mean", "deviation, summed into $M_2$",
                   "between-GPU part"],
               loc="upper center", bbox_to_anchor=(0.53, 1.0), ncol=4, fontsize=14.5,
               handlelength=1.5, columnspacing=1.5, borderaxespad=0)
    save(fig, "rank_local")


# ------------------------------------------------ E.4 overlapped reduction ---
def fig_overlap():
    L = 6                      # layers
    F, Bk = 1.0, 2.0           # forward / backward time per layer
    s = 0.6                    # time to send one layer's S1 (or S2)
    bucket = 2                 # layers per bucket
    pre = 4.8                  # micro-batches 1-7, drawn compressed
    t_fwd = pre + 0.3
    t_bwd = t_fwd + L * F
    t_end = t_bwd + L * Bk
    upd = 0.8
    # when each bucket's sums are final: once the last micro-batch's backward has
    # passed its lowest layer (backward runs from layer L down to layer 1)
    final = [t_bwd + (i + 1) * bucket * Bk for i in range(L // bucket)]
    bs = bucket * s

    def schedule(kind):
        """Network transfers (start, length, colour) and the time the update starts."""
        net = []
        if kind == "after":
            net = [(t_end, L * s, MEAN), (t_end + L * s, L * s, DISP)]
        elif kind == "exact":
            t = 0
            for f in final:                                # round 1 overlaps
                t = max(t, f)
                net.append((t, bs, MEAN))
                t += bs
            net.append((t, 0.6, MAXC))                     # rounds 2 and 3 cannot
            net.append((t + 0.6, L * s, DISP))
        else:                                              # rank-local, bucketed
            t = 0
            for f in final:
                t = max(t, f)
                net += [(t, bs, MEAN), (t + bs, bs, DISP)]
                t += 2 * bs
        done = max(a + b for a, b, _ in net)
        return net, max(done, t_end)

    rows = [("after", "No overlap", "reduce after the backward pass"),
            ("exact", "Exact pooling + overlap", "only round 1 can start early"),
            ("bucket", "Rank-local pooling + buckets (ours)",
             "both sums leave as soon as their layers are final")]
    gap, lane, h = 2.05, 0.6, 0.5
    fig, ax = plt.subplots(figsize=(27 * CM, 13.0 * CM))
    fig.subplots_adjust(left=0.08, right=0.995, top=0.86, bottom=0.02)
    y_bot = -(len(rows) - 1) * gap - lane - 0.5
    ax.set_xlim(-0.2, 32.5)                 # fixed first: the headers are measured
    ax.set_ylim(y_bot - 0.1, h / 2 + 0.75)
    renderer = fig.canvas.get_renderer()
    ends = []
    for r, (kind, name, sub) in enumerate(rows):
        y = -r * gap                      # GPU lane; network lane below it
        yn = y - lane
        net, t_upd = schedule(kind)
        ends.append(t_upd + upd)
        # row header: bold name, then the grey gloss right after it
        hdr = ax.text(0, y + h / 2 + 0.2, name, fontsize=16.5, fontweight="bold",
                      va="bottom")
        x1 = hdr.get_window_extent(renderer).transformed(ax.transData.inverted()).x1
        ax.text(x1 + 0.4, y + h / 2 + 0.2, sub, fontsize=15, color=TEXT2, va="bottom")
        # lane labels
        ax.text(-0.5, y, "GPU", fontsize=14, color=TEXT2, ha="right", va="center")
        ax.text(-0.5, yn, "network", fontsize=14, color=TEXT2, ha="right", va="center")
        # GPU lane
        ax.add_patch(Rectangle((0, y - h / 2), pre, h, facecolor="#f4f4f4",
                               edgecolor="#d0d0d0", hatch="////", linewidth=0.8))
        ax.text(pre / 2, y, "micro-batches 1–7", ha="center", va="center",
                fontsize=13, color=TEXT2,
                bbox=dict(facecolor="#f4f4f4", edgecolor="none", pad=1.0))
        ax.add_patch(Rectangle((t_fwd, y - h / 2), L * F, h, facecolor=FWD,
                               edgecolor="white", linewidth=1.2))
        ax.text(t_fwd + L * F / 2, y, "forward", ha="center", va="center", fontsize=14)
        for i in range(L):
            x = t_bwd + i * Bk
            ax.add_patch(Rectangle((x, y - h / 2), Bk, h, facecolor=BWD,
                                   edgecolor="white", linewidth=1.2))
            ax.text(x + Bk / 2, y, f"L{L - i}", ha="center", va="center", fontsize=14,
                    color="white", fontweight="bold")
        if t_upd > t_end:
            ax.add_patch(Rectangle((t_end, y - h / 2), t_upd - t_end, h,
                                   facecolor=matplotlib.colors.to_rgba(WAIT, 0.16),
                                   edgecolor=WAIT, hatch="xx", linewidth=1.2))
        ax.add_patch(Rectangle((t_upd, y - h / 2), upd, h, facecolor=TEXT,
                               edgecolor="white", linewidth=1.2))
        # network lane
        ax.plot([0, 32.4], [yn, yn], color="#e4e4e4", linewidth=1, zorder=0)
        for a, b, c in net:
            ax.add_patch(Rectangle((a, yn - h * 0.4), b, h * 0.8, facecolor=c,
                                   edgecolor="white", linewidth=1.0))
        if kind == "bucket":
            for i, f in enumerate(final):
                hi = L - i * bucket
                ax.text(f + bs, yn - h * 0.5, f"L{hi}, L{hi - 1}", ha="center",
                        va="top", fontsize=13, color=TEXT2)

    # where the slowest schedule ends, carried down, and what bucketing saves
    ax.plot([ends[0], ends[0]], [h / 2 + 0.05, y_bot], color=TEXT2, linewidth=1.2,
            linestyle=(0, (4, 3)), zorder=0)
    for r, e in enumerate(ends[1:], start=1):
        ax.plot([e, e], [-r * gap + h / 2 + 0.05, -r * gap - lane - 0.3], color=TEXT,
                linewidth=1.4, zorder=0)
    yb = -(len(rows) - 1) * gap - lane
    ax.add_patch(FancyArrowPatch((ends[0], yb), (ends[-1], yb), arrowstyle="<|-|>",
                                 mutation_scale=13, color=TEXT, linewidth=1.4,
                                 shrinkA=0, shrinkB=0))
    ax.text((ends[0] + ends[-1]) / 2, yb - 0.12, "saved", ha="center", va="top",
            fontsize=14.5)

    ax.axis("off")
    hd = [Rectangle((0, 0), 1, 1, facecolor=FWD),
          Rectangle((0, 0), 1, 1, facecolor=BWD),
          Rectangle((0, 0), 1, 1, facecolor=TEXT),
          Rectangle((0, 0), 1, 1, facecolor=matplotlib.colors.to_rgba(WAIT, 0.16),
                    edgecolor=WAIT, hatch="xx"),
          Rectangle((0, 0), 1, 1, facecolor=MEAN),
          Rectangle((0, 0), 1, 1, facecolor=DISP),
          Rectangle((0, 0), 1, 1, facecolor=MAXC)]
    fig.legend(hd, ["forward", "backward of layer (fused kernel)", "optimizer update",
                    "GPU waits", "send $S_1$ (mean)", "send $S_2$ (dispersion)",
                    "MAX round"],
               loc="upper center", bbox_to_anchor=(0.5, 1.03), ncol=4, fontsize=14.5,
               handlelength=1.2, handleheight=0.9, columnspacing=1.3, borderaxespad=0)
    save(fig, "overlap")


if __name__ == "__main__":
    fig_rank_local()
    fig_overlap()
