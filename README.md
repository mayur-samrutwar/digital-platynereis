# Platynereis · Rhythm Lab v2.0.0

Can a marine worm larva generate its own swimming rhythm? Rhythm Lab simulates 1,627 classified neurons and 32,381 reconstructed contacts without a swimming target or a programmed beat.

**[Download Rhythm Lab](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v2.0.0/Rhythm-Lab.html)** · [`d2ee92f`](https://github.com/mayur-samrutwar/platynereis-swim/commit/d2ee92f7619ad97e1868ba536eb0e238b02dfa7f) · [Version notes and recovery](CHANGELOG.md) · [Methods](rhythm/METHODS.md) · [Results](rhythm/results/summary.csv)

Open the HTML file in a browser. Choose **Experiment** to follow a cell’s voltage, switch channel hypotheses or cut the ATP supply.

![Rhythm Lab showing a brief burst in cMNd during the strongest experimental channel test. The MC motor neuron remains silent.](docs/rhythm-lab.png)

**Result** — The 60-second baseline produced no spikes. Stronger currents borrowed from a leech model triggered a brief burst even with synaptic release disabled. Neither condition produced sustained swimming.

Run `sh rhythm/check.sh` with Python 3.10+ and Node.js 20+ to verify the data and build the simulator. [Reproduce the experiments](rhythm/README.md).

## Swimming Lab v1.0.0

[Try v1 on mrsr.in](https://www.mrsr.in/projects/swimming-lab) · [Download v1](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v1.0.0/Swimming-Lab.html) · [18-second demo](https://github.com/mayur-samrutwar/platynereis-swim/releases/download/v1.0.0/Swimming-demo.mp4) · [Methods](docs/methods.md)

The original model includes a swimming drive, light steering and ripple responses. Across 123 strong startles from nine larvae, adding a muscle delay reduced mean absolute timing error from 48.4 ms to 23.7 ms.

<details>
<summary>See the v1 simulation and timing results</summary>

[![Modeled activity after a ripple near the head](docs/response.png)](https://www.mrsr.in/projects/swimming-lab)

![Free swimming in specimen view](docs/swimming.png)

![Eye photoreceptors highlighted during a turn toward light](docs/eye-circuit.png)

![Timing error fell for all nine held-out larvae](docs/timing.svg)

</details>
