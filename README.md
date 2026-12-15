# Martini Mapper

Martini Mapper is an interactive tool for building Martini 3 coarse-grained (CG) models of small
molecules. It takes an all-atom structure and produces a ready-to-use CG structure and topology:

- **Input:** an SDF file, or a SMILES from which a 3D conformer is generated in the browser
  with [OpenChemLib](https://github.com/cheminfo/openchemlib-js).
- **Atom-to-bead mapping:** view the molecule in 3D and click atoms to group them into beads.
- **Bead types:** types are suggested automatically from rules derived from the [Martini 3
  Bible](https://github.com/Martini-Force-Field-Initiative/M3-Bible) of parametrised molecules. You can load your own rules as JSON or set types by hand.
- **Bonded interactions:** bonds, constraints, virtual sites, angles, and improper and proper
  dihedrals are assigned automatically from the mapping and can be edited afterwards. Reference
  lengths and angles are taken from the mapped geometry.
- **Export:** `.gro` (CG coordinates), `.itp` (topology including virtual sites and exclusions),
  `.ndx` (atom-to-bead mapping), `.json` (updated bead-type rules) and the `.sdf` if it was
  generated from a SMILES or completed with hydrogens.
- **Resume:** load an existing `.ndx`, optionally with its `.itp`, to continue editing a mapping.

An SDF file needs 3D coordinates; missing hydrogens can be added when loading it. A conformer
generated from a SMILES is not necessarily a reasonable structure, so an SDF of an optimised
structure is preferable. Force constants in the exported `.itp` are generic defaults and should be
refined, e.g., using [Bartender](https://github.com/Martini-Force-Field-Initiative/Bartender) or [Fast-Forward](https://github.com/Martini-Force-Field-Initiative/fast_forward).

## Usage

### 1. Web app (no setup required)

Open **https://bereaulab.github.io/MartiniBuilder** in a browser and load an SDF file or enter a
SMILES. All processing happens locally in the browser; exported files are downloaded.

### 2. Desktop app with Python CLI

The CLI opens Martini Mapper in its own window with the given molecule and saves exports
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
python cli/app.py (--input molecule.sdf | --smiles "SMILES") \
    [--mapping rules.json] \
    [--input-ndx mapping.ndx [--input-itp mapping.itp]] \
    [--output-gro ligand.gro] [--output-itp ligand.itp] \
    [--output-ndx mapping.ndx] [--output-json bead-mapping.json] \
    [--output-sdf ligand.sdf]
```

The molecule is given either as an SDF file (`--input`) or as a SMILES (`--smiles`), from which
a 3D conformer is generated as in the web app. Quote the SMILES, e.g.
`--smiles "CC(=O)Oc1ccccc1C(=O)O"`. `--input-ndx` and `--input-itp` require `--input`.

Without `--output-*` options, exports are written to `ligand.gro`, `ligand.itp`, `mapping.ndx`,
`bead-mapping.json` and, with `--smiles`, `ligand.sdf` (the generated conformer) in the current
directory. Run `python cli/app.py --help` for details.

### 3. Local web app with npm

Requires Node.js ≥ 22.12.

```bash
git clone https://github.com/BereauLab/MartiniBuilder.git
cd MartiniBuilder
npm install
npm run build
npm run preview
```
Alternatively, `npm run dev` starts the app directly without a separate build step.
