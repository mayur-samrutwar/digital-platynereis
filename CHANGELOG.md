# Version history

[Neural control of swimming in *Platynereis dumerilii*](README.md)

The project follows one question across versions. How much of the larva’s behavior can we explain from its wiring and cellular physiology? Each row links to the exact source used for that stage of the experiment.

A **major** release introduces a new experimental direction or mechanism, such as the move to finite extracellular fluid in v3.0.0. A **minor** release advances the same approach, such as v3.1.0. A **patch** release corrects a bug, calculation or documentation, such as v3.1.2. Version numbers track changes in method. They do not measure biological fidelity.

| Version | Date | Change in the experiment | Main finding | Release commit |
| --- | --- | --- | --- | --- |
| [v3.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/tag/v3.0.0) | 2026-12-18 | Coupled neurons through finite fluid and added an annelid pump and membrane model. | A transient discharge persisted without synaptic release. Changing initial ion levels eliminated it during the same minute. | [`3f76802`](https://github.com/mayur-samrutwar/platynereis-swim/commit/3f76802f0f7b1bdba70eafc2ad017df8d7eda7f2) |
| [v2.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/tag/v2.0.0) | 2026-12-18 | Removed the assumed swimming drive and modeled ion currents, ATP use and ciliary motion. | A brief discharge also occurred with synaptic release blocked. No sustained swimming emerged. | [`d2ee92f`](https://github.com/mayur-samrutwar/platynereis-swim/commit/d2ee92f7619ad97e1868ba536eb0e238b02dfa7f) |
| [v1.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/tag/v1.0.0) | 2026-12-18 | Replayed recorded stimuli and tested the effect of muscle delay on startle timing. | Mean absolute error in time to peak lift fell from 48.4 to 23.7 ms. | [`4a64695`](https://github.com/mayur-samrutwar/platynereis-swim/commit/4a64695488dce18b835e43d9cff7112d62688923) |

[Restore a version](#restore-a-version)

## v3.0.0

**Can the neurons maintain their ion gradients without fixing concentrations?** In v2 the extracellular sodium and potassium concentrations were constant. In v3 each of 1,627 neurons exchanges sodium, potassium and chloride with a thin local layer connected to a finite pool. An ATP-dependent pump moves three sodium ions out and two potassium ions in per cycle. All 32,381 contacts remain in the simulation.

[RNA matches](rhythm/results/v3/expression.json) to both major pump subunits occurred in 103 of 125 larval head profiles. They do not establish the pump rate in any traced neuron. We used [two estimates from a different marine worm](https://pmc.ncbi.nlm.nih.gov/articles/PMC2215339/), with no imposed rhythm or stimulus.

### Main experiment

All rows below use 60 simulated seconds and seed 1. Shared K⁺ starts at 10 mM.

| Condition | Neuronal spikes | Last spike (s) | Final shared K⁺ (mM) | MC spikes | Primary band spikes |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Lower pump estimate](rhythm/results/v3/annelid.json) | 91,969 | 30.81 | 38.22 | 111 | 0 |
| [Upper pump estimate](rhythm/results/v3/upper.json) | 0 | — | 10.56 | 0 | 0 |
| [Lower, release blocked](rhythm/results/v3/axonCut.json) | 94,736 | 32.63 | 38.20 | 45 | 0 |
| [Lower, fourfold shared volume](rhythm/results/v3/axonLargePool.json) | 0 | — | 14.20 | 0 | 0 |
| [Lower, alternative starting ions](rhythm/results/v3/extractedLow.json) | 0 | — | 12.13 | 0 | 0 |
| [Upper, alternative starting ions](rhythm/results/v3/extractedHigh.json) | 0 | — | 8.54 | 0 | 0 |

### What changed our interpretation

**The burst began at the same time with release on and off.** The first spike occurred at 28.7175 s in both cases. Blocking release reduced MC firing and prolonged the discharge. The cells still exchanged ions through the same pool. This control shows that the burst can arise without synaptic transmission. It leaves room for the wiring to affect how the burst spreads.

With the lower estimate, mean internal Na⁺ rose from 25 to 69.12 mM and mean voltage ended near −44.6 mV. ATP remained available. With [seed 2](rhythm/results/v3/lowerSeed2.json), firing stopped at 30.86 s. The [upper estimate](rhythm/results/v3/upperSeed2.json) remained silent. Changing starting ions or pool volume also suppressed firing within the first minute. A [five-minute three-cell test](rhythm/results/v3/duration.csv) showed that a larger pool could delay the first spike until 158.07 s.

**Starting chloride mattered.** In the [three-cell comparison](rhythm/TRANSPORT.md#does-the-starting-composition-matter), lowering only initial sodium brought the first discharge forward from 29.73 to 8.11 s under the lower estimate. Lowering only initial chloride prevented spiking for all 300 s. This exposes a dependence on our assumed leak conductance. We lack measurements that would establish the same effect in the larva.

No sustained swimming emerged. The pump estimates, initial conditions, shared volume and membrane model are uncertain. The next priority is to constrain the resting state and ion recovery independently of any desired behavior.

[Standalone simulator](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v3.0.0/Platynereis-v3.0.0.html) · [Methods](rhythm/TRANSPORT.md) · [Reproduction guide](rhythm/README.md) · [All 18 network trials](rhythm/results/v3/summary.csv)

## v2.0.0

**Can the circuit sustain a rhythm without an imposed drive?** The wiring stayed fixed at 32,381 contacts. The model replaced the earlier drive with voltage-dependent channels, ATP-dependent pumps and a mechanical model of cilia. A [published voltage trace](https://pmc.ncbi.nlm.nih.gov/articles/PMC4182423/#fig6) constrained the response of the ciliated cells to acetylcholine. Channel kinetics in the three candidate rhythm generators remain uncertain.

### Evidence

- **Baseline.** With ATP supplied, the [60-second run](rhythm/results/rest.json) produced no neuronal spikes and 0.33 µm of net drift.
- **Gene expression.** A [screen of 125 profiles](rhythm/results/markers.json) found partial matches to the candidate cells. None of the three exploratory channel assignments produced a spike in its 15-second trial.
- **Synaptic control.** In the strongest test using currents borrowed from a leech model, the candidates fired [90 spikes with release enabled](rhythm/results/strongConnected.json) and [94 with release blocked](rhythm/results/strongDisconnected.json). Both bursts ended at 206 ms. Motor neuron MC and the primary ciliary band never spiked. The counts depend on the integration step. In all four [finer-step tests](rhythm/METHODS.md#testing-the-origin-of-spiking), firing stopped within one second.
- **Transmission control.** [Inducing one MC spike](rhythm/results/diagnostics.json) raised voltage in 21 of 23 primary band cells. Blocking their acetylcholine response reduced that to zero. This checks transmission inside the model. It cannot validate the strength of the biological connections.

### What changed our interpretation

[Isolated cells](rhythm/results/gradients.csv) stopped firing even when we held ATP constant. Artificially fixing their sodium and potassium concentrations sustained rapid firing. This identifies a sensitivity to ion regulation in the equations. It leaves open how the living larva generates a rhythm.

The next test is whether the cells can maintain realistic ion concentrations during sustained activity without artificially fixing those concentrations.

[Download](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v2.0.0/Rhythm-Lab.html) · [Methods](https://github.com/mayur-samrutwar/platynereis-swim/blob/v2.0.0/rhythm/METHODS.md) · [Reproduction guide](https://github.com/mayur-samrutwar/platynereis-swim/blob/v2.0.0/rhythm/README.md) · [All results](rhythm/results/)

## v1.0.0

**Can the model reproduce the timing of a startle response?** We replayed 239 stimuli from nine larvae. The timing analysis used the 123 trials with observed wide appendage lifts. In each fold we selected the muscle relaxation time using eight larvae and evaluated it on the ninth.

Adding a muscle delay reduced the mean absolute time-to-peak error from 48.4 to 23.7 ms. The model still began lifting late. This analysis evaluated timing among known strong responses. It did not measure how reliably the model detected them.

![Mean absolute timing error before and after adding a muscle delay, by held-out larva.](docs/timing.svg)

### Why the next experiment changed

The model supplied background excitation and tuned the pause cycle against a reported period. Reproducing that period left the origin of the rhythm unresolved. This motivated removing the drive while retaining the same anatomy in v2.0.0.

[Interactive model](https://www.mrsr.in/projects/swimming-lab) · [Download](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v1.0.0/Swimming-Lab.html) · [Demo](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v1.0.0/Swimming-demo.mp4) · [Methods](docs/methods.md) · [Held-out trials](results/held_out_peak.csv)

<details>
<summary>View the model and sensory circuits</summary>

![The modeled larva swimming](docs/swimming.png)

![Neural activity following a ripple near the head](docs/response.png)

![Eye photoreceptors highlighted as the larva turns toward a light](docs/eye-circuit.png)

</details>

## Restore a version

From a clean checkout, choose one block below. Each creates a recovery branch and leaves `main` unchanged. The full hashes identify the release commits even if documentation changes later.

**v3.0.0**

```sh
git fetch origin --tags
git switch -c restore-v3.0.0 3f76802f0f7b1bdba70eafc2ad017df8d7eda7f2
sh rhythm/check.sh
```

**v2.0.0**

```sh
git fetch origin --tags
git switch -c restore-v2.0.0 d2ee92f7619ad97e1868ba536eb0e238b02dfa7f
sh rhythm/check.sh
```

**v1.0.0**

```sh
git fetch origin --tags
git switch -c restore-v1.0.0 4a64695488dce18b835e43d9cff7112d62688923
python3 build.py
```

Verify the active commit with `git rev-parse HEAD`. Return to the latest documentation with `git switch main`.
