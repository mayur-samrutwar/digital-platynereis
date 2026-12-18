# Startle timing and sensory responses

The [v1.0.0 experiment](../CHANGELOG.md) runs locally in a desktop browser. The initial view follows a three-day-old *Platynereis dumerilii* larva at half speed.

## Try four experiments

1. Watch without clicking. The initial condition is chosen to give a first spontaneous pause after about 6.4 simulated seconds. Pauses then recur around every 71 simulated seconds. The wide view button on the right shows the recent path. Space pauses playback.
2. Press **H** for a ripple near the head or **T** near the tail. A click elsewhere in the water uses the pointer position. Compare near and distant events. In **Signals**, silence the collar receptors and repeat the same pulse.
3. Use the left and right arrow keys to place a light on either side. Click or drag in Light mode to move it. Use **Clear light** to remove it. Choose **Overlay** and select **Eye photoreceptors** in Signals to locate the 22 cells. Repeat with these receptors silenced.
4. Select **Tonic drive off** to remove background excitation. Explicit stimulation can still activate cells. **Block all synapses** cuts neural transmission, including the drive to ciliated cells. Wait for any existing muscle tension to relax. Reset restores the model, drive and starting position.

The nine traces show the last eight seconds of simulated activity. Each uses a different display scale. Click any trace to isolate the corresponding group. White rings identify its cell markers. The activity colors run from blue-gray through mint to yellow as the modeled rate rises. The CSV export contains unscaled values. The clock is simulated time. The browser limits catch-up after slow frames and stops advancing the model when the tab is hidden.

![The simulated larva turning toward a light with 22 eye photoreceptors highlighted](eye-circuit.png)

## Which cells do what?

The numbers below count directed contacts between selected groups in this reconstruction. They are anatomical evidence. Their physiological interpretation uses the experiments cited below. Parallel pathways exist, and these counts alone cannot establish the sign or strength of a connection.

| Function | Examples in the reconstruction | Contacts |
|---|---|---:|
| Maintain ciliary beating | Four serotonergic cells to the four modeled ciliary bands | 461 |
| Pause head cilia | MC to the prototroch | 340 |
| Coordinate ciliary arrests | Loop pair to modeled ciliated cells | 446 |
| Sense water disturbances | 31 collar receptors to INrope and INCM | 20 and 138 |
| Relay toward ciliary arrest | INrope and INCM to Loop | 26 and 28 |
| Detect a left-right light difference | 22 eye photoreceptors to four IN1 neurons | 303 |
| Bend the trunk | MN1 and MN2 to ventral and dorsal longitudinal muscles | 150 and 133 |

Neural markers and branch segments derive from the electron microscopy reconstruction. The overlay places the 1,627 classified neurons in the moving body frame. It uses up to three long uninterrupted segments per neuron for rendering speed. One neuron lacks a unique tagged cell body and has a square marker at the root of its trace. The fixed specimen orientation, projection and bends make registration approximate. The outer body, organs, bristles, cilia, water particles and lighting are original procedural illustrations. Their dimensions and motion are approximate. A 2D swimming plane omits depth, sinking, true three-dimensional rotation and fluid dynamics.

## What is measured and what is inferred?

- **Wiring.** The deployed graph has all 32,381 recovered directed contacts, aggregated into 19,075 ordered pairs among 6,725 traced entries. Fragments and unclassified entries get separate rate states. Some could belong to the same biological cell. The [individual contacts](../data/contacts.csv) include the source and target skeletons, connector IDs and positions in nanometers. Each unique postsynaptic link counts once. The 2,675 published entries contribute 26,881 contacts. Another 5,494 involve extra skeletons, and six are self-connections. The [model graph](../data/network.json) stores each edge as source index, target index and contact count. The neuron display covers 468 sensory neurons, 920 interneurons and 239 motoneurons.
- **Activity.** Each 2 ms step sums filtered presynaptic rates with weights proportional to the contact count divided by five plus the target's total incoming contacts. The general positive response is x/(1+x) for rectified input x. Time constants are 8 ms for neural entries, 13 ms for effectors and 4 ms for transmission. The signed gains in [the circuit model](../src/circuit.js) are hypotheses, including visual contrast, the effects of serotonin and interactions among cMN neurons. An additional state in ciliated cells separates beating drive and arrest signals. The model uses the contacts of both channels.
- **Source of drive.** The four serotonergic neurons and cMNATO receive continuous assumed excitation. Two interacting cMN cells receive a bias and have slow activity-dependent fatigue. Their measured reciprocal contacts participate in generating a burst that reaches downstream cells. The cycle was tuned to the reported median MC period of 71 seconds. The identity and dynamics of the biological pacemaker remain uncertain. The modeled period is measured from ciliary closure crossings. A small seeded, correlated fluctuation in MN1 and MN2 excitability varies the swimming path. This model assumes sufficient energy throughout. It contains no metabolic budget, ion pumps, ATP consumption or measured membrane voltages.
- **Feedback.** Each step calculates local sensory inputs from the moving body and the stimulus coordinates. Light supplies a rectified left-right contrast to PRCs. Ripples use an assumed 36 ms input and an inverse quadratic distance response at the head and tail. Pulse rings are visual cues. The input does not travel at the speed of the drawn rings. The body solver reads ciliary and muscle states only. No desired speed, destination, turn command or recorded movement is supplied by the stimulus.
- **Motion.** Propulsion depends on 72 ciliated cells. Left-right tension from 83 longitudinal muscles provides bending. Six groups of oblique, acicular and chaetal muscles drive the paired appendages of three segments. Appendage lift increases drag. Swimming speed is a nominal model output. The influence of sensory inputs on steering is indirect through the fitted network assumptions. The model can overshoot a light or circle it.

## What the tests show

Each controlled trial starts from the same seeded state, runs 500 ms before stimulation and continues for two seconds. The reported angle is signed heading change over one second. Opposite light sources produced turns of approximately −100° and +105°. Silencing the photoreceptors abolished the difference. A near-head pulse reduced simulated speed from 252 to about 5 µm/s and produced 0.80 peak extension in the mean over six appendages. Silencing collar receptors removed the pulse response. Disabling background drive prevented unstimulated swimming. Cutting transmission eliminated stimulus-driven movement.

The unperturbed run had a modeled 70.62 s period. The parameter target came from the study, so this is a calibration check. Simulated pauses do not prove that the real pacemaker works by the assumed mechanism.

The 30 shuffled controls preserved every entry's directed degree and contact totals by swapping partners of like multiplicity and endpoint classes. The signed turn difference was 205° for the original and a median of 0.08° for the shuffled networks. Mean appendage extension after head stimulation remained substantial in shuffled networks, with a median change of 0.73 compared with 0.80 for the original. These controls also change which pairs receive specialized gains. They test this combination of wiring and cell-specific assumptions. The results do not establish the true biological mechanism.

### Exploratory timing comparison

We replayed 239 head and tail stimuli within 150 µm across nine larvae from the 2018 study. Probe speed was computed from the peak tip displacement before maximum elevation divided by frame time. The calculation can depend on response timing. Replay places the source to the side at the reported nearest distance and uses a common pulse length. The original recordings used tethered animals and the model is free to move. Exact flow, probe angle and animal state are unknown.

We focused on the 123 observed wide lifts and timed the maximum mean lift of the first appendage pair. A simple initial model peaked at a median 86 ms, compared with 128 ms observed. After seeing the discrepancy we added a contractile state with a 5 ms rise, adjustable relaxation and a 32 ms appendage rise. We selected the relaxation parameter by minimizing mean absolute peak-time error among eight animals, testing on the ninth in each fold. The pooled mean absolute error fell from 48.43 to 23.71 ms. The interactive simulation uses 110 ms relaxation selected on all nine animals and its median time to peak is 126 ms. The timing test conditions on observed strong responses. It cannot establish how well the model detects those responses. The design had access to earlier aggregate results and still needs new independent data.

There is a tradeoff. The modeled first crossing of 10% extension was later than the reported onset and three wide responses missed this threshold. The median among 120 crossings was 52 ms, compared with 34 ms for observed onset across all 123. A fixed model threshold and observer-defined onset are different measurements. The rank correlation of modeled extension with measured angle was 0.617 overall. Within head and tail trials separately the correlation was slightly lower than using probe speed alone. No independent swimming or phototaxis dataset has been used for validation.

## Reproduction

Use Python 3.11 or later and Node.js 22. Both scripts use standard libraries. From the project root, run `python3 build.py` for the offline viewer alone or `sh reproduce.sh` for the full analysis. Open the generated `check.html` in a browser to run the interface checks.

- [Contact audit](../analysis/check_contacts.py) compares the count for each ordered pair against the source links.
- [Replay](../analysis/compare.py) uses [239 stimulus records](../data/trials.csv). To recreate the input table from the archived source measurements below, run `python3 analysis/prepare.py /path/to/SourceDataforR.zip`. The script checks the archive hash, selects wild-type head and tail trials and converts frame numbers to milliseconds.
- [Calibration](../analysis/calibrate.js) selects the relaxation time on eight animals per fold. [Held-out trials](../results/held_out_peak.csv) give both predictions, observed times and errors. [The plot](../analysis/plot.py) averages these errors per larva. The README average weights each trial equally.
- [Model checks](../analysis/validate.js) cover [66 combinations of stimuli and interventions](../results/controls.csv) and [165 seconds of autonomous swimming](../results/autonomous.csv). [Shuffle tests](../analysis/shuffles.js) generate [30 additional comparisons](../results/rewires.csv).

## Sources and attribution

- Verasztó C, Jasek S, Gühmann M, Bezares-Calderón LA, Williams EA, Shahidi R and Jékely G. [Whole-body connectome of a segmented annelid larva](https://elifesciences.org/articles/97964), eLife (2025). [Authors’ GEXF](https://github.com/JekelyLab/Platynereis_3D_connectome_2024/blob/ab75029040b8dba768d4c2cbdb26423aec59ae4a/data/full_connectome_graph.gexf), [Netzschleuder CSV](https://networks.skewed.de/net/platynereis_connectome), [cell-type compendium](https://jekelylab.github.io/Platynereis_connectome/). The source graph is retained and reformatted for simulation.
- [Public CATMAID reconstruction, project 11](https://catmaid.jekelylab.ex.ac.uk/?pid=11) from the Jékely lab, retrieved 18 December 2026. Adapted for the contact and trace datasets as described above. The registration axes and origin are from the [BRAINWORM morphology header](https://github.com/brainwormsdev/brainworms/blob/e03ba27043f8212f06d1b14755a5148e0518d045/data/morph.bin). Both anatomy sources are credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Bezares-Calderón LA and colleagues. [Neural circuitry of a polycystin-mediated hydrodynamic startle response for predator avoidance](https://elifesciences.org/articles/36262), eLife (2018). [Archived source measurements](https://github.com/elifesciences-publications/Bezares_et_al_2018/blob/6ef5967944ea3899d279d7bcc989f10a9257477a/SourceDataforR.zip), selected and converted from Kinematics_measurementsWT.txt. The paper is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original repository retains its own license. Only selected numerical measurements and derived values are included here.
- Verasztó C and colleagues. [Ciliomotor circuitry underlying whole-body coordination of ciliary activity](https://elifesciences.org/articles/26000), eLife (2017).
- Randel N and colleagues. [Neuronal connectome of a sensory-motor circuit for visual navigation](https://pmc.ncbi.nlm.nih.gov/articles/PMC4059887/) (2014).
- Fischer AHL and colleagues. [The normal development of Platynereis dumerilii](https://link.springer.com/article/10.1186/1742-9994-7-31) (2010). Morphological reference.
