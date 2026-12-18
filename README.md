# Digital Platynereis

**Can we recreate a living animal inside a computer, giving it the biological machinery to behave on its own?**

We start with the [mapped nervous system](https://elifesciences.org/articles/97964) of a marine worm larva, *Platynereis dumerilii*. We model how its cells use energy, maintain their internal conditions and signal to one another. The challenge is to let behavior emerge without training the animal or scripting its movements.

**Swimming is the first test.** Can the larva move through water, sense what changes as it moves, and adjust what it does next? We have working parts of that loop. We haven’t demonstrated it in one autonomous animal.

[Try the early startle experiment](https://www.mrsr.in/projects/swimming-lab) · [Download the v3.0.0 simulator](https://github.com/mayur-samrutwar/digital-platynereis/releases/download/v3.0.0/Platynereis-v3.0.0.html) · [Version history](CHANGELOG.md)

## What we’ve learned

**Wiring.** We modeled [1,627 neurons](rhythm/METHODS.md) and retained all [32,381 contacts](analysis/check_contacts.py) in the reconstruction, including connections to other cells. The map tells us which cells connect. Many connection strengths and electrical properties remain estimates.

**Neural activity.** In [v3.0.0](rhythm/TRANSPORT.md), we modeled how neurons spend energy to move sodium and potassium. One run produced [91,969 spikes](rhythm/results/v3/annelid.json) in a single burst. A similar burst occurred [with chemical synaptic release blocked](rhythm/results/v3/axonCut.json). Spike counts alone can’t tell us whether the wiring generated a coordinated action.

![Reconstructed larva with the neural overlay and traces from the v3.0.0 ion experiment](docs/ion-dynamics.png)

## Work in progress

These two experiments are still local. The latest public release is [v3.0.0](rhythm/README.md).

- **v3.1.0** added chloride regulation. Three of four 30-minute network trials produced a single burst. One stayed quiet. None sustained swimming.
- **v4.0.0** isolated the cilia, the tiny hairs that propel the larva. With fuel and a small initial imbalance, three simulated cilia beat 12.86 times per second without a timing signal. Their base was fixed. They lacked the [traveling wave seen in living larvae](https://doi.org/10.1126/sciadv.adw4067) and had no connection to the neural model.

## Next test

Can the model reproduce the wave, then pause and restart it through the mapped circuit? In [young larvae](https://elifesciences.org/articles/26000), removing one neuron called MC reduced pauses. We’ll test whether the same intervention in the model changes how often the cilia pause, without programming a stop command.

[Reproduce v3.0.0](rhythm/README.md) · [Trial data](rhythm/results/v3/summary.csv)
