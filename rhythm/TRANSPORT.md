# Sodium and potassium balance in v3.0.0

[Experiment](../README.md) · [Anatomy, transmission and cilia](METHODS.md) · [Reproduce](README.md) · [Run summaries](results/v3/summary.csv)

**Question.** Can an ATP-dependent pump and passive ion exchange preserve neuronal gradients while the reconstructed circuit generates sustained activity? The v2 diagnostic held concentrations fixed. No v3 trial holds or resets sodium, potassium or chloride concentrations. The model receives no spike train, swimming target, periodic drive or external stimulus.

## What is known in *Platynereis*

The [anatomical reconstruction](https://elifesciences.org/articles/97964) supplies the contacts. The [ciliomotor study](https://elifesciences.org/articles/26000) identifies candidate neurons. Neither specifies a pump current for each neuron.

We screened the Swiss-Prot annotations from younger, 48-hour larvae in [Williams et al., Figure 3 source data 2](https://doi.org/10.7554/eLife.26349.027) for pump subunits, potassium channels and cation–chloride cotransporters. The [extraction](analysis/transport_expression.py) retains matching transcript rows. The [profile analysis](analysis/transport_profiles.py) removes duplicate left/right columns only after checking that they agree. It reduces 215 labels to 125 profiles and takes the maximum matching expression value for each family.

- [Ten RNA features matched the alpha subunit and three matched beta](data/evidence/transport.csv). Several features may represent the same gene.
- [103 profiles](results/v3/expression.json) had both matches above zero, 88 above 0.5 and 68 above 1 in the workbook's units. These are threshold checks on a larval head dataset. They cannot establish pump density, molecular activity or expression in a particular traced cell.
- The screen also found inward rectifier, leak channel, KCC-like and NKCC-like matches. Their localization and functional rates are unresolved. We did not convert transcript counts into currents.

## How the model moves ions

Each of the 1,627 modeled neurons has its own internal solution and thin external layer. These layers exchange ions with a finite, well-mixed volume. Chemical synapses can be disabled while the shared fluid remains connected. The 23 primary ciliary cells retain their earlier membrane model. Neither the ciliary cells nor the passive entries exchange ions with this neuronal pool.

### Pump and energy

The [standard Na⁺/K⁺-ATPase cycle](https://pmc.ncbi.nlm.nih.gov/articles/PMC9458724/) moves three Na⁺ out and two K⁺ in per ATP, carrying one positive charge outward. The solver includes that current in voltage once. It debits ATP for the same cycles. Available ATP, internal sodium and local external potassium limit the cycles. The ATP supply follows the [v2 production assumption](METHODS.md#electrical-and-energetic-assumptions-in-v2), initially 3 mM with a 500 ms replenishment time constant. This simplified energy source does not restore ions directly.

We found no direct current measurements in the three candidate *Platynereis* cells. [Abercrombie and Sjodin (1977)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2215339/) measured total Na efflux of 15.8 ± 3.2 pmol cm⁻² s⁻¹ in *Myxicola* giant axons. Removing external K left 64% of that efflux. Ouabain left 35%. We tested the K-dependent fraction (0.36) and inhibitor-sensitive fraction (0.65) as two estimates of forward pumping. These interventions measure different processes, including possible Na exchange. They do not define confidence bounds or direct cycle counts.

For fraction f the reference current is 15.8 × f × 0.09648533 / 3 µA/cm², about 0.183 or 0.330. Reference concentrations are 25 mM internal Na, 10 mM external K and approximately 1.19 mM ATP from the axon preparation. At the model's initial ATP level the two currents are 0.223 and 0.402 µA/cm². There is no fitting to the simulated outcome.

The [transport code](src/transport.js) multiplies the reference current by each factor below divided by its value at the reference concentration. All inputs are in mM.

| Variable | Factor | Rationale |
| --- | --- | --- |
| Intracellular Na, x | `x / (1 + (x / 150)^4)^0.25` | Approximate the reported near-linear dependence over 25–115 and assume saturation beyond it. |
| Local extracellular K, y | y / (y + 10) | Assume a saturating response with half-activation at 10. |
| ATP, z | z / (z + 0.5) | Retain the v2 fuel dependence. |

The transport measurements were made at about 10–12 °C. No pump temperature adjustment was available for the target cells. External Na dependence, ADP, pump reversal, alternative pump modes and variation between cells are omitted. Extreme concentration shifts reduce confidence in this forward-only approximation.

### Membrane and compartments

[Goldman and Schauf (1973)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2203452/) provide an annelid comparison. We used the extended *Myxicola* voltage-dependent rates, including recovery below −45 mV, with sodium activation m³h, potassium activation n², conductances 40, 8 and 0.6 mS/cm² for sodium, potassium and leak, and capacitance 0.75 µF/cm². The printed exponent in equation 9 gives negative opening rates when read literally. We used −(V + 45)/5.95 in the exponential to recover positive rates consistent with Table III. The [tests](analysis/verify_transport.js) cover the removable singularity and two tabulated voltages. We scale rates from 5 to 18 °C with an assumed Q10 of 3. The stochastic gate densities retain the earlier estimates. This is a transfer from a giant axon to small neurons.

Initial Na and K are 25 and 280 mM inside and 430 and 10 mM outside. The initial chloride concentration outside is 560 mM. Internal chloride starts at the value giving a −65 mV reversal, about 42 mM. We partition the leak between Na and Cl to approximate the 1.253 mV leak offset in Table IV. This initial assignment does not enforce equilibrium. A separate [analysis of extracted axoplasm](https://pmc.ncbi.nlm.nih.gov/articles/PMC1348544/) reported 13 Na, 280 K and 24 Cl in mmol/kg wet mass. The axoplasm controls use those three values as approximate mM. Concentrations, activities and wet-mass measurements are not equivalent.

Each 0.5 ms step recomputes local reversal potentials from the Nernst equation. Ten 0.05 ms voltage steps integrate currents with gates held fixed within a substep. The mean voltage over each substep determines Na, K and Cl transfer. Mixed cation channels use a fixed conductance partition chosen for their initial reversal. Inhibitory conductance follows local chloride. A charge transfer of 1 µA·ms/cm² changes monovalent concentration by 0.01 / 96.48533 times the area-to-volume ratio in µm⁻¹, in mM. Each internal change removes the same amount from the local layer. A nonpositive concentration stops the run.

[Periaxonal K accumulation in *Myxicola*](https://pubmed.ncbi.nlm.nih.gov/3970922/) motivates a 0.0177 µm layer and permeability 0.0014 µm/ms. We assume the same geometry and permeability for Na and Cl. Layer volume equals membrane area times thickness. Shared volume defaults to 0.25 times total neuronal volume, an unmeasured assumption. The model integrates the linear exchange exactly within the mixing step. Deviations from the volume-weighted layer mean decay at permeability divided by thickness. The difference between this mean and the shared fluid decays faster by a factor of one plus total layer volume divided by shared volume.

The system conserves the amount of each modeled ion. Numerical conservation does not establish realistic physiology. Volumes are constant, and the model lacks osmotic swelling, local extracellular voltage, spatial diffusion, glial buffering, whole-body fluid regulation and exchange with seawater. The finite global pool can exaggerate coupling between distant cells.

## Controls and readouts

- **Full network.** The [18 conditions](analysis/ions.js) include the two estimates with two seeds, alternate internal concentrations, blocked release, disabled pumping, fourfold shared volume and added leech currents. The leech stress test uses twice the original v2 leak-based scaling for direct comparison. It is absent in the main runs.
- **Earlier membrane.** Squid comparisons retain the v2 channel family. The matched pump uses the previous resting current as a scale. The old-rate control keeps the v2 rate law. Both have finite fluid. Other controls transfer the absolute pump current with and without changing starting salts, remove pumping, or add leech currents. Conditions run for 60 or 20 s as recorded. Compare equal time windows.
- **Three cells.** [56 one-minute conditions](analysis/ion_sensitivity.js) give 168 cell traces. The cells share fluid without synapses. Tests vary layer thickness, permeability, volume, pump, optional currents, stochastic gates, seed and membrane step. Smaller steps refine the voltage solver only. None of the cells fired after 34.1 s. The three traces in each condition are coupled observations.
- **Duration.** The first 14 of [20 five-minute conditions](analysis/ion_duration.js) cross seven efflux fractions with two fluid volumes, without stochastic gates or added inward currents. Three produced transient spikes. At fraction 0.36 the first spike was at 29.7305 s with standard volume and 158.0695 s with four times that volume. Neither condition fired again after 162 s. A silent first minute can miss a delayed discharge.
- **Recording.** An upward crossing of −10 mV counts as a neuronal spike. First and last times are resolved to 0.5 ms. JSON files include one-second counts. CSV samples are 5 ms apart through 2 s, then 50 ms apart. Mean internal concentrations are arithmetic means across neurons. Shared fluid excludes the local layers. Inventory error is the largest absolute fractional change in total Na, K or Cl over sampled times. Motor neuron MC, primary band events and signed displacement are separate readouts.

### Does the starting composition matter?

In the full network the lower estimate produced a transient discharge when internal Na⁺ and Cl⁻ started at 25 and 41.98 mM. Both pump estimates were silent for 60 s when those ions started at 13 and 24 mM. To separate these changes, six additional [three-cell runs](results/v3/duration.csv) completed a two-by-two comparison at the original fluid volume. Each entry below is the first spike time across three neurons during 300 s, with no synapses or stochastic gating.

| Starting Na⁺ (mM) | Starting Cl⁻ (mM) | Lower pump estimate | Upper pump estimate |
| ---: | ---: | ---: | ---: |
| 25 | 41.98 | 29.73 s | Silent |
| 13 | 41.98 | 8.11 s | 17.00 s |
| 25 | 24 | Silent | Silent |
| 13 | 24 | Silent | Silent |

Lowering Na⁺ alone brought the burst forward under the lower estimate. Lowering Cl⁻ alone removed it for the full five minutes. Most of the assumed leak conductance carries chloride. Lowering starting Cl⁻ shifts its initial reversal from −65 to about −79 mV, so this result depends on how the model assigns leak currents. It does not identify a chloride-driven rhythm in the animal. The comparison implicitly assumes compensating unmodeled ions and omits volume responses to changes in osmolarity.

The key unresolved test is whether independently measured resting voltages, pump currents and recovery after activity in identified *Platynereis* neurons can be reproduced simultaneously. Sustained firing alone would not establish coordinated swimming. The [mechanical and sensory limitations](METHODS.md#motion) remain.
