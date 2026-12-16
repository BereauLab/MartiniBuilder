<template>
  <div class="absolute-center bg-white q-pa-md rounded-borders shadow-2"
       style="z-index: 100; width: 800px; max-width: calc(100% - 32px);">
    <div class="text-h6 q-mb-md text-center">Load a Molecule</div>

    <!-- Only one side can be filled in; clear it to use the other. -->
    <div class="row no-wrap">

      <!-- From SMILES -->
      <div class="col">
        <div class="text-subtitle2">From a SMILES</div>
        <div class="text-caption text-grey-7 q-mb-xs">
          Generates a 3D conformer with hydrogens in the browser (OpenChemLib, minimised with
          MMFF94). The generated SDF can be downloaded in the Export section.
        </div>

        <q-input v-model="smiles" label="SMILES" outlined dense clearable hide-bottom-space
                 :disable="!!sdfFile" :error="!!smilesError" :error-message="smilesError"
                 @update:model-value="smilesError = ''" @keyup.enter="load" />

        <div class="text-caption text-grey-7 q-mt-xs">
          The generated conformer is not necessarily a reasonable one. Uploading an SDF of an
          optimised structure is better.
        </div>
      </div>

      <div class="column items-center q-mx-md">
        <q-separator vertical class="col self-center" />
        <div class="text-caption text-grey-6 q-my-sm">or</div>
        <q-separator vertical class="col self-center" />
      </div>

      <!-- From SDF file -->
      <div class="col">
        <div class="text-subtitle2">From an SDF file</div>

        <div class="text-caption text-grey-7 q-mb-xs">
          Required: structure with 3D coordinates. On its own, it starts a new mapping.
        </div>
        <q-file v-model="sdfFile" label="Select .sdf file" outlined dense clearable hide-bottom-space
                accept=".sdf" class="q-mb-sm" :disable="!!smilesInput" :loading="checkingSdf"
                :error="!!sdfError" :error-message="sdfError">
          <template v-slot:prepend><q-icon name="upload_file" /></template>
        </q-file>

        <div class="text-caption text-weight-bold">Optional:</div>
        <div class="text-caption text-grey-7 q-mb-xs">
          Restore the atom-to-bead mapping of an earlier mapping
        </div>
        <q-file v-model="ndxFile" label="Select mapping .ndx file" outlined dense clearable accept=".ndx"
                class="q-mb-sm" :disable="!!smilesInput">
          <template v-slot:prepend><q-icon name="upload_file" /></template>
          <template v-slot:append>
            <q-icon name="sym_o_info">
              <q-tooltip class="text-caption" max-width="340px">
                <div>
                  GROMACS index file with one group per bead, in bead order. Each group lists the
                  atom numbers of the bead, counted from 1 in SDF order and including hydrogens.
                  An atom shared by two beads is listed in both. Group names are ignored.
                </div>
                <pre class="q-mt-sm q-mb-none">[ B1 ]
1 2 3 10 11 12
[ B2 ]
3 4 5 13 14</pre>
              </q-tooltip>
            </q-icon>
          </template>
        </q-file>

        <div class="text-caption text-grey-7 q-mb-xs">
          Restore bead types, bonds, angles, dihedrals and virtual sites (mapping required)
        </div>
        <q-file v-model="itpFile" label="Select topology .itp file" outlined dense clearable accept=".itp"
                :disable="!!smilesInput || !ndxFile">
          <template v-slot:prepend><q-icon name="upload_file" /></template>
        </q-file>

        <div v-if="sdfInfo?.missingHs" class="q-mt-sm">
          <q-checkbox v-model="addHydrogens" dense :label="`Add hydrogens (${sdfInfo.missingHs} missing)`" />
          <div class="text-caption text-grey-7">
            The file lacks hydrogens. RDKit places them geometrically; the completed SDF can be
            downloaded in the Export section.
          </div>
        </div>
      </div>

    </div>

    <q-btn color="primary" label="Load" class="full-width q-mt-md" :loading="loading"
           :disable="!canLoad" @click="load" />
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { smilesToSdf } from '../models/SmilesConformer.js'
import { inspectSdf } from '../models/RDKit.js'

const emit = defineEmits(['load'])

const smiles = ref('')
const smilesError = ref('')
const sdfFile = ref(null)
const ndxFile = ref(null)
const itpFile = ref(null)
const sdfInfo = ref(null)      // { text, missingHs, sdfWithHs } of the selected SDF
const sdfError = ref('')
const addHydrogens = ref(true)
const loading = ref(false)

// Keep only the first token, so a pasted "SMILES name" line from a .smi file works.
// (A cleared q-input sets the model to null.)
const smilesInput = computed(() => (smiles.value || '').trim().split(/\s+/)[0])
const checkingSdf = computed(() => !!sdfFile.value && !sdfInfo.value && !sdfError.value)
const canLoad = computed(() => !loading.value && !!(smilesInput.value || sdfInfo.value))

// An itp without an ndx cannot be applied (no beads to attach it to).
watch(ndxFile, val => { if (!val) itpFile.value = null })

// Read the selected SDF right away to report unreadable files and missing hydrogens.
watch(sdfFile, async file => {
  sdfInfo.value = null
  sdfError.value = ''
  if (!file) return
  let info = null
  let error = ''
  try {
    const text = await file.text()
    const result = await inspectSdf(text)
    if (result) info = { text, ...result }
    else error = 'RDKit cannot read this file'
  } catch (e) {
    error = `Could not check the file: ${e.message}`
  }
  if (file !== sdfFile.value) return // another file was selected meanwhile
  sdfInfo.value = info
  sdfError.value = error
  addHydrogens.value = true
})

async function load() {
  if (!canLoad.value) return
  loading.value = true
  try {
    if (smilesInput.value) {
      emit('load', { sdfData: await smilesToSdf(smilesInput.value), sdfOrigin: 'smiles' })
    } else {
      const [ndxText, itpText] = await Promise.all([ndxFile.value?.text(), itpFile.value?.text()])
      const withHs = sdfInfo.value.missingHs > 0 && addHydrogens.value
      emit('load', {
        sdfData: withHs ? sdfInfo.value.sdfWithHs : sdfInfo.value.text,
        ndxText,
        itpText,
        sdfOrigin: withHs ? 'hydrogens' : null,
      })
    }
  } catch (e) {
    if (smilesInput.value) smilesError.value = e.message
    else sdfError.value = e.message
  } finally {
    loading.value = false
  }
}
</script>
