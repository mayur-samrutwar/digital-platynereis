# Reproduce v3.0.0

[Project overview](../README.md) · [Methods](METHODS.md) · [Version history](../CHANGELOG.md)

## Check the archive

From the repository root, with Python 3.10+ and Node.js 20+ installed, run

```sh
sh rhythm/check.sh
```

The check rebuilds the neuron data, counts the 32,381 contacts, verifies pump stoichiometry and ion conservation, checks the archived time series and replays the first 10 ms of each full-network run. It also rebuilds `rhythm/Platynereis-v3.0.0.html`. Open that file in a browser. The experiment runs offline.

## Inspect a trial

- Select **ⓘ** for the completed trials. Drag the slider across 28–33 s to compare potassium, mean neuronal sodium and spikes. The slider only reads saved results.
- Choose **Experiment** for a live run. The default uses the lower pump estimate, baseline channels, ATP supply and seed 1. Select **Pause after first spike** to inspect the voltage around the first event. Simulation time advances more slowly than wall time.
- Change **Start** to **No synaptic release**, or keep release on and change **Ion transport** to **Annelid · upper**. Changing a condition restarts the trial. Select a neuron to inspect its internal and local external ion levels. **Save trial CSV** exports the live run.
- To check the viewer, run `python3 rhythm/analysis/browser_check.py` after building and open `rhythm/check.html` in Chrome. A successful test shows the number of checks passed.

## Rerun the model

The following commands replace the v3 results and redraw the README figure. They can take tens of minutes on a laptop. Adjust the number of parallel processes with `JOBS`.

```sh
JOBS=3 sh rhythm/reproduce.sh
python3 docs/plot_ions.py
```

[Trial definitions](analysis/ions.js) specify every condition. To rerun just the primary comparison after building, use separate processes from the repository root.

```sh
cd rhythm
node analysis/ions.js annelid
node analysis/ions.js upper
node analysis/ions.js axonCut
sh check.sh
```

Each [full-network trial](results/v3/) has a CSV time series and a JSON record of the settings, final statistics and one-second counts. [Summary](results/v3/summary.csv) · [Three-cell sensitivity](results/v3/sensitivity.csv) · [Five-minute trials](results/v3/duration.csv) · [Expression profiles](results/v3/profiles.csv)

To repeat the RNA extraction, download the original [Figure 3 source data 2 workbook](https://pmc-oa-opendata.s3.amazonaws.com/PMC5747525.1/elife-26349-fig3-data2.xlsx). From `rhythm/`, run `python3 analysis/transport_expression.py /path/to/workbook.xlsx` and then `python3 analysis/transport_profiles.py`. The extractor checks the workbook SHA-256. The reduced data are included.

The archived [v2 instructions](https://github.com/mayur-samrutwar/digital-platynereis/blob/v2.0.0/rhythm/README.md) describe the earlier experiments. Their fixed-concentration controls are excluded from the v3 runner.
