# Rhythm Lab · v2.0.0

From this folder, run `sh check.sh` with Python 3.10+ and Node 20+. Open the generated **Rhythm Lab.html** in a modern browser. Everything runs locally.

Choose **Experiment** and click a candidate cell to follow its voltage. The **ⓘ** view compares completed trials and the measured response. To see the failed startup burst, enable **Pause after first spike** and choose **Leech · 2× ratio**. The default uses no added pacemaker currents.

## What happened

The 60 s baseline produced zero neuronal spikes and 0.33 µm of net drift. The three exploratory RNA assignments gave no spikes in 15 s each. The strongest leech currents produced a short discharge with and without synaptic transmission. It stopped before one second, even in finer time-step tests. MC and the main ciliary band never spiked in these trials. We found no sustained rhythm or directed swimming.

One separate test triggered a spike in MC. Voltage rose in 21 of 23 primary band cells. With their acetylcholine response blocked, none responded. This checks transmission inside the model. It cannot establish that the biological pathway has the same strength.

## Reproduce

The [shared connectome](../data/) and [version](../VERSION) live at the repository root.

- `sh check.sh` audits the contacts and results, repeats the receptor and transmission checks, and rebuilds the HTML.
- `sh reproduce.sh` reruns the full experiment, replacing the saved results. Allow several minutes.
- [Methods and evidence](METHODS.md) describes assumptions, raw sources, reduced data and limitations.
- [Trial summary](results/summary.csv), [isolated cells](results/isolated.csv), [ion controls](results/gradients.csv) and [marker overlap](results/markers.json) contain the main results. The two strongest stress tests have separate CSV and JSON files named strongConnected and strongDisconnected.

No swimming recordings, learned weights, periodic drive or scripted behavior enter the engine. One published postsynaptic voltage trace calibrates a local synaptic response. Ion channel kinetics and most synaptic properties are estimates.
