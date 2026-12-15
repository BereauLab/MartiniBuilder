<template>
  <q-card>
    <q-card-section>

      <div class="text-caption text-grey-6 q-mb-md">
        Export the current mapping as GROMACS-compatible files.
      </div>

      <q-list bordered separator dense class="rounded-borders">

        <q-item v-if="mapping.sdfOrigin" dense class="q-py-sm">
          <q-item-section>
            <div class="text-caption text-weight-medium">Atomistic structure</div>
            <div class="text-caption text-grey-6">.sdf — {{ SDF_ORIGINS[mapping.sdfOrigin] }}, needed to reload this mapping</div>
          </q-item-section>
          <q-item-section side>
            <q-btn dense outline size="sm" color="primary" label="Download .sdf"
                   @click="download('sdf')" />
          </q-item-section>
        </q-item>

        <q-item dense class="q-py-sm">
          <q-item-section>
            <div class="text-caption text-weight-medium">Atom–bead mapping</div>
            <div class="text-caption text-grey-6">.ndx — all-atom indices per bead group</div>
          </q-item-section>
          <q-item-section side>
            <q-btn dense outline size="sm" color="primary" label="Download .ndx"
                   :disable="mapping.beads.length === 0"
                   @click="download('ndx')" />
          </q-item-section>
        </q-item>

        <q-item dense class="q-py-sm">
          <q-item-section>
            <div class="text-caption text-weight-medium">CG structure</div>
            <div class="text-caption text-grey-6">.gro — bead positions</div>
          </q-item-section>
          <q-item-section side>
            <q-btn dense outline size="sm" color="primary" label="Download .gro"
                   :disable="mapping.beads.length === 0"
                   @click="download('gro')" />
          </q-item-section>
        </q-item>

        <q-item dense class="q-py-sm">
          <q-item-section>
            <div class="text-caption text-weight-medium">Topology</div>
            <div class="text-caption text-grey-6">.itp — bonds, constraints, angles, dihedrals, VS, exclusions</div>
          </q-item-section>
          <q-item-section side>
            <q-btn dense outline size="sm" color="primary" label="Download .itp"
                   :disable="mapping.beads.length === 0"
                   @click="download('itp')" />
          </q-item-section>
        </q-item>

        <q-item dense class="q-py-sm">
          <q-item-section>
            <div class="text-caption text-weight-medium">Bead-type mapping rules</div>
            <div class="text-caption text-grey-6">.json — combined default + uploaded + manual rules</div>
          </q-item-section>
          <q-item-section side>
            <q-btn dense outline size="sm" color="primary" label="Download .json"
                   :disable="mapping.beads.length === 0"
                   @click="download('json')" />
          </q-item-section>
        </q-item>

      </q-list>

    </q-card-section>
  </q-card>
</template>

<script setup>
import {
  generateNdx,
  generateGro,
  generateItp,
  generateMappingJson,
  downloadFile
} from '../models/ExportFormatter.js'

const props = defineProps({
  mapping: {
    type: Object,
    required: true
  }
})

const SDF_ORIGINS = {
  smiles: 'conformer generated from the SMILES',
  hydrogens: 'input with added hydrogens',
}

const FILES = {
  sdf:  { name: 'ligand.sdf',       generate: () => props.mapping.sdfData },
  ndx:  { name: 'mapping.ndx',      generate: () => generateNdx(props.mapping) },
  gro:  { name: 'ligand.gro',       generate: () => generateGro(props.mapping) },
  itp:  { name: 'ligand.itp',       generate: () => generateItp(props.mapping) },
  json: { name: 'bead-mapping.json', generate: () => generateMappingJson(props.mapping) },
}

function download(type) {
  const { name, generate } = FILES[type]
  const content = generate()
  if (window.pywebview?.api) {
    window.pywebview.api.save_file(type, content)
  } else {
    downloadFile(content, name)
  }
}
</script>
