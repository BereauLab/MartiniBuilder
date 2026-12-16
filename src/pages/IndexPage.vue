<template>
  <q-page class="row no-wrap" style="height: calc(100vh - 50px)">
    <MoleculeViewer :mapping="mapping">
      <!-- The Python CLI passes its molecule on the command line: no loading dialog. -->
      <div v-if="isCli" class="absolute-center text-center" style="z-index: 100;">
        <div v-if="cliError" class="text-negative">{{ cliError }}</div>
        <q-spinner v-else size="40px" color="primary" />
      </div>
      <FileLoaderOverlay v-else @load="mapping.loadFiles($event)" />
    </MoleculeViewer>
    <!-- Hidden while the loading dialog is shown -->
    <BeadSidebar v-if="mapping.sdfData" :mapping="mapping" />
  </q-page>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import MoleculeViewer from '@/components/MoleculeViewer.vue'
import BeadSidebar from '@/components/BeadSidebar.vue'
import FileLoaderOverlay from '@/components/FileLoaderOverlay.vue'
import { MoleculeMapping } from '../models/MoleculeMapping.js'
import { loadRDKit } from '../models/RDKit.js'
import { smilesToSdf } from '../models/SmilesConformer.js'

const mapping = reactive(new MoleculeMapping())

// The Python CLI (cli/app.py) opens the app with ?cli, so the mode is known before
// pywebview injects its API.
const isCli = new URLSearchParams(window.location.search).has('cli')
const cliError = ref('')

// Read by the Reset button in App.vue. The CLI is tied to its input files: no reset.
defineExpose({ canReset: computed(() => !isCli && !!mapping.sdfData) })

async function loadCliInput() {
  if (!window.pywebview?.api?.get_initial_sdf) {
    await new Promise(resolve => window.addEventListener('pywebviewready', resolve, { once: true }))
  }
  const api = window.pywebview.api
  const [sdf, smiles, ndx, itp, rules] = await Promise.all([
    api.get_initial_sdf(),
    api.get_initial_smiles(),
    api.get_initial_ndx(),
    api.get_initial_itp(),
    api.get_initial_mapping(),
  ])
  // Rules first, so the beads restored from the ndx are typed with them.
  if (rules) mapping.loadMappingRulesFromJson(rules)
  if (sdf) mapping.loadFiles({ sdfData: sdf, ndxText: ndx, itpText: itp })
  else mapping.loadFiles({ sdfData: await smilesToSdf(smiles), sdfOrigin: 'smiles' })
}

onMounted(() => {
  loadRDKit()
    .then(RDKit => mapping.setRDKit(RDKit))
    .catch(e => console.error("Failed to initialize RDKit", e))
  if (isCli) loadCliInput().catch(e => { cliError.value = e.message })
})
</script>
