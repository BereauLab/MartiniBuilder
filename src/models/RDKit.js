// Shared RDKit WASM module, initialised once per page load.
import initRDKitModule from '@rdkit/rdkit'
// Vite's ?url suffix resolves the public path of the wasm file.
import rdkitWasmUrl from '@rdkit/rdkit/dist/RDKit_minimal.wasm?url'

let rdkitPromise = null

export function loadRDKit() {
  rdkitPromise ??= initRDKitModule({ locateFile: () => rdkitWasmUrl })
  return rdkitPromise
}

// Check whether an SDF can be read and how many hydrogens it lacks. Returns null if
// RDKit cannot read it, otherwise { missingHs, sdfWithHs }. sdfWithHs (only set when
// hydrogens are missing) has them added at geometric positions after the existing
// atoms, so the numbers of the existing atoms stay the same.
export async function inspectSdf(sdfText) {
  const RDKit = await loadRDKit()
  const mol = RDKit.get_mol(sdfText, '{"removeHs": false}')
  if (!mol) return null
  try {
    if (!mol.is_valid()) return null
    const nAtoms = mol.get_num_atoms()
    mol.add_hs_in_place() // unlike add_hs(), this also computes the new coordinates
    const missingHs = mol.get_num_atoms() - nAtoms
    return { missingHs, sdfWithHs: missingHs > 0 ? `${mol.get_molblock()}$$$$\n` : null }
  } finally {
    mol.delete()
  }
}
