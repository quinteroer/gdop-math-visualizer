# GCP placement explorer

Interactive walkthrough of six ground-control-point (GCP) placement algorithms scored with weighted GDOP, on one small synthetic terrain. Open `index.html` in any modern browser: no server, install or internet needed.

- **Algorithms:** greedy GDOP, regular grid, K-medoids, constrained CVT, edge + K-medoids, edge + CVT. Switch with the tabs or keys `1`–`6`.
- **Step through each optimizer** with the slider or `←`/`→`: K-medoids swaps (J before → after) and CVT iterations (centroids → projection).
- **Live parameters:** number of sites M, elevation scale λ, site-cost weight β, minimum spacing. Everything recomputes in the browser.
- **Layers:** GDOP heatmap, coverage cells (nearest-GCP regions), terrain.
- **Site inspector:** hover or click a candidate to see which cameras see it, its weighted GDOP, slope and site cost.
- **Comparison:** final J, mean GDOPw and layout for all six methods at the current settings.

`film.html` is the original 81-second canvas walkthrough, and `six-gcp-algorithms-1080p.mp4` is its rendered video.

## Math

- **Weighted GDOP:** `GDOPw = √trace[(Σ wᵢ uᵢ uᵢᵀ)⁻¹]`, with `wᵢ = (80/rᵢ)² cos²(incidenceᵢ)` over cameras whose footprint and incidence pass the filter.
- **Elevation-aware distance:** `d_λ(a,b) = √(Δx² + Δy² + λ²Δz²)`; `L₀ = √(area / M)`.
- **K-medoids:** `J = Σ w_q min d_λ(q,s)/L₀ + β·mean g(s)`, `g = GDOPw / median GDOPw`; improving swaps only, with horizontal spacing.
- **CVT:** weighted centroids of nearest-generator cells, projected onto feasible sites by `d_λ²/L₀² + β g` with spacing. Its energy uses squared distances, so it is not directly comparable to J, and discrete projection does not guarantee a monotone decrease.
- **Edge variants:** four boundary anchors from a boundary p-median problem, locked, then interior sites optimized.

## Scope

A small deterministic teaching example (one start, synthetic terrain, ~100 feasible sites), not the multi-start research simulation and not the live flight-path optimizer. Weighted GDOP measures geometry, not survey RMSE. No DSM ray tracing or target-resolution filter.

## Re-render the video

`film.html` drives the optional renderer (needs Playwright + FFmpeg; set `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` or `FFMPEG_PATH` if they are not in standard locations):

```
node render-math-video.cjs --check
node render-math-video.cjs --output six-gcp-algorithms-1080p.mp4
```
