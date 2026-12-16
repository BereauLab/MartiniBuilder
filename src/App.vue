<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <!-- White tile: the teal beads would vanish on the teal header -->
        <img src="icons/favicon-128x128.png" alt="" width="36" height="36"
             class="bg-white rounded-borders q-pa-xs" />
        <q-toolbar-title> Martini Builder </q-toolbar-title>
        <q-btn v-if="page?.canReset" flat no-caps icon="restart_alt" label="Reset"
               @click="confirmReset = true" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view v-slot="{ Component }">
        <component :is="Component" ref="page" />
      </router-view>
    </q-page-container>

    <q-dialog v-model="confirmReset">
      <q-card>
        <q-card-section>
          Discard the current molecule and mapping and load a new one? Anything not exported
          is lost.
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" color="primary" v-close-popup />
          <q-btn unelevated label="Reset" color="primary" @click="reload" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-layout>
</template>

<script setup>
import { ref } from 'vue'

const page = ref(null)
const confirmReset = ref(false)

// A reload starts from a clean state; 3Dmol cannot release its viewer otherwise.
const reload = () => window.location.reload()
</script>
