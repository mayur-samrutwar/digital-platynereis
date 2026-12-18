# Reproducing the spontaneous activity experiment

[Project overview](../README.md) · [Methods and evidence](METHODS.md) · [Version history](../CHANGELOG.md)

## Verify the saved results

From the repository root, use Python 3.10 or later and Node.js 20 or later.

```sh
sh rhythm/check.sh
```

This checks the [reconstructed contacts](../data/contacts.csv), verifies the saved trials, repeats the receptor and transmission checks, and builds the standalone HTML file in this directory. Open the generated file in a browser. The simulation runs locally.

## Inspect the burst

1. Choose **Experiment** and select one of the three candidate neurons.
2. Enable **Pause after first spike** and choose **Leech · 2× ratio**. This starts a new trial with experimental currents borrowed from a leech model.
3. Compare the voltage of the selected neuron with that of motor neuron MC. Repeat with **No synaptic release** and the same seed.
4. Open **ⓘ** to compare the saved trials and the measured postsynaptic response.

## Rerun the experiment

```sh
sh rhythm/reproduce.sh
python3 docs/plot_spikes.py
```

The first command replaces the saved results with fresh runs. Allow several minutes. The second redraws the spike raster in the project README from the two saved event logs.

- [Standard trials](results/summary.csv) cover the baseline, channel hypotheses and control conditions.
- [Release enabled](results/strongConnected.json) and [release blocked](results/strongDisconnected.json) contain the stress-test settings, counters and spike times.
- [Isolated cells](results/isolated.csv) and [ion controls](results/gradients.csv) test whether discharges persist without network input.
- [Marker overlap](results/markers.json) records which gene-expression profiles partially match the candidate neurons.
- [Transmission checks](results/diagnostics.json) record the response to a separately induced MC spike.

The [methods](METHODS.md) distinguish measured data, fitted parameters and exploratory assumptions. No swimming recordings, learned weights or stimulus schedule enter the baseline.
