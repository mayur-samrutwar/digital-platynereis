# Version notes

Each release has a fixed Git tag. The table identifies the source snapshot for each simulator.

| Version | Experiment | Release commit |
| --- | --- | --- |
| [v2.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/tag/v2.0.0) | Rhythm Lab | [`d2ee92f7619ad97e1868ba536eb0e238b02dfa7f`](https://github.com/mayur-samrutwar/platynereis-swim/commit/d2ee92f7619ad97e1868ba536eb0e238b02dfa7f) |
| [v1.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/tag/v1.0.0) | Swimming Lab | [`4a64695488dce18b835e43d9cff7112d62688923`](https://github.com/mayur-samrutwar/platynereis-swim/commit/4a64695488dce18b835e43d9cff7112d62688923) |

## v2.0.0 · Rhythm Lab · 2026-12-18

**Question** — Can the reconstructed network start a swimming rhythm on its own?

The wiring is unchanged. Rhythm Lab adds voltage-dependent channels, ion pumps, ATP use, ciliary mechanics and a postsynaptic response estimated from a published worm voltage trace. The three candidate rhythm generators lack confirmed cell-specific channel kinetics. Their optional currents are hypotheses.

| Experiment | What happened |
| --- | --- |
| [Baseline](rhythm/results/rest.json) | No neuronal spikes in 60 s. The larva drifted 0.33 µm. |
| [RNA screen](rhythm/results/markers.json) | 125 expression profiles yielded partial marker matches. None of the three exploratory assignments produced spikes in 15 s each. |
| [Strong leech currents](rhythm/results/strongConnected.json) | The three candidates fired 90 spikes. The MC motor neuron and primary ciliary band stayed silent. |
| [Same test with release disabled](rhythm/results/strongDisconnected.json) | The candidates still fired 94 spikes. Both bursts ended at 206 ms at the default time step. |
| [Separate transmission check](rhythm/results/diagnostics.json) | One induced MC spike depolarized 21 of 23 primary band cells. Blocking their acetylcholine response reduced that to zero. |

**The burst did not require synaptic transmission.** Its exact size and duration changed with the integration step. In all four finer-step runs, firing stopped within one second. No trial demonstrated sustained neural control of swimming.

**Why firing stopped is worth investigating.** In [isolated-cell tests](rhythm/results/gradients.csv), keeping ATP constant failed to sustain the discharge. Artificially holding sodium and potassium concentrations fixed sustained rapid firing. This exposes a weakness in the model’s ion balance. The next test is whether realistic ion regulation can maintain stable activity without forcing those concentrations.

[Methods and limitations](rhythm/METHODS.md) · [Standard trials](rhythm/results/summary.csv) · [Reproduction guide](rhythm/README.md)

## v1.0.0 · Swimming Lab · 2026-12-18

The first simulator modeled swimming, light steering and ripple responses. A muscle delay reduced mean absolute error in time to peak appendage lift from 48.4 ms to 23.7 ms across 123 strong startles from nine larvae. Each test held out one larva. The model still started lifting late. Free swimming and steering lacked independent validation.

[Held-out trials](results/held_out_peak.csv) · [Methods and limitations](docs/methods.md)

## Return to a release

Use a clean checkout. The commands below create a new branch at the tagged source and leave `main` untouched. Choose one version. You can replace the tag with its commit hash.

```sh
git fetch origin --tags
git switch -c restore-v2.0.0 v2.0.0
sh rhythm/check.sh
```

For the original simulator, use the following commands instead.

```sh
git fetch origin --tags
git switch -c restore-v1.0.0 v1.0.0
python3 build.py
```

Use `git switch main` to return. Run `git rev-parse HEAD` to verify the active commit. The [last pre-v2 README](https://github.com/mayur-samrutwar/platynereis-swim/commit/4ce8bc3de37b9036241158d059f317bf62b5616d) added the live site link after the first release.
