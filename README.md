# Martini Mapper

Martini Mapper is an interactive tool for building Martini 3 coarse-grained (CG) models of small
molecules. It takes an all-atom structure and produces a ready-to-use CG structure and topology:

- **Atom-to-bead mapping:** view the molecule in 3D and click atoms to group them into beads.
- **Bead types:** types are suggested automatically from rules derived from the [Martini 3
  Bible](https://github.com/Martini-Force-Field-Initiative/M3-Bible) of parametrised molecules. You can load your own rules as JSON or set types by hand.
- **Bonded interactions:** bonds, constraints, virtual sites, angles, and improper and proper
  dihedrals are assigned automatically from the mapping and can be edited afterwards. Reference
  lengths and angles are taken from the mapped geometry.
- **Export:** `.gro` (CG coordinates), `.itp` (topology including virtual sites and exclusions),
  `.ndx` (atom-to-bead mapping) and `.json` (updated bead-type rules).
- **Resume:** load an existing `.ndx`, optionally with its `.itp`, to continue editing a mapping.

The input is an SDF file with 3D coordinates. Force constants in the exported `.itp` are
generic defaults and should be refined, e.g., using [Bartender](https://github.com/Martini-Force-Field-Initiative/Bartender) or [Fast-Forward](https://github.com/Martini-Force-Field-Initiative/fast_forward).

## Usage

### 1. Web app (no setup required)

Open **https://bereaulab.github.io/MartiniBuilder** in a browser and load an SDF file. All
processing happens locally in the browser; exported files are downloaded.

### 2. Desktop app with Python CLI

The CLI opens Martini Mapper in its own window, can preload input files and saves exports
directly to the given paths.
Requires Python ≥ 3.10 and Node.js ≥ 22.12.

```bash
git clone https://github.com/BereauLab/MartiniBuilder.git
cd MartiniBuilder
npm install
npm run build
pip install pywebview  # on Linux, use: pip install "pywebview[qt]"
```

Then run:

```bash
python cli/app.py --input molecule.sdf \
    [--mapping rules.json] \
    [--input-ndx mapping.ndx [--input-itp mapping.itp]] \
    [--output-gro ligand.gro] [--output-itp ligand.itp] \
    [--output-ndx mapping.ndx] [--output-json bead-mapping.json]
```

Without `--output-*` options, exports are written to `ligand.gro`, `ligand.itp`, `mapping.ndx`
and `bead-mapping.json` in the current directory. Run `python cli/app.py --help` for details.

### 3. Local web app with npm

Requires Node.js ≥ 22.12.

```bash
git clone https://github.com/BereauLab/MartiniBuilder.git
cd MartiniBuilder
npm install
npm run build
npm run preview
```

Then open http://localhost:8080. Alternatively, `npm run dev` starts the app directly without a
separate build step.
