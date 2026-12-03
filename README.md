# Six GCP placement algorithms — video walkthrough

Open `index.html` in Chrome or Edge. No server, internet connection or installation is required for playback or browser video export.

- **Play / Pause:** watch the full sequence.
- **Chapter:** jump to one of the six methods or the shared math.
- **Shot length:** choose 1, 2 or 3 seconds per shot.
- **Timeline:** scrub manually.
- **Export 1080p video:** record and download the entire walkthrough at 1920 × 1080. The browser uses MP4 when supported, otherwise WebM. Keep the tab visible until export completes. Cancel discards the recording.

The supplied MP4 is H.264, 1920 × 1080, 30 fps, 81 seconds, silent. It contains 27 three-second shots:

| Time | Chapter |
| --- | --- |
| 0–6 s | Weighted GDOP, observation matrix, elevation-aware distance |
| 6–18 s | Greedy GDOP ranking |
| 18–30 s | Regular grid snapped to feasible candidates |
| 30–42 s | K-medoids, coverage objective and accepted swaps |
| 42–54 s | Constrained CVT, Voronoi cells, weighted centroids and projection |
| 54–66 s | Boundary anchoring + K-medoids |
| 66–78 s | Boundary anchoring + CVT |
| 78–81 s | Six-layout comparison |

## Mathematics and scope

The six methods and objective definitions follow the user's `dem_gcp_opt.py` and verification write-up. This is a new, deliberately small, deterministic teaching example, not a rerun of the large research simulation or a visual of the live flight-path optimizer. It uses 103 feasible candidate sites on synthetic terrain, six GCPs, elevation scaling λ = 2 and site-cost weight β = 0.3. Weights on terrain demands sum to one. Camera observations are filtered by footprint and incidence; an illustrative exclusion patch and slope threshold constrain placement. Full raster DSM ray tracing and the target-resolution filter are not part of this teaching scene.

- **Weighted GDOP:** accumulate unit-vector outer products weighted by relative range and incidence, then compute the square root of the inverse-matrix trace. The reference height is 80 m. The sign convention of unit vectors does not change their outer products.
- **Greedy:** select the six lowest individual weighted GDOP values without enforcing spacing.
- **Grid:** choose a rectangular target arrangement by cell aspect ratio, then snap targets to unique feasible candidates using horizontal distance. It does not minimize GDOP or enforce spacing.
- **K-medoids:** minimize weighted mean elevation-aware coverage distance divided by L0, plus β times the mean normalized site GDOP. Enforce horizontal separation and accept improving swaps. The optional hull penalty is zero here.
- **CVT:** assign terrain demands by elevation-aware distance; compute density-weighted centroids; project each centroid into its feasible candidate cell using squared normalized distance plus site cost and spacing constraints. Its reported energy uses squared coverage distances, unlike the K-medoids objective. Discrete constrained projection is not presented as guaranteeing monotonic energy decrease.
- **Edge variants:** optimize four anchors using a separate boundary-demand p-median objective restricted to a boundary band, then lock them while optimizing two interior sites. Boundary heights in this example come from the analytic teaching terrain.

The source research script uses randomized multi-start seeding; this walkthrough uses one deterministic demand-gain seed to make movements reproducible. Scores in the video are computed from the example, not copied from the verification report. A low GDOP or coverage distance is not a measurement of survey RMSE.

## Re-render directly to MP4

The optional Node script needs Playwright/Chromium and FFmpeg. The standalone HTML does not require these dependencies.

```powershell
node render-math-video.cjs --output six-gcp-algorithms-1080p.mp4
node render-math-video.cjs --seconds 1 --output six-gcp-algorithms-fast.mp4
node render-math-video.cjs --chapter "K-medoids" --output k-medoids-1080p.mp4
node render-math-video.cjs --check
```

The renderer samples 12 animation frames per second and outputs a 30 fps MP4; use `--fps 30` to render every output frame. Each shot lasts exactly the chosen number of seconds. Set `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH`, or `FFMPEG_PATH` if tools are not installed in standard locations. The script also recognizes the existing Codex browser installation on this machine.

Checks cover normalized demand weights, unique selections, spacing for the constrained methods, fixed anchors, greedy ranking, strictly improving K-medoids swaps, and an independent Gaussian-Jordan inverse check of every displayed candidate GDOP. Browser page errors are checked, and every shot is rendered during validation.

## Publish this project

Run `./Publish-ToGitHub.ps1` in PowerShell. It creates `quinteroer/gdop-math-visualizer`, pushes main, and enables GitHub Pages. It uses your existing GitHub CLI or Git Credential Manager login. No token is stored in this repository. The script verifies the account and remote before publishing.
