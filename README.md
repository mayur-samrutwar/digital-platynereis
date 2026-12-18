# Swimming Lab

A marine worm larva (*Platynereis dumerilii*) swims, turns toward light and reacts to ripples. The model uses 32,381 reconstructed synaptic contacts and visualizes activity in 1,627 classified neurons.

[![The simulated larva and its modeled neural activity 36 ms after a ripple near the head](docs/response.png)](https://www.mrsr.in/projects/swimming-lab)

**[Try it in your browser](https://www.mrsr.in/projects/swimming-lab)** · [Download for offline use](https://github.com/mayur-samrutwar/platynereis-swim/releases/latest/download/Swimming-Lab.html) · [18-second demo](https://github.com/mayur-samrutwar/platynereis-swim/releases/latest/download/Swimming-demo.mp4)

Click the water to send a ripple or choose **Light** to place a light source. Switch to **Neurons** to see the response.

<details>
<summary>See the simulator and eye circuit</summary>

![Free swimming in specimen view](docs/swimming.png)

![The 22 eye photoreceptors highlighted in the overlay while the larva turns toward a light](docs/eye-circuit.png)

</details>

## Results

Across 123 strong startle responses from nine larvae, adding a muscle delay reduced mean absolute error in time to peak appendage lift from **48.4 ms to 23.7 ms**. Each test held out one larva.

![Mean absolute timing error fell in all nine held-out larvae. With muscle delay, it ranged from 11.3 to 53.5 ms.](docs/timing.svg)

The model still starts lifting late. Free swimming and light steering lack independent validation.

[Trial results](results/held_out_peak.csv) · [Methods and data sources](docs/methods.md)

Run `sh reproduce.sh` with Python 3.11+ and Node.js 22 to rebuild the simulator and reproduce the results.
