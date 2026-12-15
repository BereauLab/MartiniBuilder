// 3D conformer generation from a SMILES string. The RDKit WASM build used elsewhere
// can only compute 2D coordinates, so OpenChemLib builds the 3D structure. The
// library and its data are downloaded only when a SMILES is first converted.

// resources.json holds the torsion library and MMFF94 tables. The package exports
// do not expose it, hence the relative path. Fetching it here also works in dev
// mode, where OpenChemLib's own lookup fails on the pre-bundled module, and runs
// in parallel with the download of the library itself.
import oclResourcesUrl from '../../node_modules/openchemlib/dist/resources.json?url'

let oclPromise = null

function loadOpenChemLib() {
  oclPromise ??= Promise.all([import('openchemlib'), fetch(oclResourcesUrl).then(r => r.text())])
    .then(([OCL, resources]) => {
      OCL.Resources.register(resources)
      return OCL
    })
    .catch(e => {
      oclPromise = null // allow another try, e.g. after a network error
      throw new Error(`Could not load OpenChemLib: ${e.message}`)
    })
  return oclPromise
}

// Return an SDF record with one 3D conformer, hydrogens included, for the SMILES.
export async function smilesToSdf(smiles) {
  const OCL = await loadOpenChemLib()

  let mol
  try {
    mol = OCL.Molecule.fromSmiles(smiles)
  } catch (e) {
    // OpenChemLib messages read "java.lang.Exception: SmilesParser: <reason>"
    throw new Error(`Invalid SMILES: ${String(e?.message ?? e).split('SmilesParser:').pop().trim()}`)
  }
  if (mol.getAllAtoms() === 0) throw new Error('Invalid SMILES')

  // Adds explicit hydrogens and builds 3D coordinates from the most likely torsions.
  // A fixed seed makes the same SMILES always give the same conformer.
  let conformer = null
  try {
    conformer = new OCL.ConformerGenerator(42).getOneConformerAsMolecule(mol)
  } catch (e) {
    console.error('Conformer generation failed', e)
  }
  if (!conformer) throw new Error('Could not generate a conformer for this molecule')

  // Relax bond lengths and angles. OpenChemLib only updates the coordinates if the
  // minimisation converges; otherwise the unminimised conformer is kept.
  try {
    new OCL.ForceFieldMMFF94(mol, 'MMFF94s+').minimise()
  } catch (e) {
    console.warn('MMFF94 minimisation failed, keeping the unminimised conformer', e)
  }

  return `${mol.toMolfile().trimEnd()}\n> <SMILES>\n${smiles}\n\n$$$$\n`
}
