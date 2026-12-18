# Neural control of swimming in *Platynereis dumerilii*

Can the reconstructed nervous system of a marine worm larva sustain swimming without an imposed motor command?

**The model has yet to sustain swimming.** The latest experiment tested whether neurons can maintain their sodium and potassium gradients as they fire.

[Download v3.0.0](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v3.0.0/Platynereis-v3.0.0.html) · [Methods](rhythm/TRANSPORT.md) · [Results](rhythm/results/v3/summary.csv) · [Version history](CHANGELOG.md)

## Experiment

We kept the [1,627 classified neurons and 32,381 contacts](https://elifesciences.org/articles/97964) fixed. Each neuron exchanges ions with a thin fluid layer connected to a shared pool. ATP powers the sodium–potassium pump. No concentration is reset, and no training, stimulus or swimming rhythm drives the model.

[Larval RNA profiles](rhythm/results/v3/expression.json) support the presence of pump subunits. We lack pump rates for the identified neurons, so we tested two estimates derived from [another marine annelid](https://pmc.ncbi.nlm.nih.gov/articles/PMC2215339/).

![Extracellular potassium and spikes over 60 simulated seconds. The lower pump estimate produced a burst with or without synaptic release. The upper estimate produced no spikes.](docs/ions.svg)

With the [lower estimate](rhythm/results/v3/annelid.json), shared potassium rose from 10 to 38.22 mM. All 91,969 spikes occurred between 28.72 and 30.81 seconds. With the [upper estimate](rhythm/results/v3/upper.json), potassium ended at 10.56 mM and no neuron fired.

**The burst persisted with [synaptic release blocked](rhythm/results/v3/axonCut.json).** The cells still shared fluid. The result points to a loss of ion balance in the model. With [alternative starting sodium and chloride](rhythm/results/v3/extractedLow.json), the burst disappeared during the same minute. No primary ciliary band cell fired in these trials.

## Project progress

v1 tested startle timing. v2 removed the imposed swimming drive. v3 lets the extracellular environment change as neurons exchange ions. [Findings and recovery commits](CHANGELOG.md) · [Earlier online startle model](https://www.mrsr.in/projects/swimming-lab)

<details>
<summary>Inspect and reproduce the trials</summary>

Open the downloaded HTML file locally. Choose **ⓘ** to inspect the saved trials or **Experiment** to run a new one. The viewer runs offline.

![Neuron overlay with saved potassium and firing traces at 30–31 seconds.](docs/ion-dynamics.png)

With Python 3.10+ and Node.js 20+, run `sh rhythm/check.sh` to verify the archive and rebuild the viewer. [Reproduction guide](rhythm/README.md) · [Plot code](docs/plot_ions.py)

</details>
