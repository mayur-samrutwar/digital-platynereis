# Neural control of swimming in *Platynereis dumerilii*

Can the reconstructed nervous system of a marine worm larva generate a sustained swimming rhythm without an imposed motor command?

**The model did not sustain swimming.** Three candidate neurons fired briefly when we increased their inward currents. The motor neuron that controls the main band of cilia stayed silent.

[Download the simulation](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v2.0.0/Rhythm-Lab.html) · [Methods](rhythm/METHODS.md) · [Data](rhythm/results/) · [Version history](CHANGELOG.md)

## Experiment

We kept the [reconstructed wiring](https://elifesciences.org/articles/97964) fixed across trials. The model includes 1,627 classified neurons and 32,381 synaptic contacts. We supplied ATP and simulated ion channels, pumps and ciliary motion without training the model to swim.

The [60-second baseline](rhythm/results/rest.json) produced zero neuronal spikes and 0.33 µm of net drift. Because we lack measured channel kinetics for the three [candidate rhythm generators](https://elifesciences.org/articles/26000), we tested currents borrowed from a [leech model](https://pmc.ncbi.nlm.nih.gov/articles/PMC5808133/). We repeated the strongest test with synaptic release blocked.

![Raster of simulated spikes in three candidate neurons and motor neuron MC. The candidates fired 90 times with synaptic release enabled and 94 times with it blocked. MC never fired.](docs/spikes.svg)

*Each tick marks one simulated spike. The plot shows the first 300 ms of two 60-second trials. Neither trial produced another spike after 206 ms at the default time step.* [Enabled](rhythm/results/strongConnected.json) · [Blocked](rhythm/results/strongDisconnected.json) · [Plot code](docs/plot_spikes.py)

## Interpretation

**The burst did not require synaptic transmission.** Finer time steps changed the spike counts, but firing stopped within one second in every refinement.

In a [separate test](rhythm/results/diagnostics.json), inducing one spike in motor neuron MC raised the voltage in 21 of 23 target cells. Blocking their acetylcholine response reduced that number to zero.

[Isolated cells](rhythm/results/gradients.csv) stopped firing even when ATP was held constant. Artificially fixing sodium and potassium concentrations sustained rapid firing. The next test is whether the cells can regulate those ions during repeated activity.

## Project progress

[v1.0.0](https://www.mrsr.in/projects/swimming-lab) tested startle timing with an assumed swimming drive. In v2.0.0 we removed that drive to investigate where a rhythm could originate. [Findings and recovery commits](CHANGELOG.md)

<details>
<summary>Inspect the simulation and reproduce the results</summary>

Open the downloaded HTML file locally. Choose **Experiment** to follow a cell’s voltage or change the channel assumptions.

![A simulated larva with cMNd selected during the brief discharge. The lower traces show voltage, ATP and displacement.](docs/rhythm-lab.png)

With Python 3.10+ and Node.js 20+, run `sh rhythm/check.sh` to verify the archived trials and rebuild the simulator. [Full reproduction instructions](rhythm/README.md)

</details>
